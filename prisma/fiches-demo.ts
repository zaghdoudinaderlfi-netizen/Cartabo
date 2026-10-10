// Document interactif de DÉMONSTRATION : une fiche d'exercices fictive, pour que
// l'entrée « Documents » montre quelque chose aux visiteurs. Utilisé par
// prisma/seed-demo.ts.
import type { PrismaClient } from "@prisma/client";

export const FICHE_DEMO = {
  matiere: "MATHS",
  titre: "Les nombres relatifs — je m'entraîne",
  consigne: "Complète, coche, relie, puis rédige ta réponse. Tu peux aussi écrire au crayon sur la fiche.",
  html: `<h1>Les nombres relatifs — je m'entraîne</h1>
<p><strong>1. Complète.</strong></p>
<table><tbody>
<tr><td>La distance à zéro de −5 est :</td><td>…………………………</td></tr>
<tr><td>L'opposé de +9 est :</td><td>…………………………</td></tr>
<tr><td>(−6) + (+10) =</td><td>…………………………</td></tr>
</tbody></table>
<p><strong>2. Coche les phrases vraies.</strong></p>
<table><tbody>
<tr><td>&nbsp;</td><td>−8 est plus petit que −3.</td></tr>
<tr><td>&nbsp;</td><td>0 est à la fois positif et négatif.</td></tr>
<tr><td>&nbsp;</td><td>−2 est plus grand que 1.</td></tr>
</tbody></table>
<p><strong>3. Relie chaque nombre à son opposé.</strong></p>
<table><tbody>
<tr><td>+4</td><td>&nbsp;</td><td>−7</td></tr>
<tr><td>+7</td><td>&nbsp;</td><td>−4</td></tr>
</tbody></table>
<p><strong>4. Explique comment additionner deux nombres de signes contraires.</strong></p>
<p>&nbsp;</p><p>&nbsp;</p><p>&nbsp;</p><p>&nbsp;</p>`,
  // Zones mesurées sur ce texte tel que Cartabo le met en page (repère : largeur 1000).
  zones: [
    {"id": "zonec1", "page": 0, "type": "champ", "x": 627.5, "y": 211.4, "l": 220, "h": 40.1, "attendu": "5"},
    {"id": "zonec2", "page": 0, "type": "champ", "x": 627.5, "y": 259.5, "l": 220, "h": 40.1, "attendu": "−9 | -9"},
    {"id": "zonec3", "page": 0, "type": "champ", "x": 627.5, "y": 307.7, "l": 220, "h": 40.1, "attendu": "4 | +4"},
    {"id": "zonev1", "page": 0, "type": "case", "x": 67.6, "y": 465.5, "l": 40, "h": 40, "attendu": "oui"},
    {"id": "zonev2", "page": 0, "type": "case", "x": 67.6, "y": 513.6, "l": 40, "h": 40, "attendu": "oui"},
    {"id": "zonev3", "page": 0, "type": "case", "x": 67.6, "y": 561.7, "l": 40, "h": 40, "attendu": "non"},
    {"id": "zonep1", "page": 0, "type": "point", "x": 404.5, "y": 724.5, "l": 30, "h": 30, "attendu": "zonep4"},
    {"id": "zonep2", "page": 0, "type": "point", "x": 565.4, "y": 724.5, "l": 30, "h": 30, "attendu": ""},
    {"id": "zonep3", "page": 0, "type": "point", "x": 404.5, "y": 772.6, "l": 30, "h": 30, "attendu": "zonep2"},
    {"id": "zonep4", "page": 0, "type": "point", "x": 565.4, "y": 772.6, "l": 30, "h": 30, "attendu": ""},
    {"id": "zonet1", "page": 0, "type": "texte", "x": 50, "y": 895.4, "l": 900, "h": 150, "attendu": ""},
  ] as { id: string; page: number; type: string; x: number; y: number; l: number; h: number; attendu: string }[],
};

/**
 * Crée le document de démonstration (publié pour la première classe) et deux
 * comptes rendus de camarades : l'un rendu et juste, l'autre en cours.
 * Sans la matière dans l'établissement, rien n'est créé.
 */
export async function creerFicheDemo(prisma: PrismaClient, cible: { etablissementId: string; enseignantId: string; matiereId: (code: string) => string | undefined; classeId: string; camarades: string[] }): Promise<string | null> {
  const matiereId = cible.matiereId(FICHE_DEMO.matiere);
  if (!matiereId) return null;
  const fiche = await prisma.fiche.create({
    data: { etablissementId: cible.etablissementId, enseignantId: cible.enseignantId, matiereId, titre: FICHE_DEMO.titre, consigne: FICHE_DEMO.consigne, publie: true, source: "HTML", html: FICHE_DEMO.html, zones: FICHE_DEMO.zones, classes: { create: [{ classeId: cible.classeId }] } },
    select: { id: true },
  });
  const justes = { champs: { zonec1: "5", zonec2: "−9", zonec3: "+4", zonev1: true, zonev2: true, zonet1: "On soustrait les distances à zéro et on garde le signe de celui qui est le plus loin de zéro." }, liens: [["zonep1", "zonep4"], ["zonep2", "zonep3"]], traits: [] };
  const enCours = { champs: { zonec1: "5", zonec2: "9", zonev1: true, zonev3: true }, liens: [], traits: [] };
  const [premier, second] = cible.camarades;
  if (premier) await prisma.reponseFiche.create({ data: { ficheId: fiche.id, eleveId: premier, etablissementId: cible.etablissementId, valeurs: justes, rendueLe: new Date(), commentaire: "Très bien, tout est juste." } });
  if (second) await prisma.reponseFiche.create({ data: { ficheId: fiche.id, eleveId: second, etablissementId: cible.etablissementId, valeurs: enCours } });
  return fiche.id;
}
