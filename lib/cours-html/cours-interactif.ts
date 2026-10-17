import { readFile } from "fs/promises";
import path from "path";
import * as cheerio from "cheerio";
import { CSS_LISIBILITE_MODE_JOUR } from "./cours-mode-jour";
import { MAX_COEQUIPIERS } from "./groupes";
import { EXTENSIONS_DOCUMENTS } from "@/lib/fichiers";
import { CLE_ACTIVITE_PARTAGE } from "@/lib/appareil";
import type { PrefsConfortLecture } from "@/lib/confort-lecture";

// Les pages d'exercices vivent hors de public/ : elles passent par la route
// /cours/[fichier], qui décide côté serveur si les corrections partent dans
// la réponse. Servies statiquement, n'importe quel élève pourrait les lire
// dans le code source de la page.
const DOSSIER_PAGES = path.join(process.cwd(), "contenu", "cours");

export function estNomPageValide(fichier: string): boolean {
  return /^[a-z0-9][a-z0-9-]*\.html$/.test(fichier);
}

export async function lirePageInteractive(fichier: string): Promise<string> {
  return readFile(path.join(DOSSIER_PAGES, fichier), "utf-8");
}

// Résultat de lecture + retrait/activation des corrections (parsing cheerio,
// coûteux) : identique pour tous les élèves d'un même cours tant que le
// toggle "Corrigé visible" ne change pas — mis en cache par instance de
// fonction pour éviter de reparser le même fichier à chaque ouverture de
// page par chaque élève. Le contenu des fichiers ne change qu'au déploiement,
// donc pas d'invalidation à gérer ici.
const cachePageTraitee = new Map<string, string>();

export async function obtenirPageTraitee(fichier: string, corrigeAutorise: boolean): Promise<string> {
  const cle = `${fichier}:${corrigeAutorise}`;
  const enCache = cachePageTraitee.get(cle);
  if (enCache !== undefined) return enCache;

  const html = await lirePageInteractive(fichier);
  const resultat = corrigeAutorise ? activerCorrections(html) : retirerCorrections(html);
  cachePageTraitee.set(cle, resultat);
  return resultat;
}

/**
 * Insère `contenu` juste avant la vraie balise `</head>` ou `</body>` de la
 * page. Plusieurs fichiers (ceux qui ouvrent une popup de résultat Turtle)
 * construisent un mini-document HTML complet dans une chaîne JS, avec leurs
 * propres `</head>`/`</body>` littéraux — un `.replace()` naïf (première
 * occurrence) tombe dedans et casse le script.
 *
 * Le vrai `</head>` est forcément le premier du fichier (le mini-document
 * embarqué est plus loin, dans le corps de la page) ; le vrai `</body>` est
 * forcément le dernier (le mini-document embarqué le précède).
 */
function injecterAvantFermeture(html: string, balise: "</head>" | "</body>", contenu: string): string {
  const index = balise === "</head>" ? html.indexOf(balise) : html.lastIndexOf(balise);
  if (index === -1) return html;
  return html.slice(0, index) + habiller(contenu) + html.slice(index);
}

// Cartabo : habillage (couleurs, icônes, langue) de tout ce que les widgets
// injectent, fixé le temps d'un appel synchrone (voir lib/cours-html/habillage.ts).
let habillageCourant: ((contenu: string) => string) | null = null;

function habiller(contenu: string): string {
  return habillageCourant ? habillageCourant(contenu) : contenu;
}

/** Exécute `fn` (synchrone) en habillant tout ce que les widgets injectent. */
export function avecHabillage<T>(habillage: (contenu: string) => string, fn: () => T): T {
  const precedent = habillageCourant;
  habillageCourant = habillage;
  try {
    return fn();
  } finally {
    habillageCourant = precedent;
  }
}

/**
 * Vide les blocs de correction : les solutions ne sont pas envoyées au
 * navigateur tant que le professeur ne les a pas activées. L'habillage
 * (bouton, cadenas) reste en place.
 *
 * `.correction-body` (ch1/ch2/ch3) est le contenu de la solution, imbriqué
 * dans un conteneur `.correction[data-correction]` qui porte le bouton et
 * le cadenas — seul le contenu doit être vidé. `.correction` sans
 * `data-correction` (ch4) EST directement la solution : c'est lui qu'on vide.
 *
 * Les quiz "à révélation directe" (`[data-quiz][data-answer]`) sont un
 * troisième format : la bonne réponse est un attribut `data-answer` en clair
 * dans le HTML, lu par un petit script embarqué au clic sur une option.
 * Sans retrait, elle est visible dans le code source par n'importe quel
 * élève, indépendamment du toggle. On retire l'attribut et les options
 * cliquables (le script embarqué ne trouve alors plus rien à quoi
 * attacher ses écouteurs — pas d'erreur JS, juste un quiz inerte).
 */
export function retirerCorrections(html: string): string {
  const $ = cheerio.load(html);
  $(".correction-body").empty();
  $(".correction:not([data-correction])").empty();
  $("[data-quiz]").each((_, el) => {
    const $quiz = $(el);
    $quiz.removeAttr("data-answer");
    // `data-why` (explication affichée après une mauvaise réponse) en dit
    // presque autant que la réponse elle-même.
    $quiz.removeAttr("data-why");
    $quiz.find(".opt, .feedback").remove();
    $quiz.append(
      habiller('<p class="quiz-verrouille" style="opacity:.7;font-style:italic">🔒 Réponse masquée par le professeur.</p>')
    );
  });
  return $.html();
}

/** Signale à la page que les corrections sont autorisées. */
export function activerCorrections(html: string): string {
  return injecterAvantFermeture(html, "</head>", "<script>window.__CORRECTION_ACTIVE__ = true;</script>\n");
}

/**
 * Dit si le fichier contient au moins un bloc de correction ou un quiz à
 * révélation directe masquable (voir retirerCorrections ci-dessus). Sert à
 * décider si le toggle "Corrigé visible/masqué" a un quelconque effet sur
 * ce cours.
 */
export function contientBlocsCorrection(html: string): boolean {
  const $ = cheerio.load(html);
  return $(".correction").length > 0 || $("[data-quiz]").length > 0;
}

export type ContexteEleveDepot = {
  moi: { id: string; nom: string };
  camarades: { id: string; nom: string }[];
};

/**
 * Injecte l'identité de l'élève connecté et la liste de ses camarades de
 * classe : le widget de dépôt de compte-rendu peut alors se passer de
 * saisie libre (voir __CONTEXTE_ELEVE__ dans le script du widget).
 */
export function injecterContexteEleve(html: string, contexte: ContexteEleveDepot): string {
  // Échappe "<" pour qu'aucune séquence "</script>" dans un nom ne puisse
  // casser hors du tag (les noms viennent de la base, pas de l'utilisateur
  // courant, mais un autre élève a pu saisir le sien à l'inscription).
  const json = JSON.stringify(contexte).replace(/</g, "\\u003c");
  return injecterAvantFermeture(html, "</head>", `<script>window.__CONTEXTE_ELEVE__ = ${json};</script>\n`);
}

/**
 * Injecté à la place du widget de dépôt quand `dateLimiteDepot` est dépassée
 * (voir app/cours/[fichier]/route.ts) : dit clairement que le délai est
 * passé plutôt que de faire disparaître silencieusement le formulaire.
 */
export function injecterMessageDelaiDepasse(html: string): string {
  const bloc = `
<section style="margin:40px auto;max-width:720px;padding:20px 22px;background:#121a31;border:1px solid rgba(251,113,133,.3);border-radius:14px;color:#e9eefb;font-family:system-ui,sans-serif">
  <h3 style="margin:0 0 6px;font-size:18px">📤 Déposer ton compte-rendu</h3>
  <p style="margin:0;color:#fb7185;font-size:14px">⏰ Le délai de dépôt est dépassé.</p>
</section>
`;
  return injecterAvantFermeture(html, "</body>", bloc);
}

/**
 * Bloc HTML/CSS/JS générique de dépôt de compte-rendu, injecté juste avant
 * `</body>` quand `depotActive` est activé pour le cours (voir DepotToggle
 * côté dashboard prof). Remplace le copier-coller manuel qui existait dans
 * certains fichiers : un seul bloc, indépendant de la structure de la page,
 * qui lit l'identité déjà injectée par `injecterContexteEleve` — aucune
 * saisie libre, puisque l'API exige de toute façon une session élève.
 *
 * Le widget reprend les deux capacités du bloc manuel : il joint les
 * réponses saisies dans la page (tout champ marqué `data-reponse`, libellé
 * par son `data-question`) et permet de désigner les camarades du groupe
 * parmi ceux fournis par `injecterContexteEleve`.
 *
 * Si le fichier contient déjà un widget posé à la main (ancien système,
 * `id="depotCompteRendu"`), on n'injecte rien pour éviter le doublon.
 */
export function injecterWidgetDepot(html: string, coursId: string): string {
  if (html.includes('id="depotCompteRendu"')) return html;

  const coursIdJson = JSON.stringify(coursId).replace(/</g, "\\u003c");
  const maxCoequipiersJson = JSON.stringify(MAX_COEQUIPIERS);
  const acceptFichier = [...EXTENSIONS_DOCUMENTS].map((e) => `.${e}`).join(",");

  const bloc = `
<section id="lfi-cr-widget" style="margin:40px auto;max-width:720px;padding:20px 22px;background:#121a31;border:1px solid rgba(255,255,255,.12);border-radius:14px;color:#e9eefb;font-family:system-ui,sans-serif">
  <h3 style="margin:0 0 10px;font-size:18px">📤 Déposer ton compte-rendu</h3>
  <div id="lfi-cr-locked" hidden>
    <p style="margin:0;color:#9aa7c2;font-size:14px">🔒 Connecte-toi avec ton compte élève pour déposer ton compte-rendu.</p>
  </div>
  <div id="lfi-cr-unlocked" hidden>
    <p style="margin:0 0 12px;color:#9aa7c2;font-size:14px">Tu déposes en tant que <strong id="lfi-cr-nom" style="color:#fff"></strong>. Tes réponses saisies sur la page sont envoyées avec le dépôt.</p>
    <div id="lfi-cr-groupe" hidden style="margin:0 0 14px">
      <p style="margin:0 0 6px;color:#9aa7c2;font-size:14px">Vous avez travaillé en groupe ? Cherche tes camarades (${MAX_COEQUIPIERS} maximum) :</p>
      <div style="position:relative">
        <input type="text" id="lfi-cr-recherche" placeholder="Nom d'un camarade de la classe..." autocomplete="off" style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:#0b1020;color:#e9eefb;font:inherit">
        <div id="lfi-cr-liste" hidden style="position:absolute;z-index:5;top:calc(100% + 4px);left:0;right:0;max-height:200px;overflow-y:auto;background:#0b1020;border:1px solid rgba(255,255,255,.12);border-radius:10px"></div>
      </div>
      <div id="lfi-cr-chips" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"></div>
    </div>
    <div style="margin:0 0 14px">
      <label for="lfi-cr-fichier" style="display:block;margin:0 0 6px;color:#9aa7c2;font-size:14px">Joindre un fichier (optionnel — document, image...) :</label>
      <input type="file" id="lfi-cr-fichier" accept="${acceptFichier}" style="width:100%;box-sizing:border-box;padding:8px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:#0b1020;color:#e9eefb;font:inherit">
    </div>
    <button id="lfi-cr-btn" type="button" style="padding:10px 18px;border-radius:10px;border:1px solid #8b5cf6;background:rgba(139,92,246,.15);color:#e9eefb;font:inherit;cursor:pointer">📤 Déposer mon compte-rendu</button>
    <p id="lfi-cr-msg" role="status" style="margin:12px 0 0;font-size:14px;min-height:20px"></p>
  </div>
</section>
<script>
(function(){
  var COURS_ID = ${coursIdJson};
  var MAX_COEQUIPIERS = ${maxCoequipiersJson};
  var contexte = window.__CONTEXTE_ELEVE__ || null;
  var locked = document.getElementById('lfi-cr-locked');
  var unlocked = document.getElementById('lfi-cr-unlocked');
  var nomSpan = document.getElementById('lfi-cr-nom');
  var btn = document.getElementById('lfi-cr-btn');
  var msg = document.getElementById('lfi-cr-msg');
  if (!locked || !unlocked || !btn || !msg) return;

  if (contexte && contexte.moi) {
    unlocked.hidden = false;
    if (nomSpan) nomSpan.textContent = contexte.moi.nom;
  } else {
    locked.hidden = false;
    return;
  }

  /* Réponses saisies dans la page : chaque champ marqué data-reponse est
     envoyé avec le libellé de sa question, pour que le prof relise le
     travail et pas seulement la date de dépôt. */
  function collecterTravail(){
    var travail = [];
    document.querySelectorAll('[data-reponse]').forEach(function(champ){
      travail.push({
        exercice: champ.getAttribute('data-question') || 'Réponse',
        code: champ.value
      });
    });
    return travail.length ? JSON.stringify(travail) : undefined;
  }

  /* Camarades du groupe : sélection parmi la classe, sans saisie libre. */
  var camarades = (contexte.camarades || []);
  var choisis = [];
  var groupe = document.getElementById('lfi-cr-groupe');
  var recherche = document.getElementById('lfi-cr-recherche');
  var liste = document.getElementById('lfi-cr-liste');
  var chips = document.getElementById('lfi-cr-chips');

  function sansAccents(txt){
    var s = (txt || '').toLowerCase().normalize('NFD');
    var out = '';
    for (var i = 0; i < s.length; i++){
      var code = s.charCodeAt(i);
      if (code < 0x0300 || code > 0x036f) out += s[i];
    }
    return out;
  }

  function fermerListe(){ if (liste){ liste.hidden = true; liste.innerHTML = ''; } }

  function afficherChips(){
    if (!chips) return;
    chips.innerHTML = '';
    choisis.forEach(function(c){
      var chip = document.createElement('span');
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:rgba(139,92,246,.15);border:1px solid #8b5cf6;font-size:13px';
      var texte = document.createElement('span');
      texte.textContent = c.nom;
      var retirer = document.createElement('button');
      retirer.type = 'button';
      retirer.textContent = '✕';
      retirer.setAttribute('aria-label', 'Retirer ' + c.nom);
      retirer.style.cssText = 'background:none;border:none;color:#e9eefb;cursor:pointer;font-size:14px;line-height:1;padding:0';
      retirer.addEventListener('click', function(){
        choisis = choisis.filter(function(x){ return x.id !== c.id; });
        afficherChips();
        majEtatRecherche();
      });
      chip.appendChild(texte);
      chip.appendChild(retirer);
      chips.appendChild(chip);
    });
  }

  function majEtatRecherche(){
    if (!recherche) return;
    var complet = choisis.length >= MAX_COEQUIPIERS;
    recherche.disabled = complet;
    recherche.placeholder = complet
      ? 'Maximum de ' + MAX_COEQUIPIERS + ' camarade(s) atteint'
      : "Nom d'un camarade de la classe...";
  }

  if (groupe && recherche && liste && camarades.length) {
    groupe.hidden = false;
    recherche.addEventListener('input', function(){
      var q = sansAccents(recherche.value);
      fermerListe();
      if (!q || choisis.length >= MAX_COEQUIPIERS) return;
      var pris = choisis.map(function(c){ return c.id; });
      var resultats = camarades.filter(function(c){
        return pris.indexOf(c.id) === -1 && sansAccents(c.nom).indexOf(q) !== -1;
      }).slice(0, 8);
      if (!resultats.length) return;
      resultats.forEach(function(c){
        var opt = document.createElement('button');
        opt.type = 'button';
        opt.textContent = c.nom;
        opt.style.cssText = 'display:block;width:100%;text-align:left;padding:9px 14px;background:none;border:none;color:#e9eefb;font:inherit;cursor:pointer';
        opt.addEventListener('click', function(){
          if (choisis.length >= MAX_COEQUIPIERS) return;
          choisis.push(c);
          afficherChips();
          majEtatRecherche();
          recherche.value = '';
          fermerListe();
          recherche.focus();
        });
        liste.appendChild(opt);
      });
      liste.hidden = false;
    });
    document.addEventListener('click', function(e){
      if (e.target !== recherche && liste && !liste.contains(e.target)) fermerListe();
    });
  }

  var fichierInput = document.getElementById('lfi-cr-fichier');

  btn.addEventListener('click', function(){
    msg.textContent = '';
    msg.style.color = '';
    btn.disabled = true;
    btn.textContent = '⏳ Envoi…';

    var donnees = new FormData();
    donnees.append('coursId', COURS_ID);
    var travail = collecterTravail();
    if (travail !== undefined) donnees.append('travail', travail);
    donnees.append('camaradesIds', JSON.stringify(choisis.map(function(c){ return c.id; })));
    if (fichierInput && fichierInput.files && fichierInput.files[0]) {
      donnees.append('fichier', fichierInput.files[0]);
    }

    fetch('/api/comptes-rendus', {
      method: 'POST',
      body: donnees
    })
    .then(function(res){ return res.json().then(function(data){ return { ok: res.ok, data: data }; }); })
    .then(function(result){
      if (result.ok) {
        msg.textContent = '✅ Compte-rendu déposé !';
        msg.style.color = '#34d399';
        btn.hidden = true;
      } else {
        msg.textContent = '❌ ' + (result.data && result.data.error ? result.data.error : 'Le dépôt a échoué.');
        msg.style.color = '#fb7185';
        btn.disabled = false;
        btn.textContent = '📤 Déposer mon compte-rendu';
      }
    })
    .catch(function(){
      msg.textContent = '❌ Impossible de contacter le serveur.';
      msg.style.color = '#fb7185';
      btn.disabled = false;
      btn.textContent = '📤 Déposer mon compte-rendu';
    });
  });
})();
</script>
`;

  return injecterAvantFermeture(html, "</body>", bloc);
}

