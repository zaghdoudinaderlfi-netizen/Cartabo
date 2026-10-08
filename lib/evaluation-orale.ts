import "server-only";
import { prisma } from "./prisma";
import { MATIERE_PAR_NIVEAU } from "./classes-constants";
import { notifierEleve } from "./notifications";
import { NIVEAUX, noteGrille, obtenirGrille, type GrilleOral } from "./grilles-oral";
import { lireTravail } from "./comptes-rendus";
import { formaterNomComplet } from "./utilisateurs";

export class EvaluationOraleError extends Error {}

/** Classes dont la matière correspond à la grille (ex. SNT → classes de Seconde). */
export async function listerClassesPourGrille(grille: GrilleOral, classeIds: string[] | null) {
  const niveaux = (Object.keys(MATIERE_PAR_NIVEAU) as (keyof typeof MATIERE_PAR_NIVEAU)[]).filter(
    (n) => MATIERE_PAR_NIVEAU[n] === grille.matiere,
  );
  return prisma.classe.findMany({
    where: { niveau: { in: niveaux }, ...(classeIds === null ? {} : { id: { in: classeIds } }) },
    select: { id: true, nom: true, _count: { select: { eleves: true } } },
    orderBy: { nom: "asc" },
  });
}

/** Élèves d'une classe avec leur évaluation sur cette grille (ou null). */
export async function listerElevesAvecEvaluation(classeId: string, grilleId: string) {
  return prisma.user.findMany({
    where: { classeId, role: "ELEVE" },
    select: {
      id: true,
      nom: true,
      prenom: true,
      evaluationsOrales: { where: { grille: grilleId }, select: { note: true, updatedAt: true } },
    },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });
}

export async function obtenirEvaluation(grilleId: string, eleveId: string) {
  return prisma.evaluationOrale.findUnique({ where: { grille_eleveId: { grille: grilleId, eleveId } } });
}

/**
 * Enregistre (ou remplace) l'évaluation d'un élève sur une grille. La note
 * est toujours recalculée ici à partir des niveaux : on ne fait jamais
 * confiance à une note envoyée par le formulaire.
 *
 * En brouillon, la grille peut être incomplète (notée pendant l'oral, finie
 * plus tard) : pas de note, pas de notification, rien de visible pour l'élève.
 */
export async function enregistrerEvaluation({
  grilleId,
  eleveId,
  classeId,
  niveaux,
  commentaire,
  brouillon = false,
}: {
  grilleId: string;
  eleveId: string;
  classeId: string | null;
  niveaux: Record<string, number>;
  commentaire: string | null;
  brouillon?: boolean;
}) {
  const grille = obtenirGrille(grilleId);
  if (!grille) throw new EvaluationOraleError("Grille inconnue.");

  const niveauxPropres: Record<string, number> = {};
  for (const c of grille.criteres) {
    const n = niveaux[c.id];
    if (!Number.isInteger(n) || n < 0 || n >= NIVEAUX.length) {
      if (brouillon) continue;
      throw new EvaluationOraleError(`Critère non noté : ${c.titre}.`);
    }
    niveauxPropres[c.id] = n;
  }
  const note = brouillon ? null : noteGrille(grille, niveauxPropres)!;
  const commentaireNettoye = commentaire?.trim() || null;

  const existante = await obtenirEvaluation(grilleId, eleveId);
  // Une note déjà publiée ne repasse pas en brouillon : l'élève l'a vue.
  if (brouillon && existante?.note != null) {
    throw new EvaluationOraleError("Note déjà publiée : elle ne peut plus repasser en brouillon.");
  }
  const evaluation = await prisma.evaluationOrale.upsert({
    where: { grille_eleveId: { grille: grilleId, eleveId } },
    create: { grille: grilleId, eleveId, classeId, niveaux: niveauxPropres, note, commentaire: commentaireNettoye },
    update: { classeId, niveaux: niveauxPropres, note, commentaire: commentaireNettoye },
  });
  if (note === null) return evaluation;

  await notifierEleve(
    eleveId,
    existante?.note != null
      ? `Ta note d'oral « ${grille.titre} » a été mise à jour : ${note.toFixed(1)}/20.`
      : `Ton oral « ${grille.titre} » a été noté : ${note.toFixed(1)}/20.`,
    "/eleve/notes",
    grille.matiere,
    "NOTE",
  );

  return evaluation;
}

/** Évaluations orales publiées d'un élève (sans les brouillons), pour « Mes notes ». */
export async function listerEvaluationsEleve(eleveId: string) {
  const evaluations = await prisma.evaluationOrale.findMany({
    where: { eleveId, note: { not: null } },
    orderBy: { updatedAt: "desc" },
  });
  return evaluations.flatMap((e) => {
    const grille = obtenirGrille(e.grille);
    if (!grille || e.note === null) return [];
    return [{ ...e, note: e.note, grille, niveaux: e.niveaux as Record<string, number> }];
  });
}

