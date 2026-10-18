// Préparation d'une page de la bibliothèque avant envoi au navigateur, sans
// base ni disque : mêmes injections et même ordre que la route Nadtech
// (app/cours/[fichier]/route.ts), moins ce qui passe par la session de
// l'élève (contexte, dépôt, progression, avis, tuteur, présence : phases 3 et 5).
// Testée dans tests/cours-html-bibliotheque.test.ts.
import type { PrefsConfortLecture } from "@/lib/confort-lecture";
import { CSP_PAGE, CSP_PAGE_ENSEIGNANT, type LanguePage } from "./catalogue-regles";
import { habiller } from "./habillage";
import type { EleveSurLaPage } from "./bibliotheque";
import { injecterDifficultes, scriptRelais } from "./pont";
import {
  activerCorrections,
  avecHabillage,
  injecterBasculeThemeCours,
  injecterBlocageCollage,
  injecterBoutonPdf,
  injecterCalculatrice,
  injecterConfortLecture,
  injecterConsignesDecoupees,
  injecterContexteEleve,
  injecterDictee,
  injecterMessageDelaiDepasse,
  injecterScriptProgression,
  injecterWidgetDepot,
  injecterWidgetFeedback,
  injecterWidgetTuteurIA,
  injecterMentionDroits,
  injecterStylesImpression,
  injecterWidgetAccessibilite,
  injecterWidgetLectureVoixHaute,
  retirerCorrections,
} from "./cours-interactif";

export type OptionsPage = {
  langue: LanguePage;
  /** Enseignant, direction ou administrateur : corrections et copier-coller libres. */
  estProf: boolean;
  corrigeAutorise: boolean;
  collageLibre: boolean;
  calculatrice: boolean;
  /** Réglages de confort du profil de l'élève (null : pas un élève). */
  confort: PrefsConfortLecture | null;
  consignesDecoupees: boolean;
  /** Adresse de la version imprimable (bouton PDF) ; null : pas de bouton. */
  hrefImpression: string | null;
  /** Version imprimable : la page seule, prête pour l'impression. */
  impression: boolean;
  /** Page d'un enseignant (niveau B) : sans la mention des droits de la bibliothèque. */
  pageEnseignant?: boolean;
  /** Tuteur IA proposé (un fournisseur d'IA est configuré sur le serveur). */
  tuteur?: boolean;
  /** Élève dont la copie est ouverte : sauvegarde, dépôt, avis et difficultés, relayés au lecteur (pont.ts). */
  eleve?: EleveSurLaPage;
};

/**
 * La page tourne sans origine propre (cadre isolé, en-tête CSP « sandbox ») :
 * localStorage, sessionStorage et document.cookie y lèvent une erreur. Ce
 * script, placé avant tout autre, les remplace par une mémoire de page pour
 * que les scripts du cours et des outils continuent de marcher.
 */
export const SCRIPT_STOCKAGE_ISOLE = `<script>(function(){
  function memoire(){
    var m = {};
    return {
      getItem: function(k){ k = String(k); return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
      setItem: function(k, v){ m[String(k)] = String(v); },
      removeItem: function(k){ delete m[String(k)]; },
      clear: function(){ m = {}; },
      key: function(i){ return Object.keys(m)[i] || null; },
      get length(){ return Object.keys(m).length; }
    };
  }
  ['localStorage', 'sessionStorage'].forEach(function(nom){
    try { window[nom].getItem('cartabo'); }
    catch (e) { try { Object.defineProperty(window, nom, { value: memoire(), configurable: true }); } catch (_) {} }
  });
  try { void document.cookie; }
  catch (e) { try { Object.defineProperty(document, 'cookie', { get: function(){ return ''; }, set: function(){}, configurable: true }); } catch (_) {} }
})();</script>
`;

/** Insère `contenu` juste après la balise d'ouverture <head> (ou en tête du document). */
export function injecterApresOuvertureHead(html: string, contenu: string): string {
  const m = /<head(\s[^>]*)?>/i.exec(html);
  if (!m) return contenu + html;
  const fin = m.index + m[0].length;
  return html.slice(0, fin) + contenu + html.slice(fin);
}

export function preparerPage(html: string, o: OptionsPage): string {
  const page = avecHabillage(
    (contenu) => habiller(contenu, o.langue),
    () => {
      let r = o.corrigeAutorise ? activerCorrections(html) : retirerCorrections(html);
      if (o.impression) return o.pageEnseignant ? injecterStylesImpression(r, o.corrigeAutorise) : injecterMentionDroits(injecterStylesImpression(r, o.corrigeAutorise));
      const e = o.eleve;
      if (e) {
        // Même ordre que Nadtech : contexte, dépôt (ou délai dépassé), progression, avis.
        r = injecterContexteEleve(r, { moi: e.moi, camarades: e.camarades });
        if (e.depot === "ouvert") r = injecterWidgetDepot(r, e.devoirId);
        else if (e.depot === "delai") r = injecterMessageDelaiDepasse(r);
        r = injecterScriptProgression(r, e.devoirId, e.sauvegardes);
        if (e.modifiable || e.avis) r = injecterWidgetFeedback(r, e.devoirId, e.avis);
        if (o.tuteur) r = injecterWidgetTuteurIA(r, e.devoirId);
      }
      if (!o.estProf && !o.collageLibre) r = injecterBlocageCollage(r);
      if (!o.pageEnseignant) r = injecterMentionDroits(r);
      r = injecterWidgetAccessibilite(r);
      r = injecterBasculeThemeCours(r);
      if (o.hrefImpression) r = injecterBoutonPdf(r, o.hrefImpression);
      r = injecterWidgetLectureVoixHaute(r);
      if (o.calculatrice) r = injecterCalculatrice(r);
      r = injecterDictee(r);
      if (o.confort) r = injecterConfortLecture(r, o.confort);
      if (o.consignesDecoupees) r = injecterConsignesDecoupees(r);
      if (e?.modifiable) r = injecterDifficultes(r, e.difficultes, o.langue);
      return r;
    },
  );
  return injecterApresOuvertureHead(page, SCRIPT_STOCKAGE_ISOLE + (o.eleve && !o.impression ? scriptRelais(o.langue) : ""));
}

/**
 * En-têtes de la réponse : la page est un document isolé (CSP « sandbox » :
 * origine opaque, même ouverte seule dans un onglet), jamais mise en cache
 * partagé, et seulement dans un cadre de Cartabo.
 */
export const ENTETES_PAGE: Record<string, string> = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": CSP_PAGE,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

/** En-têtes d'une page HTML d'enseignant : les mêmes, sans aucune connexion réseau depuis la page. */
export const ENTETES_PAGE_ENSEIGNANT: Record<string, string> = { ...ENTETES_PAGE, "Content-Security-Policy": CSP_PAGE_ENSEIGNANT };