/**
 * Désactive le collage (clavier, clic droit, glisser-déposer) dans les
 * zones de réponse Python des exercices — frein pédagogique contre le
 * copier-coller irréfléchi, pas une sécurité stricte : un élève déterminé
 * peut toujours retaper à la main depuis un autre onglet. Le copier
 * n'est volontairement pas touché (l'élève doit pouvoir sauvegarder son
 * propre code ailleurs).
 *
 * Injecté juste avant `</body>`, comme les autres widgets, pour
 * s'appliquer à toutes les pages sans modification manuelle des fichiers.
 * L'événement `paste` du navigateur se déclenche de la même façon que le
 * collage vienne du raccourci clavier ou du menu contextuel (clic droit) :
 * un seul écouteur suffit à couvrir les deux, sans avoir à désactiver le
 * menu contextuel entier (ce qui aurait aussi bloqué le "copier").
 */
export function collageAutorise(cours: { collageAutorise: boolean; correctionVisible: boolean }): boolean {
  return cours.collageAutorise || cours.correctionVisible;
}

/**
 * Mention de droits en bas de chaque cours (toutes routes qui servent du
 * HTML de cours). Un <div> et non un <footer> : le mode concentration masque
 * les <footer> des cours.
 */
export function injecterMentionDroits(html: string): string {
  if (html.includes('id="lfi-droits"')) return html;
  const bloc = `
<div id="lfi-droits" style="margin:24px auto 12px;padding:0 16px;text-align:center;font:11px system-ui,sans-serif;color:#94a3b8;opacity:.8">© ${new Date().getFullYear()} Zaghdoudi Nader — Tous droits réservés</div>
`;
  return injecterAvantFermeture(html, "</body>", bloc);
}

export function injecterBlocageCollage(html: string): string {
  const script = `
<script>
(function(){
  function afficherMessage(champ){
    var existant = champ.parentElement && champ.parentElement.querySelector('.lfi-paste-bloque-msg');
    if (existant) existant.remove();
    var msg = document.createElement('div');
    msg.className = 'lfi-paste-bloque-msg';
    msg.textContent = "Le copier-coller est désactivé ici — tape ton code toi-même 🙂";
    msg.style.cssText = 'margin:6px 0 0;padding:6px 10px;border-radius:8px;background:rgba(251,191,36,.12);border:1px solid rgba(251,191,36,.35);color:#fbbf24;font:12px system-ui,sans-serif;transition:opacity .3s ease';
    champ.insertAdjacentElement('afterend', msg);
    setTimeout(function(){
      msg.style.opacity = '0';
      setTimeout(function(){ msg.remove(); }, 300);
    }, 2500);
  }

  document.querySelectorAll('textarea.code').forEach(function(champ){
    champ.addEventListener('paste', function(e){
      e.preventDefault();
      afficherMessage(champ);
    });
    champ.addEventListener('drop', function(e){
      e.preventDefault();
      afficherMessage(champ);
    });
  });
})();
</script>
`;
  return injecterAvantFermeture(html, "</body>", script);
}

/**
 * Aménagement PAP "consignes découpées" (donnée sensible, voir
 * prisma/schema.prisma) : découpe la consigne principale de chaque exercice
 * (`.enonce`, voir contenu/cours/*.html) en étapes révélées une par une,
 * plutôt qu'en un seul bloc de texte — réutilise le même principe de
 * révélation progressive que les indices (`<details class="hint">`) déjà en
 * place, en le rendant cumulatif (chaque étape reste visible, pas de
 * repli) : le but est de ne jamais surcharger l'écran d'un coup, pas de faire
 * deviner l'ordre.
 *
 * Contrairement aux autres widgets de cette section, N'EST PAS injecté sans
 * condition : appelé uniquement quand `consignesDecoupees` est actif pour
 * l'élève connecté (voir les deux routes qui servent le HTML des cours) —
 * ne doit jamais transparaître pour un autre élève faisant le même exercice.
 *
 * Découpage au niveau des nœuds texte du DOM (pas une regex sur le HTML
 * brut) : les balises inline (`<code>`, `<strong>`...) à l'intérieur de la
 * consigne restent intactes, seul le texte est coupé aux limites de phrase.
 * Un `.enonce` sans limite de phrase détectable (une seule phrase, ou juste
 * un bloc de code) redevient une étape unique — pas de bouton "suivant" qui
 * ne mènerait nulle part.
 */
export function injecterConsignesDecoupees(html: string): string {
  const style = `
<style id="lfi-consignes-style">
  .lfi-consigne-etape { display: none; }
  .lfi-consigne-etape.lfi-visible { display: inline; }
  .lfi-consigne-suivante {
    display: block; margin-top: 10px; padding: 7px 14px; border-radius: 9px;
    border: 1px solid var(--violet, #8b5cf6); background: rgba(139,92,246,.15);
    color: var(--ink, #e9eefb); font: 600 13px system-ui, sans-serif; cursor: pointer;
  }
  .lfi-consigne-suivante:hover { background: rgba(139,92,246,.28); }
  .lfi-consigne-progression {
    display: block; margin-top: 6px; font-size: 11px; color: var(--muted, #9aa7c2);
  }
</style>
`;

  const script = `
<script>
(function(){
  // Balises "de flux" qu'on aplatit (on descend dedans) pour trouver le texte
  // à découper — un <p>/<div> unique enveloppant toute la consigne est le cas
  // le plus courant dans contenu/cours/*.html. Tout le reste (code, mise en
  // forme inline, images) est gardé tel quel, comme une seule unité.
  var BALISES_A_APLATIR = ['P', 'DIV', 'LI', 'UL', 'OL', 'BLOCKQUOTE'];

  function decouperEnEtapes(racine){
    var etapes = [[]];
    function etapeCourante(){ return etapes[etapes.length - 1]; }

    function visiter(node){
      if (node.nodeType === Node.TEXT_NODE) {
        var morceaux = node.data.split(/(?<=[.!?])\\s+/);
        morceaux.forEach(function(morceau, i){
          if (morceau !== '') etapeCourante().push(document.createTextNode(morceau));
          if (i < morceaux.length - 1) etapes.push([]);
        });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.tagName === 'BR') { etapes.push([]); return; }
      if (BALISES_A_APLATIR.indexOf(node.tagName) !== -1) {
        Array.prototype.forEach.call(node.childNodes, visiter);
        etapes.push([]); // limite de paragraphe = nouvelle étape
        return;
      }
      etapeCourante().push(node.cloneNode(true));
    }

    Array.prototype.forEach.call(racine.childNodes, visiter);
    return etapes.filter(function(e){ return e.length > 0; });
  }

  document.querySelectorAll('.enonce').forEach(function(enonce){
    try {
      var etapes = decouperEnEtapes(enonce);
      if (etapes.length < 2) return; // rien à découper, on laisse tel quel

      enonce.innerHTML = '';
      var conteneur = document.createElement('div');

      etapes.forEach(function(noeuds, i){
        var span = document.createElement('span');
        span.className = 'lfi-consigne-etape' + (i === 0 ? ' lfi-visible' : '');
        noeuds.forEach(function(n){ span.appendChild(n); });
        conteneur.appendChild(span);
        conteneur.appendChild(document.createTextNode(' '));
      });

      var progression = document.createElement('span');
      progression.className = 'lfi-consigne-progression';
      conteneur.appendChild(progression);

      var indexVisible = 0;
      function majProgression(){
        progression.textContent = 'Étape ' + (indexVisible + 1) + ' sur ' + etapes.length;
      }

      var bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.className = 'lfi-consigne-suivante';
      bouton.textContent = 'Étape suivante →';
      bouton.addEventListener('click', function(){
        indexVisible++;
        conteneur.querySelectorAll('.lfi-consigne-etape')[indexVisible].classList.add('lfi-visible');
        majProgression();
        if (indexVisible >= etapes.length - 1) bouton.remove();
      });

      majProgression();
      enonce.appendChild(conteneur);
      enonce.appendChild(bouton);
    } catch (e) {
      // Un exercice à la structure inattendue ne doit pas casser les autres.
    }
  });
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", script);
  return resultat;
}

/**
 * Widget flottant d'accessibilité (zoom de texte + contraste élevé) — comme
 * le blocage du copier-coller, injecté sans condition sur toutes les pages
 * de cours, pas un toggle prof.
 *
 * Le zoom utilise la propriété CSS `zoom` (pas `transform: scale`) : le
 * contenu des pages de contenu/cours/*.html fixe ses tailles de police en
 * px en dur (pas en rem/em), donc changer `html { font-size }` n'aurait
 * aucun effet sur la plupart du texte, et `transform: scale` ne recalcule
 * pas la mise en page (débordements, scroll horizontal). `zoom` recalcule
 * vraiment la mise en page à la taille demandée, quelle que soit l'unité
 * d'origine — c'est le seul des trois qui marche de façon fiable ici.
 *
 * Préférence mémorisée par élève dans localStorage (pas de compte
 * nécessaire, et ce n'est qu'un confort d'affichage local au navigateur).
 */
export function injecterWidgetAccessibilite(html: string): string {
  const style = `
<style id="lfi-accessibilite-style">
  #lfi-accessibilite-bouton {
    position: fixed; bottom: 16px; left: 16px; z-index: 2147483000;
    display: flex; align-items: center; justify-content: center;
    width: 48px; height: 48px; border-radius: 9999px;
    background: #1e293b; color: #fff; border: 2px solid #38bdf8;
    font: 700 15px system-ui, sans-serif; cursor: pointer;
    box-shadow: 0 2px 10px rgba(0,0,0,.35);
  }
  #lfi-accessibilite-panneau {
    position: fixed; bottom: 72px; left: 16px; z-index: 2147483000;
    display: none; flex-direction: column; gap: 10px;
    background: #0f172a; color: #fff; border: 1px solid #334155;
    border-radius: 12px; padding: 14px; min-width: 200px;
    box-shadow: 0 4px 20px rgba(0,0,0,.45); font: 14px system-ui, sans-serif;
  }
  #lfi-accessibilite-panneau.lfi-ouvert { display: flex; }
  #lfi-accessibilite-panneau button {
    font: inherit; border: 1px solid #334155; border-radius: 8px;
    background: #1e293b; color: #fff; padding: 6px 10px; cursor: pointer;
  }
  #lfi-accessibilite-panneau button:hover { border-color: #38bdf8; }
  #lfi-accessibilite-panneau .lfi-zoom-ligne { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  #lfi-accessibilite-panneau .lfi-contraste-bouton { width: 100%; }
  #lfi-accessibilite-panneau .lfi-contraste-bouton[aria-pressed="true"] { border-color: #38bdf8; background: #1e3a8a; }

  body.lfi-contraste-eleve, body.lfi-contraste-eleve * {
    background-color: #000 !important;
    background-image: none !important;
    color: #fff !important;
    border-color: #fff !important;
    box-shadow: none !important;
    text-shadow: none !important;
  }
  body.lfi-contraste-eleve a { color: #fde047 !important; text-decoration: underline !important; }
  body.lfi-contraste-eleve img, body.lfi-contraste-eleve svg { filter: grayscale(1) contrast(1.2); }
  /* Le widget lui-même garde son propre habillage, même en contraste élevé
     — la valeur CSS "revert" reviendrait au style par défaut du navigateur
     (pas au nôtre), on réaffirme donc explicitement les mêmes couleurs que
     ci-dessus. */
  body.lfi-contraste-eleve #lfi-accessibilite-bouton {
    background-color: #1e293b !important;
    color: #fff !important;
    border-color: #38bdf8 !important;
  }
  body.lfi-contraste-eleve #lfi-accessibilite-panneau {
    background-color: #0f172a !important;
    color: #fff !important;
    border-color: #334155 !important;
  }
  body.lfi-contraste-eleve #lfi-accessibilite-panneau button {
    background-color: #1e293b !important;
    color: #fff !important;
    border-color: #334155 !important;
  }
  body.lfi-contraste-eleve #lfi-accessibilite-panneau .lfi-contraste-bouton[aria-pressed="true"] {
    background-color: #1e3a8a !important;
    border-color: #38bdf8 !important;
  }

  /* Police dys (OpenDyslexic, servie depuis public/fonts) — même rendu que
     le réglage « police adaptée » du profil (voir STYLE_CONFORT_LECTURE). */
  @font-face {
    font-family: "OpenDyslexic";
    src: url("/fonts/opendyslexic/opendyslexic-400.woff2") format("woff2");
    font-weight: 400; font-style: normal; font-display: swap;
  }
  @font-face {
    font-family: "OpenDyslexic";
    src: url("/fonts/opendyslexic/opendyslexic-700.woff2") format("woff2");
    font-weight: 700; font-style: normal; font-display: swap;
  }
  body.lfi-police-dys, body.lfi-police-dys * {
    font-family: "OpenDyslexic", sans-serif !important;
  }

  /* Lecture facilitée : espacement, largeur de ligne, règle de lecture. */
  body.lfi-espacement, body.lfi-espacement * {
    letter-spacing: 0.08em !important;
    word-spacing: 0.2em !important;
  }
  body.lfi-espacement pre, body.lfi-espacement pre *,
  body.lfi-espacement code, body.lfi-espacement textarea,
  body.lfi-espacement #lfi-accessibilite-panneau, body.lfi-espacement #lfi-accessibilite-panneau * {
    letter-spacing: normal !important;
    word-spacing: normal !important;
  }
  body.lfi-largeur-reduite p, body.lfi-largeur-reduite li {
    max-width: 65ch !important;
  }
  #lfi-accessibilite-panneau .lfi-option-bouton { width: 100%; text-align: left; }
  #lfi-accessibilite-panneau .lfi-minuteur-ligne { display: flex; gap: 6px; }
  #lfi-accessibilite-panneau .lfi-minuteur-ligne select {
    font: inherit; border: 1px solid #334155; border-radius: 8px;
    background: #1e293b; color: #fff; padding: 6px 8px;
  }
  #lfi-minuteur-barre {
    position: fixed; top: 0; left: 0; height: 8px; width: 100%; z-index: 2147483000;
    background: #38bdf8; display: none; transition: width 1s linear;
  }
  #lfi-minuteur-message {
    position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483000;
    display: none; background: #0f172a; color: #fff; border: 2px solid #38bdf8;
    border-radius: 12px; padding: 10px 16px; font: 600 14px system-ui, sans-serif;
    box-shadow: 0 4px 20px rgba(0,0,0,.45); max-width: calc(100vw - 32px);
  }
  #lfi-accessibilite-panneau .lfi-option-bouton[aria-pressed="true"] { border-color: #38bdf8; background: #1e3a8a; }
  .lfi-regle-bande {
    position: fixed; left: 0; right: 0; z-index: 2147482000;
    background: rgba(0,0,0,.55); pointer-events: none; display: none;
  }
  body.lfi-regle-active .lfi-regle-bande { display: block; }
  /* Mode concentration : retire bandeau d'en-tête, sommaire et pied de page
     (les exercices, leurs aides et les outils d'accessibilité restent). */
  body.lfi-concentration header.hero,
  body.lfi-concentration nav.toc,
  body.lfi-concentration .toc-sep,
  body.lfi-concentration footer { display: none !important; }
  /* Les cours NSI sont une grille « sommaire 230px | contenu » : sans le
     sommaire, le contenu retomberait dans la colonne étroite. On repasse en
     une seule colonne centrée. */
  body.lfi-concentration .wrap {
    display: block !important;
    max-width: 900px !important;
  }
  /* Une section à la fois, texte plus confortable. */
  body.lfi-concentration .lfi-section-cachee { display: none !important; }
  body.lfi-concentration.lfi-conc-pasfin #lfi-cr-widget,
  body.lfi-concentration.lfi-conc-pasfin #lfi-feedback-widget { display: none !important; }
  body.lfi-concentration { padding-bottom: 96px !important; }
  body.lfi-concentration section p,
  body.lfi-concentration section li {
    font-size: 19px !important;
    line-height: 1.75 !important;
    max-width: 65ch !important;
  }
  #lfi-conc-barre {
    position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%);
    width: min(560px, calc(100vw - 150px)); z-index: 2147482500;
    display: none; align-items: center; gap: 8px; flex-wrap: wrap;
    background: #0f172a; color: #fff; border: 2px solid #38bdf8; border-radius: 14px;
    padding: 8px 10px; font: 600 14px system-ui, sans-serif;
    box-shadow: 0 4px 20px rgba(0,0,0,.45);
  }
  body.lfi-concentration #lfi-conc-barre { display: flex; }
  #lfi-conc-barre button, #lfi-conc-barre select {
    font: inherit; border: 1px solid #334155; border-radius: 8px;
    background: #1e293b; color: #fff; padding: 6px 10px; cursor: pointer;
  }
  #lfi-conc-barre button:disabled { opacity: .4; cursor: default; }
  #lfi-conc-barre select { flex: 1; min-width: 0; }
  #lfi-conc-progres { flex-basis: 100%; height: 6px; background: #334155; border-radius: 9999px; overflow: hidden; }
  #lfi-conc-progres > div { height: 100%; width: 0; background: #38bdf8; transition: width .2s; }
  body.lfi-contraste-eleve .lfi-regle-bande { background-color: rgba(0,0,0,.7) !important; }
  body.lfi-contraste-eleve #lfi-minuteur-barre { background-color: #fde047 !important; }
</style>
`;

  const script = `