export type DepotProjet = {
  compteRenduId: string;
  // Auteur et coéquipiers du dépôt : le groupe qui passe ensemble à l'oral.
  eleveIds: string[];
  presentation: string | null;
  video: string | null;
  fichier: string | null;
  dateDepot: Date;
};

// Libellés envoyés par le formulaire de dépôt du projet (voir
// contenu/cours/nadtech-snt-reseaux-sociaux.html).
const LIBELLE_PRESENTATION = "Lien de la présentation";
const LIBELLE_VIDEO = "Lien de la capsule vidéo";

function lienHttp(valeur: string | undefined): string | null {
  if (!valeur) return null;
  try {
    const url = new URL(valeur.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Dernier dépôt de chaque élève (auteur ou coéquipier) sur le cours rattaché
 * à la grille, avec les liens de présentation et de capsule vidéo : affichés
 * à côté du nom de l'élève pendant la notation de l'oral.
 */
export async function listerDepotsProjet(
  grille: GrilleOral,
  eleveIds: string[],
): Promise<Map<string, DepotProjet>> {
  const depots = new Map<string, DepotProjet>();
  if (!grille.coursPageInteractive || eleveIds.length === 0) return depots;

  const comptesRendus = await prisma.compteRendu.findMany({
    where: {
      cours: { pageInteractive: grille.coursPageInteractive },
      OR: [{ eleveId: { in: eleveIds } }, { membres: { some: { eleveId: { in: eleveIds } } } }],
    },
    select: {
      id: true,
      eleveId: true,
      travail: true,
      fichierUrl: true,
      dateDepot: true,
      membres: { select: { eleveId: true } },
    },
    orderBy: { dateDepot: "desc" },
  });

  for (const cr of comptesRendus) {
    const travail = lireTravail(cr.travail);
    const membres = [...new Set([cr.eleveId, ...cr.membres.map((m) => m.eleveId)])].filter(
      (id): id is string => id !== null,
    );
    const depot: DepotProjet = {
      compteRenduId: cr.id,
      eleveIds: membres,
      presentation: lienHttp(travail.find((t) => t.exercice === LIBELLE_PRESENTATION)?.code),
      video: lienHttp(travail.find((t) => t.exercice === LIBELLE_VIDEO)?.code),
      fichier: cr.fichierUrl,
      dateDepot: cr.dateDepot,
    };
    // Tri décroissant : le premier dépôt rencontré est le plus récent.
    for (const id of membres) {
      if (eleveIds.includes(id) && !depots.has(id)) depots.set(id, depot);
    }
  }
  return depots;
}

export type EntreeRoue = {
  cle: string;
  label: string;
  // Version courte (prénoms) écrite sur la part de la roue.
  court: string;
  eleveIds: string[];
  // Déjà noté (ou brouillon) sur la grille : hors du tirage au départ.
  dejaPasse: boolean;
};

/**
 * Parts de la roue de tirage à l'oral : un élève par part, et, si la grille
 * est rattachée à un projet, un groupe par dépôt (les élèves sans dépôt y
 * figurent seuls). `groupes` est null sans projet.
 */
export function entreesRoue(
  eleves: { id: string; nom: string; prenom: string | null; evaluationsOrales: unknown[] }[],
  depots: Map<string, DepotProjet> | null,
): { eleves: EntreeRoue[]; groupes: EntreeRoue[] | null } {
  const nomsParId = new Map(eleves.map((e) => [e.id, formaterNomComplet(e)]));
  const prenomsParId = new Map(eleves.map((e) => [e.id, e.prenom || e.nom]));
  const passe = new Set(eleves.filter((e) => e.evaluationsOrales.length > 0).map((e) => e.id));

  const entreesEleves: EntreeRoue[] = eleves.map((e) => ({
    cle: e.id,
    label: formaterNomComplet(e),
    court: e.prenom ? `${e.prenom} ${e.nom.charAt(0)}.` : e.nom,
    eleveIds: [e.id],
    dejaPasse: passe.has(e.id),
  }));
  if (!depots) return { eleves: entreesEleves, groupes: null };

  const parDepot = new Map<string, string[]>();
  const seuls: string[] = [];
  for (const e of eleves) {
    const depot = depots.get(e.id);
    if (!depot) seuls.push(e.id);
    else parDepot.set(depot.compteRenduId, [...(parDepot.get(depot.compteRenduId) ?? []), e.id]);
  }
  const groupes = [
    ...[...parDepot].map(([cle, ids]) => ({ cle, ids })),
    ...seuls.map((id) => ({ cle: id, ids: [id] })),
  ].map(({ cle, ids }) => ({
    cle,
    label: ids.map((id) => nomsParId.get(id) ?? "").join(" · "),
    court: ids.map((id) => prenomsParId.get(id) ?? "").join(", "),
    eleveIds: ids,
    dejaPasse: ids.every((id) => passe.has(id)),
  }));
  return { eleves: entreesEleves, groupes };
}
