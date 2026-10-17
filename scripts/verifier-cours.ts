/**
 * Vérifie qu'un cours HTML de contenu/cours/ profitera de tous les outils
 * d'aide de la plateforme (voir docs/moteur-cours/creer-un-cours.md) :
 *
 *   npm run cours:verifier                       # tous les cours
 *   npm run cours:verifier nadtech-mon-cours.html
 *
 * Sort avec le code 1 s'il y a au moins une erreur (les avertissements ne
 * bloquent pas).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import {
  estNomPageValide,
  injecterCalculatrice,
  injecterDictee,
  injecterWidgetAccessibilite,
  injecterWidgetLectureVoixHaute,
} from "../lib/cours-html/cours-interactif";

const DOSSIER = path.join(process.cwd(), "contenu", "cours");
const demandes = process.argv.slice(2);
const fichiers = demandes.length ? demandes : readdirSync(DOSSIER).filter((f) => f.endsWith(".html"));

if (!fichiers.length) {
  console.log("Aucun cours dans contenu/cours/.");
  process.exit(0);
}

let erreursTotal = 0;

for (const fichier of fichiers) {
  const erreurs: string[] = [];
  const avertissements: string[] = [];
  const html = readFileSync(path.join(DOSSIER, fichier), "utf-8");

  if (!estNomPageValide(fichier)) {
    erreurs.push("nom de fichier invalide : minuscules, chiffres et tirets, extension .html");
  }
  if (!/<\/head>/i.test(html)) erreurs.push("pas de </head> : le style des outils ne peut pas être injecté");
  if (!/<\/body>/i.test(html)) erreurs.push("pas de </body> : les outils ne peuvent pas être injectés");

  // Les outils eux-mêmes s'injectent-ils en JS valide sur cette page ?
  for (const [nom, injecter] of [
    ["accessibilité", injecterWidgetAccessibilite],
    ["voix haute", injecterWidgetLectureVoixHaute],
    ["calculatrice", injecterCalculatrice],
    ["dictée", injecterDictee],
  ] as const) {
    const sortie = injecter(html);
    const ajoute = sortie.slice(sortie.lastIndexOf("<script>"));
    const script = /<script>([\s\S]*?)<\/script>\s*$/.exec(ajoute.trimEnd() + "\n")?.[1];
    try {
      if (script) new Function(script); // analyse seulement, n'exécute rien
    } catch (e) {
      erreurs.push(`le script « ${nom} » ne se charge pas sur cette page (${(e as Error).message})`);
    }
  }

  // Mode concentration : une section à la fois.
  const $ = cheerio.load(html);
  const sections = $("section").filter((_, el) => !($(el).attr("id") ?? "").startsWith("lfi-"));
  if (sections.length < 2) {
    avertissements.push("moins de 2 <section> : le mode concentration ne fera rien (il faut découper le cours en <section>)");
  } else {
    const parents = new Set(sections.toArray().map((el) => el.parent));
    if (parents.size > 1) {
      avertissements.push("les <section> ne sont pas toutes au même niveau : le mode concentration ne verra que celles du premier bloc");
    }
    if (sections.toArray().some((el) => $(el).parents("section").length > 0)) {
      avertissements.push("des <section> sont imbriquées : garde-les côte à côte, sans en mettre une dans une autre");
    }
    const sansTitre = sections.toArray().filter((el) => $(el).find("h2, h3").length === 0).length;
    if (sansTitre > 0) {
      avertissements.push(`${sansTitre} <section> sans <h2> : elles s'appelleront « Étape » dans la liste du mode concentration`);
    }
  }

  // Mode jour.
  if (!/body\.light|data-theme/.test(html)) {
    avertissements.push("aucune règle de mode jour dans ce cours : le correctif commun s'appliquera, à relire à l'écran");
  }

  erreursTotal += erreurs.length;
  const etat = erreurs.length ? "✗" : avertissements.length ? "!" : "✓";
  console.log(`${etat} ${fichier}`);
  for (const e of erreurs) console.log(`    ERREUR  ${e}`);
  for (const a of avertissements) console.log(`    avert.  ${a}`);
}

console.log(
  erreursTotal
    ? `\n${erreursTotal} erreur(s).`
    : "\nAucune erreur. Pense à lancer `npm run cours:mode-jour` si tu as ajouté de nouvelles classes de couleur."
);
process.exit(erreursTotal ? 1 : 0);