<script>
(function(){
  var CLE = 'lfi-accessibilite';
  var PALIERS = [100, 115, 130, 145, 160];

  // policeDys reste null tant que l'élève n'a pas touché au bouton : c'est
  // alors le réglage « police adaptée » de son profil qui décide.
  var etat = { zoomIndex: 0, contraste: false, policeDys: null, espacement: false, largeurReduite: false, regle: false, concentration: false };
  try {
    var sauvegarde = JSON.parse(localStorage.getItem(CLE) || '{}');
    if (typeof sauvegarde.zoomIndex === 'number' && sauvegarde.zoomIndex >= 0 && sauvegarde.zoomIndex < PALIERS.length) {
      etat.zoomIndex = sauvegarde.zoomIndex;
    }
    if (typeof sauvegarde.contraste === 'boolean') etat.contraste = sauvegarde.contraste;
    if (typeof sauvegarde.policeDys === 'boolean') etat.policeDys = sauvegarde.policeDys;
    if (typeof sauvegarde.espacement === 'boolean') etat.espacement = sauvegarde.espacement;
    if (typeof sauvegarde.largeurReduite === 'boolean') etat.largeurReduite = sauvegarde.largeurReduite;
    if (typeof sauvegarde.regle === 'boolean') etat.regle = sauvegarde.regle;
    if (typeof sauvegarde.concentration === 'boolean') etat.concentration = sauvegarde.concentration;
  } catch (e) {}

  var bouton = document.createElement('button');
  bouton.id = 'lfi-accessibilite-bouton';
  bouton.type = 'button';
  bouton.setAttribute('aria-label', "Outils d'aide");
  bouton.textContent = 'Aa';

  var panneau = document.createElement('div');
  panneau.id = 'lfi-accessibilite-panneau';

  var ligneZoom = document.createElement('div');
  ligneZoom.className = 'lfi-zoom-ligne';
  var boutonMoins = document.createElement('button');
  boutonMoins.type = 'button';
  boutonMoins.textContent = 'A-';
  boutonMoins.setAttribute('aria-label', 'Réduire le texte');
  var indicateurZoom = document.createElement('span');
  var boutonPlus = document.createElement('button');
  boutonPlus.type = 'button';
  boutonPlus.textContent = 'A+';
  boutonPlus.setAttribute('aria-label', 'Agrandir le texte');
  ligneZoom.appendChild(boutonMoins);
  ligneZoom.appendChild(indicateurZoom);
  ligneZoom.appendChild(boutonPlus);

  var boutonContraste = document.createElement('button');
  boutonContraste.type = 'button';
  boutonContraste.className = 'lfi-contraste-bouton';
  boutonContraste.textContent = '🌓 Contraste élevé';
  boutonContraste.setAttribute('aria-pressed', 'false');

  function creerOption(texte) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'lfi-option-bouton';
    b.textContent = texte;
    b.setAttribute('aria-pressed', 'false');
    return b;
  }
  var boutonPoliceDys = creerOption('🔤 Police dys');
  var policeProfil = document.body.classList.contains('lfi-confort-police');
  function policeDysActive() { return etat.policeDys === null ? policeProfil : etat.policeDys; }
  var boutonEspacement = creerOption('↔ Espacer les lettres');
  var boutonLargeur = creerOption('▤ Lignes plus courtes');
  var boutonRegle = creerOption('▭ Règle de lecture');
  var boutonConcentration = creerOption('◎ Mode concentration');

  var bandeHaut = document.createElement('div');
  bandeHaut.className = 'lfi-regle-bande';
  bandeHaut.style.top = '0';
  var bandeBas = document.createElement('div');
  bandeBas.className = 'lfi-regle-bande';
  bandeBas.style.bottom = '0';
  var FENETRE = 64;
  function placerRegle(clientY) {
    var facteur = (PALIERS[etat.zoomIndex] || 100) / 100;
    var y = clientY / facteur;
    var demi = FENETRE / 2;
    bandeHaut.style.height = Math.max(0, y - demi) + 'px';
    bandeBas.style.top = (y + demi) + 'px';
  }
  document.addEventListener('mousemove', function(e){ if (etat.regle) placerRegle(e.clientY); });
  document.addEventListener('touchmove', function(e){
    if (etat.regle && e.touches[0]) placerRegle(e.touches[0].clientY);
  }, { passive: true });

  panneau.appendChild(ligneZoom);
  panneau.appendChild(boutonContraste);
  panneau.appendChild(boutonPoliceDys);
  panneau.appendChild(boutonEspacement);
  panneau.appendChild(boutonLargeur);
  panneau.appendChild(boutonRegle);
  panneau.appendChild(boutonConcentration);

  // Minuteur visuel : une simple barre qui se réduit en haut de l'écran, sans
  // chiffres ni compte à rebours affiché, ni son, ni rouge — repère de durée
  // sans pression. À la fin : un message doux, pas d'alarme.
  var ligneMinuteur = document.createElement('div');
  ligneMinuteur.className = 'lfi-minuteur-ligne';
  var choixMinuteur = document.createElement('select');
  choixMinuteur.setAttribute('aria-label', 'Durée du minuteur');
  [5, 10, 15, 20, 30].forEach(function(m){
    var o = document.createElement('option');
    o.value = String(m); o.textContent = m + ' min';
    choixMinuteur.appendChild(o);
  });
  var boutonMinuteur = document.createElement('button');
  boutonMinuteur.type = 'button';
  boutonMinuteur.style.flex = '1';
  boutonMinuteur.textContent = '⏱ Lancer le minuteur';
  ligneMinuteur.appendChild(choixMinuteur);
  ligneMinuteur.appendChild(boutonMinuteur);
  panneau.appendChild(ligneMinuteur);

  var barreMinuteur = document.createElement('div');
  barreMinuteur.id = 'lfi-minuteur-barre';
  barreMinuteur.setAttribute('role', 'progressbar');
  barreMinuteur.setAttribute('aria-label', 'Temps restant');
  var messageMinuteur = document.createElement('div');
  messageMinuteur.id = 'lfi-minuteur-message';
  messageMinuteur.setAttribute('role', 'status');
  var timerMinuteur = null;
  var finMinuteur = 0;
  var dureeMinuteur = 0;
  function arreterMinuteur(){
    if (timerMinuteur) clearInterval(timerMinuteur);
    timerMinuteur = null;
    barreMinuteur.style.display = 'none';
    boutonMinuteur.textContent = '⏱ Lancer le minuteur';
  }
  boutonMinuteur.addEventListener('click', function(){
    messageMinuteur.style.display = 'none';
    if (timerMinuteur) { arreterMinuteur(); return; }
    dureeMinuteur = parseInt(choixMinuteur.value, 10) * 60000;
    finMinuteur = Date.now() + dureeMinuteur;
    barreMinuteur.style.width = '100%';
    barreMinuteur.style.display = 'block';
    boutonMinuteur.textContent = '⏹ Arrêter le minuteur';
    timerMinuteur = setInterval(function(){
      var reste = finMinuteur - Date.now();
      if (reste <= 0) {
        arreterMinuteur();
        messageMinuteur.textContent = "Le temps prévu est écoulé. Tu peux terminer ta phrase, faire une pause ou continuer.";
        messageMinuteur.style.display = 'block';
        setTimeout(function(){ messageMinuteur.style.display = 'none'; }, 15000);
        return;
      }
      barreMinuteur.style.width = (reste / dureeMinuteur * 100) + '%';
    }, 1000);
  });
  messageMinuteur.addEventListener('click', function(){ messageMinuteur.style.display = 'none'; });

  // Mode concentration : une section à la fois (précédent / suivant / liste
  // avec ✓ sur les sections déjà vues), barre de progression, flèches clavier.
  // Les sections des widgets injectés (dépôt, avis : id lfi-…) ne sont pas
  // des étapes ; elles n'apparaissent qu'à la dernière.
  var sectionsC = [];
  var visiteesC = {};
  var indexC = 0;
  var barreC = document.createElement('div');
  barreC.id = 'lfi-conc-barre';
  barreC.setAttribute('role', 'navigation');
  barreC.setAttribute('aria-label', 'Sections du cours');
  var precedentC = document.createElement('button');
  precedentC.type = 'button';
  precedentC.textContent = '◀';
  precedentC.setAttribute('aria-label', 'Section précédente');
  var listeC = document.createElement('select');
  listeC.setAttribute('aria-label', 'Aller à une section');
  var suivantC = document.createElement('button');
  suivantC.type = 'button';
  suivantC.textContent = 'Suivant ▶';
  var progresC = document.createElement('div');
  progresC.id = 'lfi-conc-progres';
  var remplissageC = document.createElement('div');
  progresC.appendChild(remplissageC);
  barreC.appendChild(precedentC);
  barreC.appendChild(listeC);
  barreC.appendChild(suivantC);
  barreC.appendChild(progresC);

  function titreSection(sec) {
    var h = sec.querySelector('h2, h3');
    var t = h ? h.textContent.replace(/\\s+/g, ' ').trim() : 'Étape';
    return t.length > 60 ? t.slice(0, 57) + '…' : t;
  }
  function afficherSection(i) {
    indexC = Math.max(0, Math.min(sectionsC.length - 1, i));
    visiteesC[indexC] = true;
    sectionsC.forEach(function(sec, k){ sec.classList.toggle('lfi-section-cachee', k !== indexC); });
    for (var k = 0; k < listeC.options.length; k++) {
      listeC.options[k].textContent = (visiteesC[k] && k !== indexC ? '✓ ' : '') + (k + 1) + '. ' + titreSection(sectionsC[k]);
    }
    listeC.value = String(indexC);
    precedentC.disabled = indexC === 0;
    suivantC.disabled = indexC === sectionsC.length - 1;
    remplissageC.style.width = ((indexC + 1) / sectionsC.length * 100) + '%';
    document.body.classList.toggle('lfi-conc-pasfin', indexC !== sectionsC.length - 1);
    window.scrollTo(0, 0);
  }
  function entrerConcentration() {
    if (sectionsC.length) return;
    var premiere = document.querySelector('section:not([id^="lfi-"])');
    if (!premiere) return;
    var parent = premiere.parentNode;
    sectionsC = Array.prototype.filter.call(parent.children, function(el){
      return el.tagName === 'SECTION' && !/^lfi-/.test(el.id || '');
    });
    if (sectionsC.length < 2) { sectionsC = []; return; }
    listeC.innerHTML = '';
    sectionsC.forEach(function(sec, k){
      var o = document.createElement('option');
      o.value = String(k);
      listeC.appendChild(o);
    });
    if (!barreC.parentNode) document.body.appendChild(barreC);
    var depart = 0;
    if (location.hash) {
      sectionsC.forEach(function(sec, k){ if ('#' + sec.id === location.hash) depart = k; });
    }
    visiteesC = {};
    afficherSection(depart);
  }
  function quitterConcentration() {
    sectionsC.forEach(function(sec){ sec.classList.remove('lfi-section-cachee'); });
    sectionsC = [];
    visiteesC = {};
    document.body.classList.remove('lfi-conc-pasfin');
    if (barreC.parentNode) barreC.parentNode.removeChild(barreC);
  }
  precedentC.addEventListener('click', function(){ afficherSection(indexC - 1); });
  suivantC.addEventListener('click', function(){ afficherSection(indexC + 1); });
  listeC.addEventListener('change', function(){ afficherSection(parseInt(listeC.value, 10)); });
  document.addEventListener('keydown', function(e){
    if (!sectionsC.length || e.altKey || e.ctrlKey || e.metaKey) return;
    var cible = e.target && e.target.tagName;
    if (cible === 'INPUT' || cible === 'TEXTAREA' || cible === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    if (e.key === 'ArrowRight') afficherSection(indexC + 1);
    else if (e.key === 'ArrowLeft') afficherSection(indexC - 1);
  });

  function appliquer() {
    document.body.style.zoom = PALIERS[etat.zoomIndex] + '%';
    document.body.classList.toggle('lfi-contraste-eleve', etat.contraste);
    indicateurZoom.textContent = PALIERS[etat.zoomIndex] + '%';
    boutonContraste.setAttribute('aria-pressed', String(etat.contraste));
    document.body.classList.toggle('lfi-police-dys', policeDysActive());
    if (!policeDysActive()) document.body.classList.remove('lfi-confort-police');
    boutonPoliceDys.setAttribute('aria-pressed', String(policeDysActive()));
    document.body.classList.toggle('lfi-espacement', etat.espacement);
    document.body.classList.toggle('lfi-largeur-reduite', etat.largeurReduite);
    document.body.classList.toggle('lfi-regle-active', etat.regle);
    document.body.classList.toggle('lfi-concentration', etat.concentration);
    if (etat.concentration) entrerConcentration(); else quitterConcentration();
    boutonConcentration.setAttribute('aria-pressed', String(etat.concentration));
    boutonEspacement.setAttribute('aria-pressed', String(etat.espacement));
    boutonLargeur.setAttribute('aria-pressed', String(etat.largeurReduite));
    boutonRegle.setAttribute('aria-pressed', String(etat.regle));
    if (etat.regle) placerRegle(window.innerHeight * zoomInverse() / 2);
    try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) {}
  }
  function zoomInverse() { return (PALIERS[etat.zoomIndex] || 100) / 100; }
  boutonPoliceDys.addEventListener('click', function(){ etat.policeDys = !policeDysActive(); appliquer(); });
  boutonEspacement.addEventListener('click', function(){ etat.espacement = !etat.espacement; appliquer(); });
  boutonLargeur.addEventListener('click', function(){ etat.largeurReduite = !etat.largeurReduite; appliquer(); });
  boutonRegle.addEventListener('click', function(){ etat.regle = !etat.regle; appliquer(); });
  boutonConcentration.addEventListener('click', function(){ etat.concentration = !etat.concentration; appliquer(); });

  boutonMoins.addEventListener('click', function(){
    etat.zoomIndex = Math.max(0, etat.zoomIndex - 1);
    appliquer();
  });
  boutonPlus.addEventListener('click', function(){
    etat.zoomIndex = Math.min(PALIERS.length - 1, etat.zoomIndex + 1);
    appliquer();
  });
  boutonContraste.addEventListener('click', function(){
    etat.contraste = !etat.contraste;
    appliquer();
  });
  bouton.addEventListener('click', function(){
    panneau.classList.toggle('lfi-ouvert');
  });

  document.body.appendChild(barreMinuteur);
  document.body.appendChild(messageMinuteur);
  document.body.appendChild(bandeHaut);
  document.body.appendChild(bandeBas);
  document.body.appendChild(bouton);
  document.body.appendChild(panneau);
  appliquer();
})();
</script>
`;

  // Correctif de lisibilité du mode jour des cours, injecté avec le widget
  // (présent sur toutes les pages) — voir lib/cours-mode-jour.ts.
  const styleModeJour = `<style id="lfi-lisibilite-jour">${CSS_LISIBILITE_MODE_JOUR}</style>\n`;
  let resultat = injecterAvantFermeture(html, "</head>", style + styleModeJour);
  resultat = injecterAvantFermeture(resultat, "</body>", script);
  return resultat;
}

/**
 * Remplace le bouton jour/nuit propre à chaque page de cours (jusqu'ici
 * codé à la main, fichier par fichier — deux conventions coexistent :
 * `#themeToggle` + `body.light` + localStorage `nadtech-theme` sur la
 * majorité des cours, `#themeBtn` + `[data-theme="light"]` sur
 * `html` + localStorage `nadtech_theme` sur une poignée d'entre eux) par
 * le même interrupteur animé que la barre de navigation du site
 * (components/ui/theme-toggle.tsx) — injecté ici, donc appliqué sans
 * modification manuelle à tout cours existant ou à venir.
 *
 * Ne détecte pas la convention utilisée par le fichier : bascule les DEUX
 * (classe `light` sur body ET attribut `data-theme` sur html) à chaque
 * clic, sans effet sur celle qu'un cours donné n'utilise pas. Retire
 * l'ancien bouton s'il existe (les deux id possibles) pour ne pas avoir
 * deux bascules ; reprend la préférence déjà sauvegardée par l'élève sous
 * l'une ou l'autre ancienne clé pour ne pas la lui faire perdre.
 */
export function injecterBasculeThemeCours(html: string): string {
  const style = `
<style id="lfi-theme-switch-style">
  .lfi-theme-switch {
    position: fixed; top: 16px; right: 16px; z-index: 2147483000;
    width: 48px; height: 26px; border-radius: 999px; padding: 0; border: none; cursor: pointer;
    overflow: hidden; -webkit-tap-highlight-color: transparent;
    background: linear-gradient(100deg, #a9d3e8 0%, #5e9fd6 100%);
    box-shadow: 0 0 0 1px rgba(255,255,255,.35) inset, 0 8px 24px -12px rgba(0,0,0,.5);
    transition: background .6s ease, box-shadow .6s ease;
  }
  .lfi-theme-switch.lfi-theme-switch-night {
    background: linear-gradient(100deg, #12123f 0%, #2c2f60 100%);
    box-shadow: 0 0 0 1px rgba(255,255,255,.12) inset, 0 8px 24px -12px rgba(0,0,0,.6);
  }
  .lfi-theme-switch-stars { position: absolute; inset: 0; opacity: 0; transition: opacity .6s ease; }
  .lfi-theme-switch-night .lfi-theme-switch-stars { opacity: 1; }
  .lfi-theme-switch-stars span {
    position: absolute; width: 2px; height: 2px; border-radius: 50%; background: #fff;
    animation: lfiThemeTwinkle 2.6s ease-in-out infinite;
  }
  .lfi-theme-switch-stars span:nth-child(1) { top: 30%; left: 60%; animation-delay: 0s; }
  .lfi-theme-switch-stars span:nth-child(2) { top: 65%; left: 72%; animation-delay: .8s; }
  .lfi-theme-switch-stars span:nth-child(3) { top: 45%; left: 85%; animation-delay: 1.6s; }
  @keyframes lfiThemeTwinkle { 0%, 100% { opacity: .2; } 50% { opacity: 1; } }
  .lfi-theme-switch-knob {
    position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; font-size: 12px; line-height: 1;
    background: radial-gradient(circle at 32% 30%, #fff6c8, #ffe98a 60%, #f7d55c 100%);
    box-shadow: 0 0 8px 2px rgba(255,233,138,.75);
    transition: left .5s cubic-bezier(.65,-.1,.25,1.15), background .5s ease, box-shadow .5s ease;
  }
  .lfi-theme-switch-night .lfi-theme-switch-knob {
    left: 25px;
    background: radial-gradient(circle at 32% 30%, #ffffff, #eef1ff 55%, #dfe6ff 100%);
    box-shadow: 0 0 8px 3px rgba(255,255,255,.85), 0 0 16px 5px rgba(160,190,255,.55);
  }
  @media (prefers-reduced-motion: reduce) {
    .lfi-theme-switch, .lfi-theme-switch * { animation: none !important; }
    .lfi-theme-switch-knob { transition-duration: .01s; }
  }
</style>
`;

  const script = `
<script>
(function(){
  var ancien = document.getElementById('themeToggle') || document.getElementById('themeBtn');
  if (ancien) ancien.remove();

  var CLE = 'lfi-cours-theme';

  function estClair(){
    return document.body.classList.contains('light')
      || document.documentElement.getAttribute('data-theme') === 'light';
  }

  function appliquer(clair){
    document.body.classList.toggle('light', clair);
    document.documentElement.setAttribute('data-theme', clair ? 'light' : 'dark');
    try { localStorage.setItem(CLE, clair ? 'light' : 'dark'); } catch(e) {}
  }

  var sauvegarde = null;
  try {
    sauvegarde = localStorage.getItem(CLE)
      || localStorage.getItem('nadtech-theme')
      || localStorage.getItem('nadtech_theme');
  } catch(e) {}
  if (sauvegarde === 'light' || sauvegarde === 'dark') {
    appliquer(sauvegarde === 'light');
  }

  var bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.id = 'lfiThemeSwitch';
  bouton.setAttribute('aria-label', 'Basculer jour / nuit');

  function majBouton(){
    var clair = estClair();
    bouton.className = 'lfi-theme-switch' + (clair ? '' : ' lfi-theme-switch-night');
    bouton.title = clair ? 'Passer en mode nuit' : 'Passer en mode jour';
    bouton.setAttribute('aria-pressed', clair ? 'false' : 'true');
    bouton.innerHTML =
      '<span class="lfi-theme-switch-stars" aria-hidden="true"><span></span><span></span><span></span></span>' +
      '<span class="lfi-theme-switch-knob" aria-hidden="true">' + (clair ? '☀️' : '🌙') + '</span>';
  }

  majBouton();
  bouton.addEventListener('click', function(){
    appliquer(!estClair());
    majBouton();
  });

  document.body.appendChild(bouton);
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", script);
  return resultat;
}

/**
 * Bouton « Accueil » sur une page de cours ouverte seule. Une page de cours
 * est servie en HTML brut, hors de la navigation du site : dans
 * l'application installée sur téléphone (affichage `standalone`, sans barre
 * du navigateur) l'élève n'avait plus aucun moyen d'en sortir. Simple lien,
 * placé à droite des boutons calculatrice et clavier (voir
 * injecterCalculatrice). Retiré quand la page est affichée dans un iframe
 * (voir components/cours-contenu.tsx) : la navigation du site reste alors
 * visible autour.
 */
export function injecterBoutonAccueil(html: string, href: string): string {
  const style = `
<style id="lfi-accueil-style">
  #lfi-accueil-bouton {
    position: fixed; top: 16px; left: 112px; z-index: 2147483000;
    display: flex; align-items: center; gap: 6px; box-sizing: border-box;
    height: 40px; padding: 0 14px; border-radius: 9999px;
    background: #1e293b; color: #fff; border: 2px solid #22d3ee;
    font: 600 14px system-ui, sans-serif; text-decoration: none; cursor: pointer;
    box-shadow: 0 2px 10px rgba(0,0,0,.35);
  }
  #lfi-accueil-bouton svg { width: 18px; height: 18px; flex-shrink: 0; }
  @media print { #lfi-accueil-bouton { display: none !important; } }
</style>
`;

  const bouton = `
<a id="lfi-accueil-bouton" href="${href}" aria-label="Retour à l'accueil">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>
  Accueil
</a>
<script>
(function(){
  if (window.self === window.top) return;
  var bouton = document.getElementById('lfi-accueil-bouton');
  if (bouton) bouton.remove();
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", bouton);
  return resultat;
}

/**
 * Bouton « PDF » sur une page de cours ou d'exercices : ouvre la version
 * imprimable dans un nouvel onglet, qui lance elle-même l'impression (voir
 * app/api/cours/[id]/telecharger-html?apercu=1 et injecterStylesImpression).
 * Le PDF contient les corrections seulement quand le prof a activé le
 * corrigé du cours — c'est la route qui décide, pas ce bouton.
 *
 * Premier bouton en haut à gauche : la calculatrice, le clavier et
 * « Accueil » (voir injecterCalculatrice et injecterBoutonAccueil) sont
 * décalés d'un cran vers la droite, seulement sur les pages qui ont ce bouton.
 */
// Cartabo : reçoit l'adresse de la version imprimable (Nadtech : l'identifiant du cours).
export function injecterBoutonPdf(html: string, href: string): string {
  const style = `
<style id="lfi-pdf-style">
  #lfi-pdf-bouton {
    position: fixed; top: 16px; left: 16px; z-index: 2147483000;
    display: flex; align-items: center; justify-content: center; box-sizing: border-box;
    width: 40px; height: 40px; border-radius: 9999px;
    background: #1e293b; color: #fff; border: 2px solid #a78bfa;
    font: 700 12px system-ui, sans-serif; letter-spacing: .02em; text-decoration: none; cursor: pointer;
    box-shadow: 0 2px 10px rgba(0,0,0,.35);
  }
  html body #lfi-calculatrice-bouton { left: 64px; }
  html body #lfi-clavier-bouton { left: 112px; }
  html body #lfi-accueil-bouton { left: 160px; }
  @media print { #lfi-pdf-bouton { display: none !important; } }
</style>
`;

  const bouton = `
<a id="lfi-pdf-bouton" href="${href.replace(/"/g, "&quot;")}" target="_blank" rel="noopener" title="Télécharger en PDF" aria-label="Télécharger en PDF">PDF</a>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", bouton);
  return resultat;
}

/**
 * Applique automatiquement les réglages de "Confort de lecture" de l'élève
 * (voir app/eleve/profil/confort-lecture-form.tsx) sur la page de cours —
 * contrairement au widget d'accessibilité (zoom/contraste, ci-dessus), ces
 * préférences viennent de la base (liées au compte, pas du navigateur), donc
 * appliquées ici côté serveur directement sous forme de classes sur `<body>`
 * plutôt qu'en JS après coup : pas de flash possible, aucun script à
 * exécuter. Le style est toujours injecté (coût négligeable) ; seules les
 * classes réellement actives lui donnent un effet.
 *
 * Volontairement en manipulation de chaîne (comme injecterAvantFermeture),
 * PAS via cheerio.load()/$.html() : cette fonction s'exécute après les
 * widgets déjà injectés en JS brut (tuteur, dépôt, progression...), et une
 * re-sérialisation complète du document risquerait d'abîmer leur contenu
 * `<script>` (voir le commentaire d'injecterAvantFermeture). Le vrai premier
 * `<body` du fichier est forcément la vraie balise (un mini-document
 * embarqué, s'il y en a un, est plus loin dans le corps de la page).
 */
function ajouterClassesBody(html: string, classes: string[]): string {
  const debut = html.indexOf("<body");
  if (debut === -1) return html;
  const finBalise = html.indexOf(">", debut);
  if (finBalise === -1) return html;

  const balise = html.slice(debut, finBalise + 1);
  const nouvelleBalise = /\sclass="/.test(balise)
    ? balise.replace(/\sclass="/, ` class="${classes.join(" ")} `)
    : balise.replace(/^<body/, `<body class="${classes.join(" ")}"`);

  return html.slice(0, debut) + nouvelleBalise + html.slice(finBalise + 1);
}
const STYLE_CONFORT_LECTURE = `
<style id="lfi-confort-lecture-style">
  @font-face {
    font-family: "OpenDyslexic";
    src: url("/fonts/opendyslexic/opendyslexic-400.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "OpenDyslexic";
    src: url("/fonts/opendyslexic/opendyslexic-700.woff2") format("woff2");
    font-weight: 700;
    font-style: normal;
    font-display: swap;
  }
  body.lfi-confort-police, body.lfi-confort-police * {
    font-family: "OpenDyslexic", sans-serif !important;
  }
  body.lfi-confort-interligne,
  body.lfi-confort-interligne p,
  body.lfi-confort-interligne li,
  body.lfi-confort-interligne td,
  body.lfi-confort-interligne dd,
  body.lfi-confort-interligne blockquote {
    line-height: 1.9 !important;
  }
  body.lfi-confort-interligne pre,
  body.lfi-confort-interligne code,
  body.lfi-confort-interligne textarea {
    line-height: normal !important;
  }
  body.lfi-confort-fond {
    background-color: #f7f0dd !important;
  }
  body.lfi-confort-anim-reduites,
  body.lfi-confort-anim-reduites * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
</style>
`;

export function injecterConfortLecture(html: string, prefs: PrefsConfortLecture): string {
  const classes = [
    prefs.confortPoliceAdaptee && "lfi-confort-police",
    prefs.confortInterlignage && "lfi-confort-interligne",
    prefs.confortFondTeinte && "lfi-confort-fond",
    prefs.confortAnimationsReduites && "lfi-confort-anim-reduites",
  ].filter((c): c is string => Boolean(c));

  if (classes.length === 0) return html;

  const resultat = ajouterClassesBody(html, classes);
  return injecterAvantFermeture(resultat, "</head>", STYLE_CONFORT_LECTURE);
}

/**
 * Lecture à voix haute du cours (API SpeechSynthesis du navigateur, aucun
 * service externe) — bouton flottant en haut à droite, sous le bouton
 * jour/nuit propre au gabarit des cours interactifs (`#themeToggle`,
 * `top:16px; right:16px`, voir contenu/cours/*.html) : décalé plus bas pour
 * ne pas le recouvrir. Toutes les pages, aucun réglage prof, comme les
 * autres widgets de confort de cette section : s'efface lui-même en JS si le
 * navigateur ne supporte pas SpeechSynthesis (pas de détection côté serveur
 * possible).
 *
 * Le texte lu est recalculé au clic, pas au chargement de la page : un clone
 * du <body> DANS le DOM (donc mis en page, `innerText` s'appuie dessus pour
 * ignorer ce qui est masqué par CSS) duquel on retire scripts/styles/svg/
 * boutons/champs et les conteneurs des autres widgets — sans ça, "Envoyer",
 * "Tuteur —", les questions de feedback etc. se retrouveraient lus avec le
 * cours.
 *
 * Pause/reprise n'utilise PAS `speechSynthesis.pause()/.resume()` : ces deux
 * méthodes sont notoirement peu fiables dans Chrome (ne remettent parfois
 * jamais le son en route). Le texte est découpé en phrases ; "pause" annule
 * l'utterance en cours et retient la phrase où on en était, "reprendre" relit
 * à partir de cette phrase — fiable sur tous les navigateurs, au prix de
 * reprendre en début de phrase plutôt qu'au mot exact. Changer la vitesse en
 * cours de lecture relance à partir de la phrase courante (pas depuis le
 * début du cours).
 */
export function injecterWidgetLectureVoixHaute(html: string): string {
  const style = `
<style id="lfi-lecture-style">
  #lfi-lecture-bouton {
    position: fixed; top: 72px; right: 16px; z-index: 2147483000;
    display: flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 9999px;
    background: #1e293b; color: #fff; border: 2px solid #34d399;
    font: 600 13px system-ui, sans-serif; cursor: pointer;
    box-shadow: 0 2px 10px rgba(0,0,0,.35);
  }
  #lfi-lecture-panneau {
    position: fixed; top: 120px; right: 16px; z-index: 2147483000;
    display: none; flex-direction: column; gap: 10px;
    background: #0f172a; color: #fff; border: 1px solid #334155;
    border-radius: 12px; padding: 14px; min-width: 200px;
    box-shadow: 0 4px 20px rgba(0,0,0,.45); font: 14px system-ui, sans-serif;
  }
  #lfi-lecture-panneau.lfi-ouvert { display: flex; }
  #lfi-lecture-panneau button, #lfi-lecture-panneau select {
    font: inherit; border: 1px solid #334155; border-radius: 8px;
    background: #1e293b; color: #fff; padding: 6px 10px; cursor: pointer;
  }
  #lfi-lecture-panneau button:hover { border-color: #34d399; }
  #lfi-lecture-ligne { display: flex; align-items: center; gap: 8px; }
  #lfi-lecture-vitesse { flex: 1; }
  #lfi-lecture-etat { font-size: 12px; color: #9aa7c2; }
</style>
`;

  const script = `
<script>
(function(){
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return;

  var bouton = document.createElement('button');
  bouton.id = 'lfi-lecture-bouton';
  bouton.type = 'button';
  bouton.innerHTML = '🔊 Écouter ce cours';

  var panneau = document.createElement('div');
  panneau.id = 'lfi-lecture-panneau';

  var ligne = document.createElement('div');
  ligne.id = 'lfi-lecture-ligne';
  var boutonLecture = document.createElement('button');
  boutonLecture.type = 'button';
  boutonLecture.textContent = '▶️ Lire';
  var select = document.createElement('select');
  select.id = 'lfi-lecture-vitesse';
  [['0.75','0.75x'],['1','1x (normal)'],['1.25','1.25x'],['1.5','1.5x'],['2','2x']].forEach(function(p){
    var opt = document.createElement('option');
    opt.value = p[0];
    opt.textContent = p[1];
    if (p[0] === '1') opt.selected = true;
    select.appendChild(opt);
  });
  ligne.appendChild(boutonLecture);
  ligne.appendChild(select);

  var etat = document.createElement('p');
  etat.id = 'lfi-lecture-etat';
  etat.textContent = '';

  panneau.appendChild(ligne);
  panneau.appendChild(etat);

  document.body.appendChild(bouton);
  document.body.appendChild(panneau);

  bouton.addEventListener('click', function(){
    panneau.classList.toggle('lfi-ouvert');
  });

  var IDS_A_RETIRER = ['lfi-tuteur-panneau', 'lfi-feedback-widget', 'lfi-accessibilite-panneau', 'lfi-accessibilite-bouton', 'lfi-lecture-bouton', 'lfi-lecture-panneau'];

  function texteDuCours(){
    var clone = document.body.cloneNode(true);
    IDS_A_RETIRER.forEach(function(id){
      var el = clone.querySelector('#' + id);
      if (el) el.remove();
    });
    clone.querySelectorAll('script, style, svg, button, input, textarea, select').forEach(function(el){ el.remove(); });
    var texte = clone.textContent || '';
    return texte.replace(/\\s+/g, ' ').trim();
  }

  var segments = [];
  var segmentIndex = 0;
  var enLecture = false;
  var enPause = false;
  // Mis à vrai juste avant un cancel() volontaire (pause, changement de
  // vitesse) : sans lui, onend/onerror de l'utterance annulée croirait que
  // la phrase est terminée normalement et enchaînerait sur la suivante.
  var annulationVolontaire = false;

  function decouperEnPhrases(texte){
    return texte.match(/[^.!?\\n]+[.!?\\n]*/g) || [texte];
  }

  function reinitialiser(){
    enLecture = false;
    enPause = false;
    segments = [];
    segmentIndex = 0;
    boutonLecture.textContent = '▶️ Lire';
    etat.textContent = '';
  }

  function voixFrancaise(){
    return window.speechSynthesis.getVoices().find(function(v){ return v.lang && v.lang.indexOf('fr') === 0; });
  }

  function parlerPhrase(i){
    if (i >= segments.length) { reinitialiser(); return; }

    var utterance = new SpeechSynthesisUtterance(segments[i]);
    utterance.lang = 'fr-FR';
    utterance.rate = parseFloat(select.value) || 1;
    var voix = voixFrancaise();
    if (voix) utterance.voice = voix;

    utterance.onend = function(){
      if (annulationVolontaire) { annulationVolontaire = false; return; }
      segmentIndex = i + 1;
      parlerPhrase(segmentIndex);
    };
    utterance.onerror = function(){
      if (annulationVolontaire) { annulationVolontaire = false; return; }
      reinitialiser();
    };

    window.speechSynthesis.speak(utterance);
  }

  function lancerLecture(){
    var texte = texteDuCours();
    if (!texte) { etat.textContent = "Rien à lire sur cette page."; return; }

    segments = decouperEnPhrases(texte);
    segmentIndex = 0;
    enLecture = true;
    enPause = false;
    boutonLecture.textContent = '⏸️ Pause';
    etat.textContent = 'Lecture en cours…';

    window.speechSynthesis.cancel();
    parlerPhrase(0);
  }

  function mettreEnPause(){
    annulationVolontaire = true;
    window.speechSynthesis.cancel();
    enPause = true;
    boutonLecture.textContent = '▶️ Reprendre';
    etat.textContent = 'En pause.';
  }

  function reprendreLecture(){
    enPause = false;
    boutonLecture.textContent = '⏸️ Pause';
    etat.textContent = 'Lecture en cours…';
    parlerPhrase(segmentIndex);
  }

  boutonLecture.addEventListener('click', function(){
    if (!enLecture) { lancerLecture(); return; }
    if (enPause) { reprendreLecture(); } else { mettreEnPause(); }
  });

  select.addEventListener('change', function(){
    if (enLecture && !enPause) {
      annulationVolontaire = true;
      window.speechSynthesis.cancel();
      parlerPhrase(segmentIndex);
    }
  });

  window.addEventListener('beforeunload', function(){ window.speechSynthesis.cancel(); });
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", script);
  return resultat;
}

/**
 * Dictée vocale pour les réponses rédigées (`textarea` hors zones de code) :
 * un petit bouton micro à côté de chaque zone, pour les élèves qui écrivent
 * difficilement (dysgraphie, dyspraxie...). Ouvert à tous, sans réglage prof.
 *
 * Utilise SpeechRecognition du navigateur (Chrome/Edge/Safari) : le bouton
 * n'est simplement pas ajouté ailleurs (Firefox). Le navigateur peut envoyer
 * l'audio à son propre service de reconnaissance ; c'est pourquoi rien ne
 * démarre sans un clic explicite de l'élève sur le micro.
 *
 * Une zone qui n'est pas une réponse (bloc-notes de brouillon répété sous
 * chaque question, par exemple) s'en dispense avec `data-sans-dictee`.
 *
 * Le texte dicté est inséré à la position du curseur puis un événement
 * `input` est émis, pour que la sauvegarde automatique des réponses le voie.
 */
export function injecterDictee(html: string): string {
  const style = `
<style id="lfi-dictee-style">
  .lfi-dictee-bouton {
    display: inline-flex; align-items: center; gap: 6px; margin: 4px 0;
    padding: 4px 12px; border-radius: 9999px; cursor: pointer;
    background: #1e293b; color: #fff; border: 2px solid #34d399;
    font: 600 13px system-ui, sans-serif;
  }
  .lfi-dictee-bouton[aria-pressed="true"] { background: #7f1d1d; border-color: #f87171; }
</style>
`;

  const script = `
<script>
(function(){
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  var enCours = null;

  function arreter(){
    if (enCours) { try { enCours.reco.stop(); } catch (e) {} }
  }

  function ajouterBouton(zone){
    if (zone.dataset.lfiDictee) return;
    zone.dataset.lfiDictee = '1';
    var bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'lfi-dictee-bouton';
    bouton.setAttribute('aria-pressed', 'false');
    bouton.textContent = '🎤 Dicter ma réponse';
    zone.parentNode.insertBefore(bouton, zone.nextSibling);

    bouton.addEventListener('click', function(){
      if (enCours && enCours.bouton === bouton) { arreter(); return; }
      arreter();
      var reco = new SR();
      reco.lang = 'fr-FR';
      reco.continuous = true;
      reco.interimResults = false;
      reco.onresult = function(e){
        var texte = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) texte += e.results[i][0].transcript;
        }
        if (!texte) return;
        var debut = zone.selectionStart, fin = zone.selectionEnd;
        if (typeof debut !== 'number') { debut = fin = zone.value.length; }
        var avant = zone.value.slice(0, debut), apres = zone.value.slice(fin);
        var espace = avant && !/\\s$/.test(avant) ? ' ' : '';
        zone.value = avant + espace + texte.trim() + apres;
        var pos = (avant + espace + texte.trim()).length;
        zone.setSelectionRange(pos, pos);
        zone.dispatchEvent(new Event('input', { bubbles: true }));
      };
      function fini(){
        bouton.setAttribute('aria-pressed', 'false');
        bouton.textContent = '🎤 Dicter ma réponse';
        if (enCours && enCours.bouton === bouton) enCours = null;
      }
      reco.onend = fini;
      reco.onerror = fini;
      enCours = { reco: reco, bouton: bouton };
      bouton.setAttribute('aria-pressed', 'true');
      bouton.textContent = '⏹ Arrêter la dictée';
      try { reco.start(); } catch (e) { fini(); }
    });
  }

  function init(){
    document.querySelectorAll('textarea:not(.code):not([data-sans-dictee])').forEach(ajouterBouton);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", script);
  return resultat;
}

/**
 * Calculatrice flottante sur les pages d'exercices — pour les élèves qui
 * préfèrent ne pas faire les calculs de tête. Bouton discret en haut à
 * gauche (les trois autres coins sont déjà pris : accessibilité en bas à
 * gauche, tuteur en bas à droite, lecture à voix haute en haut à droite).
 * Calcul à deux opérandes classique (pas d'évaluation d'expression, pas
 * d'`eval`) : suffisant pour une calculatrice de poche, et pas de surface
 * d'injection à auditer.
 */
export function injecterCalculatrice(html: string): string {
  const style = `
<style id="lfi-calculatrice-style">
  #lfi-calculatrice-bouton {
    position: fixed; top: 16px; left: 16px; z-index: 2147483000;
    display: flex; align-items: center; justify-content: center;
    width: 40px; height: 40px; border-radius: 9999px;
    background: #1e293b; color: #fff; border: 2px solid #f59e0b;
    font-size: 18px; cursor: pointer;
    box-shadow: 0 2px 10px rgba(0,0,0,.35);
  }
  #lfi-calculatrice-panneau {
    position: fixed; top: 64px; left: 16px; z-index: 2147483000;
    display: none; flex-direction: column; gap: 6px;
    background: #0f172a; border: 1px solid #334155; border-radius: 12px;
    padding: 12px; width: 200px; box-shadow: 0 4px 20px rgba(0,0,0,.45);
    font: 14px system-ui, sans-serif;
  }
  #lfi-calculatrice-panneau.lfi-ouvert { display: flex; }
  #lfi-calculatrice-affichage {
    background: #1e293b; color: #fff; border: 1px solid #334155; border-radius: 8px;
    padding: 8px 10px; text-align: right; font: 600 20px monospace; overflow-x: auto;
    white-space: nowrap; min-height: 28px;
  }
  #lfi-calculatrice-grille { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  #lfi-calculatrice-grille button {
    font: inherit; border: 1px solid #334155; border-radius: 8px;
    background: #1e293b; color: #fff; padding: 8px 0; cursor: pointer;
  }
  #lfi-calculatrice-grille button:hover { border-color: #f59e0b; }
  #lfi-calculatrice-grille button[data-op] { color: #fbbf24; }
  #lfi-calculatrice-grille button[data-action="effacer"] { color: #fb7185; }
  #lfi-clavier-bouton {
    position: fixed; top: 16px; left: 64px; z-index: 2147483000;
    display: flex; align-items: center; justify-content: center;
    width: 40px; height: 40px; border-radius: 9999px;
    background: #1e293b; color: #fff; border: 2px solid #38bdf8;
    font-size: 18px; cursor: pointer;
    box-shadow: 0 2px 10px rgba(0,0,0,.35);
  }
  #lfi-clavier-panneau {
    position: fixed; top: 64px; left: 64px; z-index: 2147483000;
    display: none; flex-direction: column; gap: 8px;
    background: #0f172a; border: 1px solid #334155; border-radius: 12px;
    padding: 12px; width: 300px; max-width: calc(100vw - 32px);
    box-shadow: 0 4px 20px rgba(0,0,0,.45); font: 14px system-ui, sans-serif; color: #cbd5e1;
  }
  #lfi-clavier-panneau.lfi-ouvert { display: flex; }
  #lfi-clavier-onglets { display: flex; gap: 6px; }
  #lfi-clavier-onglets button {
    flex: 1; font: inherit; font-size: 12px; border: 1px solid #334155; border-radius: 8px;
    background: #1e293b; color: #cbd5e1; padding: 6px 0; cursor: pointer;
  }
  #lfi-clavier-onglets button[aria-selected="true"] { border-color: #38bdf8; color: #fff; }
  #lfi-clavier-touches { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; }
  #lfi-clavier-touches button {
    font: 600 15px monospace; border: 1px solid #334155; border-radius: 8px;
    background: #1e293b; color: #fff; padding: 7px 0; cursor: pointer;
  }
  #lfi-clavier-touches button:hover { border-color: #38bdf8; }
  .lfi-poignee {
    cursor: grab; touch-action: none; user-select: none; text-align: center;
    font-size: 11px; color: #94a3b8; letter-spacing: .08em; padding: 0 0 2px;
  }
  .lfi-poignee:active { cursor: grabbing; }
  .lfi-fermer {
    position: absolute; top: 6px; right: 8px; width: 24px; height: 24px; border-radius: 9999px;
    border: 1px solid #334155; background: #1e293b; color: #fff; font: 700 13px system-ui, sans-serif;
    line-height: 1; cursor: pointer; padding: 0;
  }
  .lfi-fermer:hover { border-color: #fb7185; color: #fb7185; }
  #lfi-clavier-touches button.lfi-large { grid-column: span 2; }
  #lfi-clavier-touches button.lfi-espace { grid-column: span 4; }
  #lfi-clavier-aide { margin: 0; font-size: 11px; color: #94a3b8; }
</style>
`;

  const script = `
<script>
(function(){
  var bouton = document.createElement('button');
  bouton.id = 'lfi-calculatrice-bouton';
  bouton.type = 'button';
  bouton.setAttribute('aria-label', 'Calculatrice');
  bouton.textContent = '🧮';

  var panneau = document.createElement('div');
  panneau.id = 'lfi-calculatrice-panneau';

  var affichage = document.createElement('div');
  affichage.id = 'lfi-calculatrice-affichage';
  affichage.textContent = '0';

  var grille = document.createElement('div');
  grille.id = 'lfi-calculatrice-grille';

  var TOUCHES = [
    ['C', 'action:effacer'], ['⌫', 'action:retour'], ['%', 'op:%'], ['÷', 'op:/'],
    ['7', 'chiffre'], ['8', 'chiffre'], ['9', 'chiffre'], ['×', 'op:*'],
    ['4', 'chiffre'], ['5', 'chiffre'], ['6', 'chiffre'], ['-', 'op:-'],
    ['1', 'chiffre'], ['2', 'chiffre'], ['3', 'chiffre'], ['+', 'op:+'],
    ['0', 'chiffre'], [',', 'virgule'], ['=', 'action:egale'], ['', '']
  ];

  var valeur = '0';
  var precedente = null;
  var operateur = null;
  var effacerAuProchainChiffre = false;

  function majAffichage(){ affichage.textContent = valeur.replace('.', ','); }

  function saisirChiffre(chiffre){
    if (effacerAuProchainChiffre) { valeur = '0'; effacerAuProchainChiffre = false; }
    valeur = (valeur === '0') ? chiffre : valeur + chiffre;
    majAffichage();
  }

  function saisirVirgule(){
    if (effacerAuProchainChiffre) { valeur = '0'; effacerAuProchainChiffre = false; }
    if (valeur.indexOf('.') === -1) valeur += '.';
    majAffichage();
  }

  function appliquerOperateur(op){
    if (operateur && !effacerAuProchainChiffre) {
      calculer();
    }
    precedente = parseFloat(valeur);
    operateur = op;
    effacerAuProchainChiffre = true;
  }

  function calculer(){
    if (operateur === null || precedente === null) return;
    var courante = parseFloat(valeur);
    var resultat = courante;
    if (operateur === '+') resultat = precedente + courante;
    else if (operateur === '-') resultat = precedente - courante;
    else if (operateur === '*') resultat = precedente * courante;
    else if (operateur === '/') resultat = courante === 0 ? NaN : precedente / courante;
    else if (operateur === '%') resultat = precedente % courante;

    valeur = Number.isFinite(resultat) ? String(Math.round(resultat * 1e10) / 1e10) : 'Erreur';
    precedente = null;
    operateur = null;
    effacerAuProchainChiffre = true;
    majAffichage();
  }

  function effacer(){
    valeur = '0'; precedente = null; operateur = null; effacerAuProchainChiffre = false;
    majAffichage();
  }

  function retourArriere(){
    valeur = valeur.length > 1 ? valeur.slice(0, -1) : '0';
    majAffichage();
  }

  TOUCHES.forEach(function(t){
    var label = t[0], type = t[1];
    if (!label) { grille.appendChild(document.createElement('span')); return; }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    if (type === 'chiffre') {
      btn.addEventListener('click', function(){ saisirChiffre(label); });
    } else if (type === 'virgule') {
      btn.addEventListener('click', saisirVirgule);
    } else if (type.indexOf('op:') === 0) {
      btn.setAttribute('data-op', '1');
      btn.addEventListener('click', function(){ appliquerOperateur(type.slice(3)); });
    } else if (type === 'action:effacer') {
      btn.setAttribute('data-action', 'effacer');
      btn.addEventListener('click', effacer);
    } else if (type === 'action:retour') {
      btn.addEventListener('click', retourArriere);
    } else if (type === 'action:egale') {
      btn.addEventListener('click', calculer);
    }
    grille.appendChild(btn);
  });

  panneau.appendChild(affichage);
  panneau.appendChild(grille);
  document.body.appendChild(bouton);
  document.body.appendChild(panneau);

  bouton.addEventListener('click', function(){
    panneau.classList.toggle('lfi-ouvert');
  });

  // Pavé numérique / clavier du PC : actif quand la calculatrice est ouverte
  // et que l'élève n'est pas en train de taper dans un champ.
  function dansUnChamp(cible){
    if (!cible || !cible.tagName) return false;
    var tag = cible.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || cible.isContentEditable;
  }
  document.addEventListener('keydown', function(e){
    if (!panneau.classList.contains('lfi-ouvert')) return;
    if (e.ctrlKey || e.metaKey || e.altKey || dansUnChamp(e.target)) return;
    var k = e.key;
    var pris = true;
    if (k >= '0' && k <= '9') saisirChiffre(k);
    else if (k === '.' || k === ',') saisirVirgule();
    else if (k === '+' || k === '-' || k === '*' || k === '/' || k === '%') appliquerOperateur(k);
    else if (k === 'Enter' || k === '=') calculer();
    else if (k === 'Backspace') retourArriere();
    else if (k === 'Delete' || k === 'c' || k === 'C') effacer();
    else if (k === 'Escape') panneau.classList.remove('lfi-ouvert');
    else pris = false;
    if (pris) e.preventDefault();
  });

  // Clavier visuel : insère des caractères spéciaux (code, maths, sciences)
  // dans le dernier champ de texte utilisé.
  var GROUPES = [
    ['Abc', []],
    ['Code', ['{','}','[',']','(',')','<','>','=','!','==','!=','<=','>=','_','#',':',';','"',"'",'\\\\','|','&','~','%','**','//','+=','->','\u21E5']],
    ['Maths', ['\u03C0','\u221A','\u00B2','\u00B3','\u207F','\u00B1','\u00D7','\u00F7','\u2264','\u2265','\u2260','\u2248','\u221E','\u03A3','\u222B','\u2208','\u2209','\u222A','\u2229','\u2282','\u2205','\u2192','\u21D2','\u2200','\u2203','\u00AC','\u2227','\u2228','\u211D','\u2115','\u2124']],
    ['Sciences', ['\u00B0','\u00B5','\u03A9','\u0394','\u03B1','\u03B2','\u03B3','\u03BB','\u03B8','\u03C9','\u03C1','\u03C3','\u03C6','\u03B5','\u03C4','\u207B\u00B9','\u2070','\u00B9','\u2081','\u2082','\u2083','\u2084','\u2192','\u21CC','\u00B7','\u2030','\u2022','\u2245','\u221D','\u2211','\u2207']]
  ];

  var dernierChamp = null;
  document.addEventListener('focusin', function(e){
    var c = e.target;
    if (c && (c.tagName === 'TEXTAREA' || (c.tagName === 'INPUT' && /^(text|search|)$/.test(c.type))) && !c.closest('#lfi-clavier-panneau')) {
      dernierChamp = c;
    }
  });

  function inserer(texte){
    var c = dernierChamp;
    if (!c || !document.body.contains(c) || c.readOnly || c.disabled) {
      aide.textContent = "Clique d'abord dans une zone de réponse ou de code.";
      return;
    }
    aide.textContent = 'Insère dans la zone sélectionnée.';
    var debut = c.selectionStart == null ? c.value.length : c.selectionStart;
    var fin = c.selectionEnd == null ? c.value.length : c.selectionEnd;
    c.focus();
    c.setRangeText(texte, debut, fin, 'end');
    // Déclenche la sauvegarde automatique / autres écouteurs "input".
    c.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Éléments déplaçables à la souris ou au doigt (pour ne pas cacher un
  // texte) ; la position est mémorisée dans le navigateur. On décale avec la
  // propriété CSS translate (en px CSS de l'élément) plutôt qu'avec
  // left/top : le zoom du widget d'accessibilité (body.style.zoom) change
  // l'échelle des coordonnées, on la corrige donc par le rapport
  // largeur affichée / largeur CSS.
  function rendreDeplacable(el, poignee, cle, surChangement){
    var tx = 0, ty = 0;
    function echelle(){
      var w = el.offsetWidth;
      return w ? el.getBoundingClientRect().width / w : 1;
    }
    function appliquer(){
      el.style.translate = tx + 'px ' + ty + 'px';
      if (surChangement) surChangement(tx, ty);
    }
    function ramenerDansEcran(){
      var r = el.getBoundingClientRect();
      if (!r.width) return;
      var z = echelle() || 1;
      var dx = 0, dy = 0;
      if (r.left < 0) dx = -r.left;
      else if (r.right > window.innerWidth) dx = window.innerWidth - r.right;
      if (r.top < 0) dy = -r.top;
      else if (r.bottom > window.innerHeight) dy = window.innerHeight - r.bottom;
      if (dx || dy) { tx += dx / z; ty += dy / z; appliquer(); }
    }
    try {
      var sauve = JSON.parse(localStorage.getItem(cle) || 'null');
      if (sauve && typeof sauve.x === 'number' && typeof sauve.y === 'number') { tx = sauve.x; ty = sauve.y; appliquer(); }
    } catch (e) {}
    window.addEventListener('resize', ramenerDansEcran);
    if (el.tagName === 'BUTTON') ramenerDansEcran();

    poignee.style.touchAction = 'none';
    poignee.addEventListener('pointerdown', function(e){
      if (e.button !== undefined && e.button !== 0) return;
      var x0 = e.clientX, y0 = e.clientY, tx0 = tx, ty0 = ty, z = echelle() || 1, deplace = false;
      try { poignee.setPointerCapture(e.pointerId); } catch (err) {}
      function bouger(ev){
        if (!deplace && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 5) return;
        deplace = true;
        tx = tx0 + (ev.clientX - x0) / z;
        ty = ty0 + (ev.clientY - y0) / z;
        appliquer();
      }
      function fin(){
        poignee.removeEventListener('pointermove', bouger);
        poignee.removeEventListener('pointerup', fin);
        poignee.removeEventListener('pointercancel', fin);
        if (!deplace) return;
        ramenerDansEcran();
        try { localStorage.setItem(cle, JSON.stringify({ x: tx, y: ty })); } catch (err) {}
        // Un glissé ne doit pas être pris pour un clic (ouverture du panneau).
        var bloquer = function(ev){ ev.stopImmediatePropagation(); ev.preventDefault(); };
        poignee.addEventListener('click', bloquer, { capture: true, once: true });
        setTimeout(function(){ poignee.removeEventListener('click', bloquer, true); }, 0);
      }
      poignee.addEventListener('pointermove', bouger);
      poignee.addEventListener('pointerup', fin);
      poignee.addEventListener('pointercancel', fin);
    });
    return { ramener: ramenerDansEcran };
  }

  function ajouterPoignee(panneauCible, cle, titre){
    var poignee = document.createElement('div');
    poignee.className = 'lfi-poignee';
    poignee.textContent = '⠿ ' + titre + ' — glisse pour déplacer';
    panneauCible.insertBefore(poignee, panneauCible.firstChild);
    rendreDeplacable(panneauCible, poignee, cle);
  }

  var boutonClavier = document.createElement('button');
  boutonClavier.id = 'lfi-clavier-bouton';
  boutonClavier.type = 'button';
  boutonClavier.setAttribute('aria-label', 'Clavier de caractères spéciaux');
  boutonClavier.textContent = '\u2328\uFE0F';

  var panneauClavier = document.createElement('div');
  panneauClavier.id = 'lfi-clavier-panneau';
  var onglets = document.createElement('div');
  onglets.id = 'lfi-clavier-onglets';
  onglets.setAttribute('role', 'tablist');
  var touches = document.createElement('div');
  touches.id = 'lfi-clavier-touches';
  var aide = document.createElement('p');
  aide.id = 'lfi-clavier-aide';
  aide.textContent = "Clique dans une zone de réponse, puis sur un caractère.";

  var majuscule = false;
  var LIGNES_ABC = ['1234567890', 'azertyuiop', 'qsdfghjklm', 'wxcvbn,.?!'];

  function supprimer(){
    var c = dernierChamp;
    if (!c || !document.body.contains(c) || c.readOnly || c.disabled) return;
    var debut = c.selectionStart == null ? c.value.length : c.selectionStart;
    var fin = c.selectionEnd == null ? c.value.length : c.selectionEnd;
    if (debut === fin) debut = Math.max(0, debut - 1);
    if (debut === fin) return;
    c.focus();
    c.setRangeText('', debut, fin, 'end');
    c.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function creerTouche(libelle, action, classe){
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = libelle;
    if (classe) b.className = classe;
    // mousedown empêché : le champ garde le focus et sa sélection.
    b.addEventListener('mousedown', function(e){ e.preventDefault(); });
    b.addEventListener('click', action);
    touches.appendChild(b);
    return b;
  }

  function afficherGroupe(index){
    Array.prototype.forEach.call(onglets.children, function(o, i){
      o.setAttribute('aria-selected', i === index ? 'true' : 'false');
    });
    touches.textContent = '';
    if (GROUPES[index][0] === 'Abc') {
      // Clavier alphanumérique simple (AZERTY) : une rangée de 10 touches.
      touches.style.gridTemplateColumns = 'repeat(10, 1fr)';
      LIGNES_ABC.forEach(function(ligne){
        ligne.split('').forEach(function(car){
          var aff = majuscule ? car.toUpperCase() : car;
          creerTouche(aff, function(){ inserer(aff); });
        });
      });
      creerTouche('\u21E7', function(){ majuscule = !majuscule; afficherGroupe(index); }, 'lfi-large').setAttribute('aria-label', 'Majuscules');
      creerTouche('espace', function(){ inserer(' '); }, 'lfi-espace');
      creerTouche('\u232B', supprimer, 'lfi-large').setAttribute('aria-label', 'Effacer');
      creerTouche('\u21B5', function(){
        if (dernierChamp && dernierChamp.tagName === 'TEXTAREA') inserer('\\n');
      }, 'lfi-large').setAttribute('aria-label', 'Retour \u00E0 la ligne');
      return;
    }
    touches.style.gridTemplateColumns = '';
    GROUPES[index][1].forEach(function(car){
      var tab = car === '\u21E5';
      var b = creerTouche(car, function(){ inserer(tab ? '    ' : car); });
      if (tab) b.setAttribute('aria-label', 'Tabulation (4 espaces)');
    });
  }
  GROUPES.forEach(function(g, i){
    var o = document.createElement('button');
    o.type = 'button';
    o.setAttribute('role', 'tab');
    o.textContent = g[0];
    o.addEventListener('mousedown', function(e){ e.preventDefault(); });
    o.addEventListener('click', function(){ afficherGroupe(i); });
    onglets.appendChild(o);
  });
  afficherGroupe(0);

  panneauClavier.appendChild(onglets);
  panneauClavier.appendChild(touches);
  panneauClavier.appendChild(aide);
  document.body.appendChild(boutonClavier);
  document.body.appendChild(panneauClavier);
  ajouterPoignee(panneauClavier, 'lfi-clavier-position', 'Clavier');
  function ajouterFermer(panneauCible){
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'lfi-fermer';
    x.textContent = '\u2715';
    x.setAttribute('aria-label', 'Fermer');
    x.addEventListener('mousedown', function(e){ e.preventDefault(); });
    x.addEventListener('click', function(){ panneauCible.classList.remove('lfi-ouvert'); });
    panneauCible.appendChild(x);
  }
  ajouterFermer(panneauClavier);
  ajouterFermer(panneau);
  ajouterPoignee(panneau, 'lfi-calculatrice-position', 'Calculatrice');

  // Boutons flottants déplaçables (glisser pour les écarter d'un texte).
  rendreDeplacable(bouton, bouton, 'lfi-calculatrice-bouton-position');
  rendreDeplacable(boutonClavier, boutonClavier, 'lfi-clavier-bouton-position');

  // Bouton Aa (widget d'accessibilité) : son panneau, ancré au-dessus du
  // bouton, suit le bouton et passe dessous s'il n'y a plus de place en haut.
  document.addEventListener('DOMContentLoaded', function(){
    var aa = document.getElementById('lfi-accessibilite-bouton');
    var panneauAa = document.getElementById('lfi-accessibilite-panneau');
    if (!aa) return;
    var posAa = { x: 0, y: 0 };
    function suivre(){
      if (!panneauAa) return;
      var dy = posAa.y;
      panneauAa.style.translate = posAa.x + 'px ' + dy + 'px';
      if (!panneauAa.classList.contains('lfi-ouvert')) return;
      var rb = aa.getBoundingClientRect(), rp = panneauAa.getBoundingClientRect();
      if (rp.top < 0 && rb.bottom + 8 + rp.height <= window.innerHeight) {
        var z = rp.width / (panneauAa.offsetWidth || rp.width) || 1;
        dy += (rb.bottom + 8 - rp.top) / z;
        panneauAa.style.translate = posAa.x + 'px ' + dy + 'px';
      }
    }
    rendreDeplacable(aa, aa, 'lfi-accessibilite-bouton-position', function(x, y){ posAa.x = x; posAa.y = y; suivre(); });
    aa.addEventListener('click', function(){ setTimeout(suivre, 0); });
  });
  boutonClavier.addEventListener('mousedown', function(e){ e.preventDefault(); });
  boutonClavier.addEventListener('click', function(){
    panneauClavier.classList.toggle('lfi-ouvert');
  });
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", script);
  return resultat;
}

/**
 * Widget de feedback rapide en fin de cours (voir CoursFeedback) — deux
 * boutons "😊 J'ai aimé" / "😕 Pas compris", cliquables une seule fois par
 * élève et par cours. Comme le widget de dépôt, repose sur
 * `window.__CONTEXTE_ELEVE__` (voir injecterContexteEleve) : sans élève
 * connecté et rattaché à une classe, le widget ne s'affiche pas du tout
 * (pas utile pour un prof qui prévisualise ou un visiteur anonyme).
 *
 * `avisExistant` vient du serveur (voir CoursFeedback) pour afficher
 * directement le message de remerciement au chargement si l'élève a déjà
 * répondu, sans aller-retour réseau ni flash des deux boutons.
 */
export function injecterWidgetFeedback(
  html: string,
  coursId: string,
  avisExistant: "POSITIF" | "NEGATIF" | null
): string {
  if (html.includes('id="lfi-feedback-widget"')) return html;

  const coursIdJson = JSON.stringify(coursId).replace(/</g, "\\u003c");
  const avisExistantJson = JSON.stringify(avisExistant);

  const bloc = `
<section id="lfi-feedback-widget" style="margin:24px auto 40px;max-width:720px;padding:18px 22px;background:#121a31;border:1px solid rgba(255,255,255,.12);border-radius:14px;color:#e9eefb;font-family:system-ui,sans-serif;text-align:center">
  <p id="lfi-feedback-question" style="margin:0 0 12px;font-size:15px;color:#9aa7c2">Ce cours t'a aidé ?</p>
  <div id="lfi-feedback-boutons" style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
    <button id="lfi-feedback-positif" type="button" style="padding:10px 18px;border-radius:10px;border:1px solid rgba(52,211,153,.4);background:rgba(52,211,153,.12);color:#e9eefb;font:inherit;cursor:pointer">😊 J'ai aimé</button>
    <button id="lfi-feedback-negatif" type="button" style="padding:10px 18px;border-radius:10px;border:1px solid rgba(251,113,133,.4);background:rgba(251,113,133,.12);color:#e9eefb;font:inherit;cursor:pointer">😕 Pas compris</button>
  </div>
  <p id="lfi-feedback-msg" role="status" style="margin:12px 0 0;font-size:13px;color:#fb7185;min-height:16px"></p>
</section>
<script>
(function(){
  var COURS_ID = ${coursIdJson};
  var AVIS_EXISTANT = ${avisExistantJson};
  var contexte = window.__CONTEXTE_ELEVE__ || null;

  var section = document.getElementById('lfi-feedback-widget');
  if (!section) return;
  if (!contexte || !contexte.moi) { section.remove(); return; }

  var question = document.getElementById('lfi-feedback-question');
  var boutons = document.getElementById('lfi-feedback-boutons');
  var msg = document.getElementById('lfi-feedback-msg');
  var btnPositif = document.getElementById('lfi-feedback-positif');
  var btnNegatif = document.getElementById('lfi-feedback-negatif');

  function afficherMerci(avis){
    boutons.hidden = true;
    question.textContent = avis === 'POSITIF' ? 'Merci pour ton retour 😊' : 'Merci pour ton retour, on regardera ça 😕';
  }

  if (AVIS_EXISTANT) {
    afficherMerci(AVIS_EXISTANT);
    return;
  }

  function envoyer(avis){
    btnPositif.disabled = true;
    btnNegatif.disabled = true;
    msg.textContent = '';
    fetch('/api/cours-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coursId: COURS_ID, avis: avis })
    })
    .then(function(res){ return res.json().then(function(data){ return { ok: res.ok, data: data }; }); })
    .then(function(result){
      if (result.ok) {
        afficherMerci(avis);
        return;
      }
      msg.textContent = (result.data && result.data.error) || "Une erreur est survenue.";
      btnPositif.disabled = false;
      btnNegatif.disabled = false;
    })
    .catch(function(){
      msg.textContent = 'Impossible de contacter le serveur.';
      btnPositif.disabled = false;
      btnNegatif.disabled = false;
    });
  }

  btnPositif.addEventListener('click', function(){ envoyer('POSITIF'); });
  btnNegatif.addEventListener('click', function(){ envoyer('NEGATIF'); });
})();
</script>
`;

  return injecterAvantFermeture(html, "</body>", bloc);
}

/**
 * Bouton "🦉 Besoin d'un coup de pouce ?" posé sur chaque exercice qui
 * contient du travail à faire (cellule de code OU champs `[data-reponse]`,
 * les deux formats déjà repérés par injecterScriptProgression ci-dessous) —
 * un bouton par `<section id="...">`, pas par champ, parce qu'un exercice
 * Techno/SNT peut contenir plusieurs champs `[data-reponse]` pour une seule
 * question pédagogique (voir contenu/cours/nadtech-techno-ch1-exercices.html,
 * EX 3) : un bouton par champ aurait dispersé la conversation sans raison.
 *
 * Contrairement au widget de dépôt, l'énoncé et le code/les réponses ne sont
 * pas lus depuis la base au moment du clic mais directement dans le DOM
 * (comme collecterTravail du widget de dépôt) : plus simple, et toujours à
 * jour même si l'autosave (debounce 2s) n'a pas encore atteint le serveur.
 *
 * Comme les widgets de dépôt et de feedback, ne s'affiche que si
 * `window.__CONTEXTE_ELEVE__` est présent (élève connecté et rattaché à une
 * classe) — l'API tuteur exige de toute façon une session élève.
 */
/**
 * Hibou-tuteur en SVG géométrique — mêmes proportions et couleurs que
 * components/hibou-tuteur/hibou-tuteur.tsx (page d'accueil, dashboards),
 * mais reconstruit en HTML brut avec des couleurs fixes en dur : ces pages
 * de contenu/cours/*.html sont servies telles quelles, hors de l'arbre
 * React, donc pas d'accès aux composants ni aux variables CSS du site.
 * Un seul exemplaire par page (dans l'en-tête du panneau) : les boutons
 * "coup de pouce" restent un simple texte, pour ne pas dupliquer ce SVG
 * assez détaillé sur chaque exercice.
 *
 * Piloté par 4 états (classe `lfi-hibou-state-*` sur le wrapper), au fil de
 * la conversation : réfléchit (l'élève tape), pense (attend la réponse de
 * l'API), lunettes (livre un indice), bravo (l'élève dit avoir compris).
 */
function svgHibou(id: string): string {
  return `<div id="${id}" class="lfi-hibou-wrap">
<svg viewBox="0 0 200 200" width="100%" height="100%">
<ellipse cx="100" cy="188" rx="46" ry="7" fill="#000" opacity="0.18"/>
<path d="M84 172 L84 182 M80 182 L88 182" stroke="#b45309" stroke-width="4" stroke-linecap="round"/>
<path d="M116 172 L116 182 M112 182 L120 182" stroke="#b45309" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="100" cy="120" rx="58" ry="62" fill="url(#lfiHibouBodyGrad)"/>
<ellipse cx="100" cy="132" rx="38" ry="42" fill="#fff8ec"/>
<g class="lfi-hibou-wing-left" style="transform-origin:64px 118px">
<ellipse cx="58" cy="128" rx="16" ry="34" fill="#6d28d9"/>
</g>
<g class="lfi-hibou-wing-right" style="transform-origin:136px 118px">
<ellipse cx="142" cy="128" rx="16" ry="34" fill="#6d28d9"/>
</g>
<g class="lfi-hibou-scratch-arm" style="transform-origin:70px 100px">
<path d="M62 132 C40 120 40 90 62 82" stroke="#6d28d9" stroke-width="14" stroke-linecap="round" fill="none"/>
</g>
<g class="lfi-hibou-chin-wing">
<ellipse cx="100" cy="158" rx="20" ry="10" fill="#6d28d9"/>
</g>
<path class="lfi-hibou-tuft" d="M78 62 L70 40 L86 56 Z" fill="#f59e0b"/>
<path class="lfi-hibou-tuft" d="M122 62 L130 40 L114 56 Z" fill="#f59e0b"/>
<circle cx="100" cy="80" r="46" fill="url(#lfiHibouHeadGrad)"/>
<circle cx="80" cy="82" r="24" fill="#fff8ec"/>
<circle cx="120" cy="82" r="24" fill="#fff8ec"/>
<circle cx="80" cy="82" r="15" fill="#fff"/>
<circle cx="120" cy="82" r="15" fill="#fff"/>
<circle class="lfi-hibou-pupil" cx="80" cy="82" r="7.5" fill="#1e293b"/>
<circle class="lfi-hibou-pupil" cx="120" cy="82" r="7.5" fill="#1e293b"/>
<circle cx="82.5" cy="79" r="2.2" fill="#fff"/>
<circle cx="122.5" cy="79" r="2.2" fill="#fff"/>
<rect class="lfi-hibou-eye-lid" x="65" y="67" width="30" height="30" fill="#0891b2" style="transform-origin:80px 82px"/>
<rect class="lfi-hibou-eye-lid lfi-hibou-eye-lid-r" x="105" y="67" width="30" height="30" fill="#0891b2" style="transform-origin:120px 82px"/>
<g class="lfi-hibou-glasses">
<circle cx="80" cy="82" r="19" fill="none" stroke="#241d0f" stroke-width="3.5"/>
<circle cx="120" cy="82" r="19" fill="none" stroke="#241d0f" stroke-width="3.5"/>
<line x1="99" y1="82" x2="101" y2="82" stroke="#241d0f" stroke-width="3.5"/>
<line x1="61" y1="80" x2="50" y2="76" stroke="#241d0f" stroke-width="3.5" stroke-linecap="round"/>
<line x1="139" y1="80" x2="150" y2="76" stroke="#241d0f" stroke-width="3.5" stroke-linecap="round"/>
</g>
<path d="M92 96 L108 96 L100 110 Z" fill="#b45309"/>
<path class="lfi-hibou-mouth-idle" d="M94 108 Q100 112 106 108" stroke="#7c3e00" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".55"/>
<path class="lfi-hibou-mouth-smart" d="M92 108 Q100 116 108 108" stroke="#7c3e00" stroke-width="2.8" fill="none" stroke-linecap="round"/>
<path class="lfi-hibou-mouth-happy" d="M88 106 Q100 122 112 106" stroke="#7c3e00" stroke-width="3" fill="none" stroke-linecap="round"/>
<g class="lfi-hibou-thought">
<circle cx="146" cy="40" r="5" fill="#fff"/>
<circle cx="158" cy="28" r="7" fill="#fff"/>
<circle cx="174" cy="16" r="9" fill="#fff"/>
<text x="174" y="21" text-anchor="middle" font-size="12" fill="#6d28d9" font-weight="700">?</text>
</g>
<text class="lfi-hibou-zzz" x="150" y="48" font-size="16" fill="#fff" font-weight="700">···</text>
<g class="lfi-hibou-sparkles">
<path d="M40 50 L43 58 L51 61 L43 64 L40 72 L37 64 L29 61 L37 58 Z" fill="#f59e0b"/>
<path d="M162 100 L164 105 L169 107 L164 109 L162 114 L160 109 L155 107 L160 105 Z" fill="#22d3ee"/>
</g>
<defs>
<linearGradient id="lfiHibouBodyGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#0891b2"/></linearGradient>
<linearGradient id="lfiHibouHeadGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#0891b2"/></linearGradient>
</defs>
</svg>
</div>`;
}

export function injecterWidgetTuteurIA(html: string, coursId: string): string {
  if (html.includes('id="lfi-tuteur-panneau"')) return html;

  const coursIdJson = JSON.stringify(coursId).replace(/</g, "\\u003c");
  const hibouPanneauHtml = svgHibou("lfi-tuteur-hibou");

  const style = `
<style id="lfi-tuteur-style">
  .lfi-tuteur-bouton {
    display: inline-flex; align-items: center; gap: 6px; margin: 14px 0; padding: 10px 18px;
    border-radius: 10px; border: 1.5px solid #8b5cf6; background: rgba(139,92,246,.22);
    color: #f2effc; font: 600 14px system-ui, sans-serif; cursor: pointer;
    box-shadow: 0 0 0 rgba(139,92,246,.5); animation: lfi-tuteur-bouton-pulse 2.4s ease-in-out infinite;
  }
  .lfi-tuteur-bouton:hover { background: rgba(139,92,246,.34); animation-play-state: paused; }
  @keyframes lfi-tuteur-bouton-pulse {
    0%, 100% { box-shadow: 0 0 0 rgba(139,92,246,.5); }
    50% { box-shadow: 0 0 0 6px rgba(139,92,246,0); }
  }
  @media (prefers-reduced-motion: reduce) { .lfi-tuteur-bouton { animation: none; } }
  #lfi-tuteur-titre { font-weight: 600; font-size: 14px; display: flex; align-items: center; gap: 8px; }
  #lfi-tuteur-compris {
    margin: 0 14px 12px; padding: 7px 12px; border-radius: 9px; align-self: flex-start;
    border: 1px solid #334155; background: transparent; color: #9aa7c2;
    font: 12px system-ui, sans-serif; cursor: pointer;
  }
  #lfi-tuteur-compris:hover { border-color: #34d399; color: #34d399; }

  .lfi-hibou-wrap { width: 34px; height: 34px; flex-shrink: 0; animation: lfi-hibou-bob 2.6s ease-in-out infinite; }
  @keyframes lfi-hibou-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
  .lfi-hibou-wing-left, .lfi-hibou-wing-right { transform-box: fill-box; transition: transform .35s ease; }
  .lfi-hibou-tuft { transition: transform .3s ease; }
  .lfi-hibou-eye-lid { transform-box: fill-box; transform-origin: center; animation: lfi-hibou-blink 4.2s ease-in-out infinite; }
  .lfi-hibou-eye-lid-r { animation-delay: .05s; }
  @keyframes lfi-hibou-blink { 0%, 92%, 100% { transform: scaleY(.01); } 94%, 98% { transform: scaleY(1); } }
  .lfi-hibou-glasses, .lfi-hibou-scratch-arm, .lfi-hibou-thought, .lfi-hibou-sparkles, .lfi-hibou-chin-wing, .lfi-hibou-zzz {
    opacity: 0; pointer-events: none; transition: opacity .3s ease;
  }
  .lfi-hibou-pupil { transform-box: fill-box; transition: transform .4s ease; }
  .lfi-hibou-mouth-idle { transition: opacity .3s ease; }
  .lfi-hibou-mouth-happy, .lfi-hibou-mouth-smart { opacity: 0; transition: opacity .3s ease; }
  @keyframes lfi-hibou-floatdots { 0%, 100% { transform: translateY(0); opacity: .5; } 50% { transform: translateY(-5px); opacity: 1; } }
  @keyframes lfi-hibou-scratch { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(6deg); } }
  @keyframes lfi-hibou-tilt-r { 0%, 100% { rotate: 0deg; } 50% { rotate: -3deg; } }
  @keyframes lfi-hibou-sway-p { 0%, 100% { rotate: 0deg; } 50% { rotate: 3deg; } }
  @keyframes lfi-hibou-twinkle { 0%, 100% { opacity: .3; transform: scale(.8); } 50% { opacity: 1; transform: scale(1.15); } }
  @keyframes lfi-hibou-hop { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-8px) scale(1.04); } }
  .lfi-hibou-state-reflechit .lfi-hibou-scratch-arm { opacity: 1; animation: lfi-hibou-scratch 1s ease-in-out infinite; }
  .lfi-hibou-state-reflechit .lfi-hibou-wing-right { opacity: 0; }
  .lfi-hibou-state-reflechit .lfi-hibou-pupil { transform: translate(3px,-4px); }
  .lfi-hibou-state-reflechit .lfi-hibou-thought { opacity: 1; animation: lfi-hibou-floatdots 1.6s ease-in-out infinite; }
  .lfi-hibou-state-reflechit { animation: lfi-hibou-bob 2.6s ease-in-out infinite, lfi-hibou-tilt-r 2s ease-in-out infinite; }
  .lfi-hibou-state-pense .lfi-hibou-chin-wing { opacity: 1; }
  .lfi-hibou-state-pense .lfi-hibou-wing-left { opacity: 0; }
  .lfi-hibou-state-pense .lfi-hibou-pupil { transform: translate(0,2px); }
  .lfi-hibou-state-pense .lfi-hibou-eye-lid { animation: none; transform: scaleY(.45); }
  .lfi-hibou-state-pense { animation: lfi-hibou-sway-p 3.2s ease-in-out infinite; }
  .lfi-hibou-state-pense .lfi-hibou-zzz { opacity: .85; animation: lfi-hibou-floatdots 2.4s ease-in-out infinite; }
  .lfi-hibou-state-lunettes .lfi-hibou-glasses { opacity: 1; }
  .lfi-hibou-state-lunettes .lfi-hibou-mouth-idle { opacity: 0; }
  .lfi-hibou-state-lunettes .lfi-hibou-mouth-smart { opacity: 1; }
  .lfi-hibou-state-lunettes .lfi-hibou-sparkles { opacity: 1; animation: lfi-hibou-twinkle 1.4s ease-in-out infinite; }
  .lfi-hibou-state-lunettes .lfi-hibou-wing-left { transform: rotate(10deg); }
  .lfi-hibou-state-lunettes .lfi-hibou-wing-right { transform: rotate(-10deg); }
  .lfi-hibou-state-bravo { animation: lfi-hibou-hop .55s ease-in-out infinite; }
  .lfi-hibou-state-bravo .lfi-hibou-mouth-idle { opacity: 0; }
  .lfi-hibou-state-bravo .lfi-hibou-mouth-happy { opacity: 1; }
  .lfi-hibou-state-bravo .lfi-hibou-wing-left { transform: rotate(-35deg); }
  .lfi-hibou-state-bravo .lfi-hibou-wing-right { transform: rotate(35deg); }
  .lfi-hibou-state-bravo .lfi-hibou-sparkles { opacity: 1; animation: lfi-hibou-twinkle .7s ease-in-out infinite; }
  .lfi-hibou-state-bravo .lfi-hibou-eye-lid { animation: none; transform: scaleY(.05); }
  @media (prefers-reduced-motion: reduce) {
    .lfi-hibou-wrap, .lfi-hibou-wrap * { animation: none !important; }
  }
  #lfi-tuteur-panneau {
    position: fixed; bottom: 16px; right: 16px; z-index: 2147483000;
    width: min(340px, calc(100vw - 96px)); max-height: min(480px, calc(100vh - 32px));
    display: none; flex-direction: column;
    background: #0f172a; color: #e9eefb; border: 1px solid #334155; border-radius: 14px;
    box-shadow: 0 4px 20px rgba(0,0,0,.45); font: 14px system-ui, sans-serif; overflow: hidden;
  }
  #lfi-tuteur-panneau.lfi-ouvert { display: flex; }
  #lfi-tuteur-entete {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 12px 14px; background: #121a31; border-bottom: 1px solid #334155;
  }
  #lfi-tuteur-fermer { background: none; border: none; color: #9aa7c2; font-size: 16px; cursor: pointer; line-height: 1; padding: 4px; }
  #lfi-tuteur-restantes { padding: 6px 14px; font-size: 12px; color: #9aa7c2; border-bottom: 1px solid #334155; }
  #lfi-tuteur-messages { flex: 1; overflow-y: auto; padding: 10px 14px; display: flex; flex-direction: column; gap: 10px; min-height: 80px; }
  .lfi-tuteur-msg { max-width: 88%; padding: 8px 11px; border-radius: 10px; font-size: 13px; line-height: 1.4; white-space: pre-wrap; }
  .lfi-tuteur-msg.eleve { align-self: flex-end; background: rgba(139,92,246,.25); }
  .lfi-tuteur-msg.tuteur { align-self: flex-start; background: #1e293b; }
  .lfi-tuteur-msg.erreur { align-self: center; text-align: center; background: rgba(251,113,133,.15); color: #fb7185; }
  #lfi-tuteur-form { display: flex; gap: 8px; padding: 10px 14px; border-top: 1px solid #334155; }
  #lfi-tuteur-input { flex: 1; min-width: 0; padding: 8px 10px; border-radius: 8px; border: 1px solid #334155; background: #1e293b; color: #e9eefb; font: inherit; }
  #lfi-tuteur-envoyer { padding: 8px 12px; border-radius: 8px; border: 1px solid #8b5cf6; background: rgba(139,92,246,.15); color: #e9eefb; font: inherit; cursor: pointer; }
  #lfi-tuteur-envoyer:disabled { opacity: .5; cursor: default; }
</style>
`;

  const bloc = `
<div id="lfi-tuteur-panneau">
  <div id="lfi-tuteur-entete">
    <span id="lfi-tuteur-titre">${hibouPanneauHtml} Tuteur — <span id="lfi-tuteur-ex"></span></span>
    <button id="lfi-tuteur-fermer" type="button" aria-label="Fermer le tuteur">✕</button>
  </div>
  <div id="lfi-tuteur-restantes"></div>
  <div id="lfi-tuteur-messages"></div>
  <form id="lfi-tuteur-form">
    <input id="lfi-tuteur-input" type="text" placeholder="Pose ta question..." autocomplete="off">
    <button id="lfi-tuteur-envoyer" type="submit">Envoyer</button>
  </form>
  <button id="lfi-tuteur-compris" type="button">✅ J'ai compris, merci !</button>
</div>
<script>
(function(){
  var COURS_ID = ${coursIdJson};
  var contexte = window.__CONTEXTE_ELEVE__ || null;
  if (!contexte || !contexte.moi) return;

  var panneau = document.getElementById('lfi-tuteur-panneau');
  var titreEx = document.getElementById('lfi-tuteur-ex');
  var restantesEl = document.getElementById('lfi-tuteur-restantes');
  var messagesEl = document.getElementById('lfi-tuteur-messages');
  var form = document.getElementById('lfi-tuteur-form');
  var input = document.getElementById('lfi-tuteur-input');
  var envoyerBtn = document.getElementById('lfi-tuteur-envoyer');
  var fermerBtn = document.getElementById('lfi-tuteur-fermer');
  if (!panneau || !form || !input) return;

  var comprisBtn = document.getElementById('lfi-tuteur-compris');
  var exerciceActif = null;
  var restantes = null;
  var hibou = document.getElementById('lfi-tuteur-hibou');
  var ETATS_HIBOU = ['reflechit', 'pense', 'lunettes', 'bravo'];
  var timerHibouIdle = null;
  var timerReflechit = null;

  function definirEtatHibou(etat){
    if (!hibou) return;
    if (timerHibouIdle) { clearTimeout(timerHibouIdle); timerHibouIdle = null; }
    ETATS_HIBOU.forEach(function(e){ hibou.classList.remove('lfi-hibou-state-' + e); });
    if (etat) hibou.classList.add('lfi-hibou-state-' + etat);
  }

  function definirEtatHibouTemporaire(etat, dureeMs){
    definirEtatHibou(etat);
    timerHibouIdle = setTimeout(function(){ definirEtatHibou(null); }, dureeMs);
  }

  function majRestantesAffichage(){
    if (restantes === null) { restantesEl.textContent = ''; return; }
    if (restantes <= 0) { restantesEl.textContent = 'Limite du jour atteinte — reviens demain 🙂'; return; }
    restantesEl.textContent = restantes + ' question' + (restantes > 1 ? 's' : '') + ' restante' + (restantes > 1 ? 's' : '') + ' aujourd\\'hui';
  }

  fetch('/api/tuteur-ia')
    .then(function(res){ return res.ok ? res.json() : null; })
    .then(function(data){
      if (data && typeof data.restantes === 'number') { restantes = data.restantes; majRestantesAffichage(); }
    })
    .catch(function(){});

  function ajouterMessage(texte, classe){
    var bulle = document.createElement('div');
    bulle.className = 'lfi-tuteur-msg ' + classe;
    bulle.textContent = texte;
    messagesEl.appendChild(bulle);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function collecterEnonce(section){
    var h2 = section.querySelector('h2');
    var enonceEl = section.querySelector('.enonce');
    return ((h2 ? h2.textContent : '') + '\\n' + (enonceEl ? enonceEl.textContent : '')).trim();
  }

  function collecterCode(section){
    var morceaux = [];
    section.querySelectorAll('.cell[data-cell] > textarea.code').forEach(function(t){
      if (t.closest('.correction')) return;
      morceaux.push(t.value);
    });
    section.querySelectorAll('[data-reponse]').forEach(function(champ){
      if (champ.closest('.correction')) return;
      morceaux.push((champ.getAttribute('data-question') || 'Réponse') + ' : ' + champ.value);
    });
    return morceaux.join('\\n\\n');
  }

  function ouvrir(section, id){
    exerciceActif = { id: id, section: section };
    titreEx.textContent = id;
    messagesEl.innerHTML = '';
    panneau.classList.add('lfi-ouvert');
    input.value = '';
    input.focus();
    definirEtatHibou(null);
  }

  fermerBtn.addEventListener('click', function(){ panneau.classList.remove('lfi-ouvert'); });

  input.addEventListener('input', function(){
    definirEtatHibou('reflechit');
    if (timerReflechit) clearTimeout(timerReflechit);
    timerReflechit = setTimeout(function(){ definirEtatHibou(null); }, 1400);
  });

  if (comprisBtn) {
    comprisBtn.addEventListener('click', function(){
      ajouterMessage('Bravo ! 🎉 Reviens quand tu veux si tu as une autre question.', 'tuteur');
      definirEtatHibouTemporaire('bravo', 1800);
    });
  }

  document.querySelectorAll('section[id]').forEach(function(section){
    var aCode = false, aReponse = false;
    section.querySelectorAll('.cell[data-cell] > textarea.code').forEach(function(t){ if (!t.closest('.correction')) aCode = true; });
    section.querySelectorAll('[data-reponse]').forEach(function(c){ if (!c.closest('.correction')) aReponse = true; });
    if (!aCode && !aReponse) return;

    var h2 = section.querySelector('h2');
    if (!h2) return;

    var bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'lfi-tuteur-bouton';
    bouton.textContent = "🦉 Besoin d'un coup de pouce ?";
    bouton.addEventListener('click', function(){ ouvrir(section, section.id); });
    h2.insertAdjacentElement('afterend', bouton);
  });

  form.addEventListener('submit', function(e){
    e.preventDefault();
    if (!exerciceActif) return;
    var question = input.value.trim();
    if (!question) return;
    if (restantes !== null && restantes <= 0) {
      ajouterMessage("Tu as atteint ta limite de questions pour aujourd'hui, reviens demain 🙂", 'erreur');
      return;
    }

    ajouterMessage(question, 'eleve');
    input.value = '';
    envoyerBtn.disabled = true;
    if (timerReflechit) clearTimeout(timerReflechit);
    definirEtatHibou('pense');

    fetch('/api/tuteur-ia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coursId: COURS_ID,
        exerciceId: exerciceActif.id,
        enonce: collecterEnonce(exerciceActif.section),
        code: collecterCode(exerciceActif.section),
        question: question
      })
    })
    .then(function(res){ return res.json().then(function(data){ return { ok: res.ok, data: data }; }); })
    .then(function(result){
      if (result.data && typeof result.data.restantes === 'number') { restantes = result.data.restantes; majRestantesAffichage(); }
      if (result.ok) {
        ajouterMessage(result.data.reponse, 'tuteur');
        definirEtatHibouTemporaire('lunettes', 4000);
      } else {
        ajouterMessage((result.data && result.data.error) || 'Une erreur est survenue.', 'erreur');
        definirEtatHibou(null);
      }
      envoyerBtn.disabled = false;
    })
    .catch(function(){
      ajouterMessage('Impossible de contacter le serveur.', 'erreur');
      definirEtatHibou(null);
      envoyerBtn.disabled = false;
    });
  });
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", bloc);
  return resultat;
}

/**
 * Sauvegarde/restauration automatique du code tapé dans les cellules
 * d'exercice (voir ProgressionExercice) : injecté juste avant `</body>`,
 * comme le widget de dépôt, pour s'appliquer à tous les fichiers
 * d'exercices sans modification manuelle.
 *
 * Cible chaque `.cell[data-cell] textarea.code` dont le plus proche ancêtre
 * identifié (`[id]`) n'est PAS un bloc `.correction` — l'id de cet ancêtre
 * sert d'`exerciceId` stable (ex: "ex1", "s1e1", convention déjà en place
 * dans contenu/cours/*.html). Les cellules de démonstration à l'intérieur
 * d'une correction ne sont jamais capturées : ce n'est pas le travail de
 * l'élève.
 */
export type ContexteFinalisationCours = {
  corrigeAutorise: boolean;
  // Désactive le blocage du copier-coller (voir injecterBlocageCollage) : le
  // prof lui-même (vue élève, projection en classe, téléchargement) n'y est
  // pas soumis.
  estProf: boolean;
  // Copier-coller autorisé pour ce cours (toggle prof, ou corrigé visible).
  collageLibre: boolean;
  contexteEleve: ContexteEleveDepot | null;
  depot: { delaiDepasse: boolean; coursId: string } | null;
  progression: { coursId: string; sauvegardes: Record<string, string> } | null;
  feedback: { coursId: string; avisExistant: "POSITIF" | "NEGATIF" | null };
};

/**
 * Applique la même chaîne de traitement que app/cours/[fichier]/route.ts
 * (corrections, contexte élève, widget de dépôt, restauration de la
 * progression, feedback rapide, blocage du copier-coller) — factorisé pour
 * être réutilisable par la route de téléchargement hors-ligne d'un cours
 * interactif.
 */
export function finaliserHtmlCours(html: string, ctx: ContexteFinalisationCours): string {
  let resultat = ctx.corrigeAutorise ? activerCorrections(html) : retirerCorrections(html);

  if (ctx.contexteEleve) {
    resultat = injecterContexteEleve(resultat, ctx.contexteEleve);
  }

  if (ctx.depot) {
    resultat = ctx.depot.delaiDepasse
      ? injecterMessageDelaiDepasse(resultat)
      : injecterWidgetDepot(resultat, ctx.depot.coursId);
  }

  if (ctx.progression) {
    resultat = injecterScriptProgression(resultat, ctx.progression.coursId, ctx.progression.sauvegardes);
  }

  resultat = injecterMentionDroits(resultat);
  resultat = injecterWidgetFeedback(resultat, ctx.feedback.coursId, ctx.feedback.avisExistant);
  resultat = injecterWidgetTuteurIA(resultat, ctx.feedback.coursId);

  if (!ctx.estProf && !ctx.collageLibre) {
    resultat = injecterBlocageCollage(resultat);
  }

  resultat = injecterWidgetAccessibilite(resultat);
  return injecterBasculeThemeCours(resultat);
}

/**
 * Préfixe des `exerciceId` générés pour les champs `[data-reponse]` sans
 * cellule de code (voir injecterScriptProgression ci-dessous) — l'id est la
 * position du champ sur la page, pas son libellé `data-question` (qui peut
 * se répéter). `deposerCompteRendu` (lib/comptes-rendus.ts) s'en sert pour
 * exclure ces entrées de l'instantané de progression au moment du dépôt :
 * `collecterTravail` (widget de dépôt ci-dessous) capture déjà ces mêmes
 * champs avec leur vrai libellé, doublonner reviendrait à montrer deux fois
 * la même réponse au professeur, une fois sous un id illisible.
 */
export const PREFIXE_ID_REPONSE_LIBRE = "reponse-";

export function injecterScriptProgression(
  html: string,
  coursId: string,
  sauvegardes: Record<string, string>,
): string {
  const coursIdJson = JSON.stringify(coursId).replace(/</g, "\\u003c");
  const sauvegardesJson = JSON.stringify(sauvegardes).replace(/</g, "\\u003c");

  const script = `
<script>
(function(){
  var COURS_ID = ${coursIdJson};
  var SAUVEGARDES = ${sauvegardesJson};
  var DELAI_DEBOUNCE = 20000;

  // Sauvegardes en attente de debounce (une fonction "declencher" par champ
  // actif) : sert à toutes les envoyer immédiatement si l'élève change
  // d'onglet ou quitte la page avant la fin du délai normal, pour ne jamais
  // perdre de frappe (voir écouteurs visibilitychange/pagehide plus bas).
  var enAttente = [];

  function envoyerSauvegarde(exerciceId, valeur, indicateur){
    fetch('/api/progression', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ coursId: COURS_ID, exerciceId: exerciceId, code: valeur })
    })
    .then(function(res){
      if (!res.ok) return;
      indicateur.style.opacity = '1';
      setTimeout(function(){ indicateur.style.opacity = '0'; }, 3000);
    })
    .catch(function(){});
  }

  /* Câble la restauration + la sauvegarde automatique (debounce) d'un champ
     de saisie vers un indicateur "Sauvegardé ✓" placé juste après lui.
     Partagé par les deux formats de page : les cellules de code (NSI,
     Python) et les champs de réponse libre (Technologie, SNT — voir
     data-reponse plus bas), qui n'ont ni l'un ni l'autre de mécanisme
     de sauvegarde avant cette fonction. */
  function cablerAutosave(champ, exerciceId, indicateur){
    if (Object.prototype.hasOwnProperty.call(SAUVEGARDES, exerciceId)) {
      champ.value = SAUVEGARDES[exerciceId];
    }

    var minuteurId = null;

    function declencher(){
      if (minuteurId !== null) { clearTimeout(minuteurId); minuteurId = null; }
      var index = enAttente.indexOf(declencher);
      if (index !== -1) enAttente.splice(index, 1);
      envoyerSauvegarde(exerciceId, champ.value, indicateur);
    }

    champ.addEventListener('input', function(){
      if (minuteurId === null) enAttente.push(declencher);
      else clearTimeout(minuteurId);
      indicateur.style.opacity = '0';
      minuteurId = setTimeout(declencher, DELAI_DEBOUNCE);
    });
  }

  function toutFlush(){
    if (!enAttente.length) return;
    var aExecuter = enAttente.slice();
    aExecuter.forEach(function(declencher){ declencher(); });
  }
  document.addEventListener('visibilitychange', function(){
    if (document.hidden) toutFlush();
  });
  window.addEventListener('pagehide', toutFlush);

  document.querySelectorAll('.cell[data-cell] > textarea.code').forEach(function(textarea){
    var cell = textarea.closest('[data-cell]');
    if (cell.closest('.correction')) return; // démo du prof, pas le travail de l'élève

    var conteneur = cell.closest('[id]');
    if (!conteneur) return;
    var exerciceId = conteneur.id;

    var indicateur = document.createElement('span');
    indicateur.className = 'lfi-progression-indicateur';
    indicateur.style.cssText = 'margin-left:10px;font-size:12px;color:#34d399;opacity:0;transition:opacity .3s';
    indicateur.textContent = 'Sauvegardé ✓';
    var head = cell.querySelector('.cell-head');
    if (head) head.appendChild(indicateur); else cell.insertBefore(indicateur, cell.firstChild);

    cablerAutosave(textarea, exerciceId, indicateur);
  });

  /* Champs de réponse libre (pas de cellule de code) : Technologie, SNT...
     Un même libellé data-question pouvant se répéter sur une page (ex :
     plusieurs cases d'un même schéma), l'identifiant de sauvegarde est la
     position du champ sur la page, stable tant que le fichier n'est pas
     modifié — pas le libellé lui-même. */
  document.querySelectorAll('[data-reponse]').forEach(function(champ, index){
    if (champ.closest('.correction')) return; // démo du prof, pas le travail de l'élève
    var exerciceId = ${JSON.stringify(PREFIXE_ID_REPONSE_LIBRE)} + index;

    var indicateur = document.createElement('span');
    indicateur.className = 'lfi-progression-indicateur';
    indicateur.style.cssText = 'display:inline-block;margin-top:4px;font-size:12px;color:#34d399;opacity:0;transition:opacity .3s';
    indicateur.textContent = 'Sauvegardé ✓';
    champ.insertAdjacentElement('afterend', indicateur);

    cablerAutosave(champ, exerciceId, indicateur);
  });
})();
</script>
`;

  return injecterAvantFermeture(html, "</body>", script);
}

/**
 * Transforme une page de cours en version imprimable (bouton « PDF », voir
 * injecterBoutonPdf et app/api/cours/[id]/telecharger-html?apercu=1). La
 * page ne sert plus qu'à ça : elle s'affiche à l'écran comme elle sortira
 * sur le papier (largeur d'une feuille A4, fond blanc), puis lance
 * l'impression d'elle-même — l'élève choisit « Enregistrer en PDF ».
 *
 * Couleurs : les pages de cours ont un thème sombre, or les navigateurs
 * n'impriment pas les fonds — sans forcer fond blanc et texte noir, le
 * texte clair serait illisible. Boutons, cadenas de correction et widgets
 * de la plateforme sont masqués.
 *
 * Contenu défilant : à l'écran, une zone de code, un tableau large ou un
 * bloc à hauteur limitée se parcourent en défilant ; sur le papier, ce qui
 * dépasse serait simplement coupé. Le script ci-dessous :
 *  - remplace chaque zone de saisie par son texte complet (une zone vide
 *    reste un cadre où écrire à la main) ;
 *  - déplie tout bloc défilant, et renvoie à la ligne le code trop long ;
 *  - réduit à la largeur de la feuille ce qui reste trop large (tableaux,
 *    schémas) ;
 *  - ouvre les indices repliés (<details>, indices pas à pas) et charge les
 *    images différées (loading="lazy"), absentes sinon de la feuille.
 *
 * `avecCorrection` : les corrections, repliées à l'écran derrière un bouton
 * « Voir la correction », sont toutes dépliées, et la bonne réponse des quiz
 * est cochée. Sinon les blocs de correction, déjà vidés par
 * retirerCorrections, sont masqués : il ne reste que la page.
 */
export function injecterStylesImpression(html: string, avecCorrection: boolean): string {
  const corrections = avecCorrection
    ? `
  .correction, .correction-body, .correction-inline, .iexp { display: block !important; }
  .opt.lfi-bonne-reponse { border: 2px solid #000 !important; font-weight: 700 !important; }
  .opt.lfi-bonne-reponse::after { content: "  ✓"; }`
    : `
  .correction, .correction-inline, .quiz-verrouille { display: none !important; }`;

  const style = `
<style id="lfi-impression-style">
  @page { margin: 12mm; }
  @media screen {
    html { width: 186mm; max-width: 100%; margin: 0 auto !important; padding-top: 52px; }
  }
  * {
    background: #fff !important; color: #000 !important; box-shadow: none !important; text-shadow: none !important;
    animation: none !important; transition: none !important; border-color: #bbb !important;
  }
  a { color: #000 !important; text-decoration: underline; }
  pre, code, .cell, .cell-head, .lfi-impression-texte { background: #f4f4f5 !important; }
  button, .run-btn, [class*="btn"]:not(.correction) { display: none !important; }
  [id^="lfi-"]:not(#lfi-droits):not([id^="lfi-impression"]), #depotCompteRendu, #profBanner, .lock-note,
  .lfi-progression-indicateur, .lfi-theme-switch, .toc { display: none !important; }
  .wrap { display: block !important; }
  /* Contenus révélés au clic à l'écran : indices pas à pas, cartes à retourner. */
  .hint-step, .liste { display: block !important; }
  .hint-open { display: none !important; }
  textarea { display: none !important; }
  .lfi-impression-texte {
    display: block; margin: 0; padding: 10px 12px; border: 1px solid #ccc; border-radius: 8px;
    font: 13px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  .lfi-impression-texte.lfi-impression-vide { background: #fff !important; }
  pre, .lfi-impression-texte {
    white-space: pre-wrap !important; overflow-wrap: anywhere; overflow: visible !important; max-height: none !important;
  }
  .lfi-deplie { overflow: visible !important; max-height: none !important; }
  img, svg, canvas, video, iframe { max-width: 100% !important; }
  h1, h2, h3, h4 { break-after: avoid; }
  tr, img, svg, .lfi-reduit { break-inside: avoid; }${corrections}
  #lfi-impression-barre {
    position: fixed; top: 0; left: 0; right: 0; z-index: 2147483000; box-sizing: border-box;
    display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;
    padding: 8px 16px; border-bottom: 1px solid #ccc; font: 14px system-ui, sans-serif;
  }
  #lfi-impression-barre a {
    padding: 6px 14px; border: 2px solid #000; border-radius: 9999px; font-weight: 700; text-decoration: none; cursor: pointer;
  }
  @media print { #lfi-impression-barre { display: none !important; } }
</style>
`;

  const script = `
<div id="lfi-impression-barre">
  <span>Aperçu avant impression — choisis « Enregistrer en PDF » comme destination.</span>
  <a id="lfi-impression-lancer" role="button" tabindex="0">Imprimer / PDF</a>
</div>
<script>
(function(){
  var pret = false;

  function horsWidget(el){ return !el.closest('[id^="lfi-"]'); }

  function preparer(){
    if (pret) return;
    pret = true;
${
  avecCorrection
    ? `
    document.querySelectorAll('[data-quiz][data-answer]').forEach(function(quiz){
      var bonne = quiz.querySelector('.opt[data-i="' + quiz.getAttribute('data-answer') + '"]');
      if (bonne) bonne.classList.add('lfi-bonne-reponse');
    });
`
    : ""
}
    document.querySelectorAll('details').forEach(function(d){ d.open = true; });
    document.querySelectorAll('img[loading="lazy"]').forEach(function(img){ img.loading = 'eager'; });

    // Zones de saisie : une zone de texte n'imprime que ses lignes visibles.
    document.querySelectorAll('textarea').forEach(function(zone){
      if (!horsWidget(zone)) return;
      var texte = document.createElement('pre');
      texte.className = 'lfi-impression-texte';
      texte.textContent = zone.value;
      if (!zone.value.trim()) {
        texte.classList.add('lfi-impression-vide');
        texte.style.minHeight = (Math.max(2, zone.rows || 2) * 1.7) + 'em';
      }
      zone.parentNode.insertBefore(texte, zone.nextSibling);
    });

    // Blocs défilants : dépliés, puis réduits s'ils restent trop larges.
    var elements = Array.prototype.slice.call(document.body.querySelectorAll('*')).filter(horsWidget);
    var deplies = elements.filter(function(el){
      var style = getComputedStyle(el);
      return /auto|scroll/.test(style.overflowX + ' ' + style.overflowY);
    });
    deplies.forEach(function(el){ el.classList.add('lfi-deplie'); });
    deplies.forEach(function(el){
      if (el.clientWidth > 50 && el.scrollWidth > el.clientWidth + 2) reduire(el, el.clientWidth / el.scrollWidth);
    });

    // Ce qui dépasse encore de la feuille, en partant du haut de la page.
    var limite = document.documentElement.getBoundingClientRect().right + 2;
    elements.forEach(function(el){
      var cadre = el.getBoundingClientRect();
      if (!cadre.width || cadre.right <= limite) return;
      var parent = el.parentElement;
      if (parent && parent !== document.body && parent.getBoundingClientRect().right > limite) return;
      if (/fixed|absolute/.test(getComputedStyle(el).position)) return;
      var disponible = limite - 2 - cadre.left;
      if (disponible > 50) reduire(el, disponible / cadre.width);
    });
  }

  function reduire(el, facteur){
    el.style.zoom = Math.max(0.35, facteur).toFixed(3);
    el.classList.add('lfi-reduit');
  }

  window.addEventListener('beforeprint', preparer);
  document.getElementById('lfi-impression-lancer').addEventListener('click', function(){ window.print(); });
  window.addEventListener('load', function(){
    var polices = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    polices.then(function(){
      setTimeout(function(){
        preparer();
        // Laisse aux images différées le temps d'arriver (4 s au plus).
        var debut = Date.now();
        (function attendre(){
          var manquantes = Array.prototype.some.call(document.images, function(img){ return !img.complete; });
          if (manquantes && Date.now() - debut < 4000) return setTimeout(attendre, 150);
          window.focus();
          window.print();
        })();
      }, 400);
    });
  });
})();
</script>
`;

  let resultat = injecterAvantFermeture(html, "</head>", style);
  resultat = injecterAvantFermeture(resultat, "</body>", script);
  return resultat;
}

/**
 * PC partagé : la session d'un élève est coupée après 20 min sans activité
 * (voir lib/appareil.ts). Or une page de cours est une page à part (ou un
 * iframe) : la surveillance de l'application ne voit ni les frappes ni les
 * clics qui s'y font, et un élève en plein exercice se retrouvait déconnecté.
 * Ce script signale l'activité (au plus une fois par minute) :
 *  - page de cours seule : rafraîchit la session côté serveur, comme le fait
 *    `update({ activite: true })` de next-auth (POST /api/auth/session) ;
 *  - cours dans un iframe : prévient la page parente, qui s'en charge (voir
 *    components/surveillance-session-partagee.tsx).
 * À n'injecter que pour une session PARTAGE.
 */
/**
 * Battement de présence sur une page de cours ouverte seule (hors de l'espace
 * élève, qui a déjà le sien : components/eleve/presence-heartbeat.tsx). Sert
 * au temps d'écran des statistiques d'investissement ; en pause quand
 * l'onglet est masqué. Dans un iframe, la page parente s'en charge déjà.
 */
export function injecterBattementPresence(html: string): string {
  const script = `
<script>
(function(){
  if (window.parent && window.parent !== window) return;
  function envoyer(){
    if (document.hidden) return;
    fetch("/api/presence/heartbeat", { method: "POST", cache: "no-store", credentials: "same-origin" }).catch(function(){});
  }
  envoyer();
  setInterval(envoyer, 30000);
  document.addEventListener("visibilitychange", function(){ if (!document.hidden) envoyer(); });
})();
</script>
`;
  return injecterAvantFermeture(html, "</body>", script);
}

export function injecterSignalActiviteSession(html: string): string {
  const script = `
<script>
(function(){
  var INTERVALLE = 60000, dernier = 0;
  function envoyer(){
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ lfiActivite: true }, location.origin);
      return;
    }
    fetch("/api/auth/csrf", { credentials: "same-origin" })
      .then(function(r){ return r.json(); })
      .then(function(j){
        return fetch("/api/auth/session", {
          method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ csrfToken: j.csrfToken, data: { activite: true } })
        });
      })
      .catch(function(){});
  }
  function surActivite(){
    var maintenant = Date.now();
    try { localStorage.setItem(${JSON.stringify(CLE_ACTIVITE_PARTAGE)}, String(maintenant)); } catch (e) {}
    if (maintenant - dernier < INTERVALLE) return;
    dernier = maintenant;
    envoyer();
  }
  ["pointerdown","pointermove","keydown","scroll","touchstart","input"].forEach(function(e){
    window.addEventListener(e, surActivite, { passive: true, capture: true });
  });
  surActivite();
})();
</script>
`;
  return injecterAvantFermeture(html, "</body>", script);
}
