import { randomUUID } from "crypto";
import { Matiere, Niveau, TypeContenuCours, TypeCoursSimple } from "@prisma/client";
import { prisma } from "./prisma";
import { notifierElevesDuNiveau } from "./notifications";
import { nomFichierSur } from "./fichiers";
import {
  supabaseAdmin,
  BUCKET_PIECES_JOINTES,
  BUCKET_IMAGES_COURS,
  assurerBucketPublic,
} from "./supabase";
import { convertirDocxEnHtml, supprimerImagesCours } from "./docx";
import { supprimerFichierCoursSimple } from "./cours-simple";
import { MATIERE_PAR_NIVEAU } from "./classes-constants";

const PREFIX_COUVERTURE = "couvertures";
const EXTENSIONS_IMAGE_COUVERTURE = new Set(["png", "jpg", "jpeg", "gif", "webp"]);
const TAILLE_MAX_IMAGE = 5 * 1024 * 1024; // 5 Mo

export function urlImageCouverture(chemin: string | null): string | null {
  if (!chemin) return null;
  const { data } = supabaseAdmin.storage.from(BUCKET_IMAGES_COURS).getPublicUrl(chemin);
  return data.publicUrl;
}

export async function televerserImageCouverture(coursId: string, fichier: File): Promise<string> {
  if (fichier.size > TAILLE_MAX_IMAGE) {
    throw new CoursError("L'image dépasse la taille maximale autorisée (5 Mo).");
  }

  const ext = fichier.name.split(".").pop()?.toLowerCase() ?? "";
  if (!EXTENSIONS_IMAGE_COUVERTURE.has(ext)) {
    throw new CoursError("Format d'image non supporté. Utilise PNG, JPG, GIF ou WebP.");
  }

  await assurerBucketPublic(BUCKET_IMAGES_COURS);

  const nomNettoye = nomFichierSur(fichier.name);
  const chemin = `${PREFIX_COUVERTURE}/${coursId}/${randomUUID()}-${nomNettoye}`;

  const { error } = await supabaseAdmin.storage.from(BUCKET_IMAGES_COURS).upload(chemin, fichier, {
    contentType: fichier.type || "image/png",
    upsert: false,
  });

  if (error) throw new CoursError("Échec de l'envoi de l'image de couverture.");

  return chemin;
}

async function supprimerImageCouverture(chemin: string | null) {
  if (!chemin) return;
  await supabaseAdmin.storage.from(BUCKET_IMAGES_COURS).remove([chemin]);
}

// Lien de la page HTML autonome d'un cours, ouverte dans un nouvel onglet :
// fichier de contenu/cours/ (page interactive) ou fichier déposé via le
// bouton « HTML » du mode simplifié (servi par /api/cours/[id]/html). Null
// pour les autres cours, affichés dans la page /eleve/cours/[slug].
export function lienCoursInteractif(cours: {
  id: string;
  pageInteractive: string | null;
  typeSimple: TypeCoursSimple | null;
  fichierUrl: string | null;
}): string | null {
  if (cours.pageInteractive) return `/cours/${cours.pageInteractive}`;
  if (cours.typeSimple === "HTML" && cours.fichierUrl) return `/api/cours/${cours.id}/html`;
  return null;
}

// Les TP de programmation (section « TP programmation » des 3ème, voir
// app/eleve/tp) se reconnaissent au nom de leur page interactive :
// contenu/cours/nadtech-techno-tp-*.html. Ils restent aussi dans « Mes cours ».
export function estTpProgrammation(cours: { pageInteractive: string | null }): boolean {
  return cours.pageInteractive?.startsWith("nadtech-techno-tp-") ?? false;
}

export class CoursError extends Error {}

export { MATIERE_LABELS } from "./classes-constants";

const PREFIX_PDF_COURS = "cours-pdf";

function slugify(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function genererSlugUnique(titre: string, excludeId?: string) {
  const base = slugify(titre) || "cours";
  let slug = base;
  let suffixe = 2;

  for (;;) {
    const existant = await prisma.cours.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!existant || existant.id === excludeId) return slug;
    slug = `${base}-${suffixe}`;
    suffixe += 1;
  }
}

type CoursInfoInput = {
  titre: string;
  niveau: Niveau;
  matiere: Matiere;
  publie: boolean;
  chapitre?: number | null;
};

// Ordre canonique d'affichage des matières (onglets, tri).
export const ORDRE_MATIERES: Matiere[] = ["TECHNOLOGIE", "SNT", "NSI"];

/** Matières distinctes présentes dans une liste de cours, dans l'ordre canonique. */
export function matieresPresentes(cours: { matiere: Matiere }[]): Matiere[] {
  const presentes = new Set(cours.map((c) => c.matiere));
  return ORDRE_MATIERES.filter((m) => presentes.has(m));
}

/**
 * Regroupe des cours par numéro de chapitre. Les cours sans chapitre (`null`)
 * sont placés dans un groupe à part, toujours affiché en dernier.
 */
export function regrouperParChapitre<T extends { chapitre: number | null }>(
  cours: T[]
): Map<number | null, T[]> {
  const parChapitre = new Map<number | null, T[]>();
  for (const c of cours) {
    const ch = c.chapitre ?? null;
    if (!parChapitre.has(ch)) parChapitre.set(ch, []);
    parChapitre.get(ch)!.push(c);
  }
  const chapitresTries = [...parChapitre.keys()].sort((a, b) => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a - b;
  });
  return new Map(chapitresTries.map((ch) => [ch, parChapitre.get(ch)!]));
}

export type ContenuFichier =
  | { type: "DOCX"; buffer: Buffer }
  | { type: "PDF"; fichier: File };

async function televerserPdfCours(dossierId: string, fichier: File) {
  const nomNettoye = nomFichierSur(fichier.name);
  const chemin = `${PREFIX_PDF_COURS}/${dossierId}/${randomUUID()}-${nomNettoye}`;

  const { error } = await supabaseAdmin.storage.from(BUCKET_PIECES_JOINTES).upload(chemin, fichier, {
    contentType: fichier.type || "application/pdf",
    upsert: false,
  });

  if (error) {
    throw new CoursError("Échec de l'envoi du fichier PDF.");
  }

  return {
    pdfNom: fichier.name,
    pdfChemin: chemin,
    pdfTaille: fichier.size,
    pdfTypeMime: fichier.type || "application/pdf",
  };
}

async function supprimerPdfCours(chemin: string | null) {
  if (!chemin) return;
  await supabaseAdmin.storage.from(BUCKET_PIECES_JOINTES).remove([chemin]);
}

async function resoudreContenu(dossierId: string, contenuFichier: ContenuFichier) {
  if (contenuFichier.type === "DOCX") {
    const html = await convertirDocxEnHtml(contenuFichier.buffer, dossierId);
    return {
      typeContenu: TypeContenuCours.HTML,
      contenu: html,
      pdfNom: null,
      pdfChemin: null,
      pdfTaille: null,
      pdfTypeMime: null,
    };
  }

  const pdf = await televerserPdfCours(dossierId, contenuFichier.fichier);
  return {
    typeContenu: TypeContenuCours.PDF,
    contenu: "",
    ...pdf,
  };
}

function contenuEstVide(cours: { typeContenu: TypeContenuCours; contenu: string; pdfChemin: string | null }) {
  return cours.typeContenu === TypeContenuCours.HTML ? !cours.contenu.trim() : !cours.pdfChemin;
}

const CONTENU_VIDE = {
  typeContenu: TypeContenuCours.HTML,
  contenu: "",
  pdfNom: null,
  pdfChemin: null,
  pdfTaille: null,
  pdfTypeMime: null,
} as const;

export async function creerCours(data: CoursInfoInput, contenuFichier: ContenuFichier | null) {
  if (!data.titre.trim()) {
    throw new CoursError("Le titre est obligatoire.");
  }

  const slug = await genererSlugUnique(data.titre);
  const champsContenu = contenuFichier
    ? await resoudreContenu(randomUUID(), contenuFichier)
    : CONTENU_VIDE;

  // Sans fichier importé, on ne peut pas publier directement depuis le formulaire de création.
  if (data.publie && contenuEstVide(champsContenu)) {
    throw new CoursError("Ajoute du contenu (fichier importé) avant de publier ce cours.");
  }

  const cours = await prisma.cours.create({
    data: {
      titre: data.titre.trim(),
      slug,
      niveau: data.niveau,
      matiere: data.matiere,
      publie: data.publie,
      chapitre: data.chapitre ?? null,
      ...champsContenu,
    },
  });

  if (cours.publie) {
    await notifierElevesDuNiveau(
      cours.niveau,
      `Nouveau cours publié : « ${cours.titre} »`,
      `/eleve/cours/${cours.slug}`,
      cours.matiere
    );
  }

  return cours;
}

export async function modifierCours(id: string, data: CoursInfoInput) {
  const cours = await prisma.cours.findUnique({ where: { id } });
  if (!cours) {
    throw new CoursError("Cours introuvable.");
  }

  if (!data.titre.trim()) {
    throw new CoursError("Le titre est obligatoire.");
  }

  const aContenu = !contenuEstVide(cours) || !!cours.pageInteractive;
  if (data.publie && !aContenu) {
    throw new CoursError(
      "Ce cours n'a pas encore de contenu : importe un fichier ou associe une page interactive avant de le publier."
    );
  }

  const titre = data.titre.trim();
  const slug = titre === cours.titre ? cours.slug : await genererSlugUnique(titre, id);

  const misAJour = await prisma.cours.update({
    where: { id },
    data: {
      titre,
      slug,
      niveau: data.niveau,
      matiere: data.matiere,
      publie: data.publie,
      chapitre: data.chapitre ?? null,
    },
  });

  if (!cours.publie && misAJour.publie) {
    await notifierElevesDuNiveau(
      misAJour.niveau,
      `Nouveau cours publié : « ${misAJour.titre} »`,
      `/eleve/cours/${misAJour.slug}`,
      misAJour.matiere
    );
  }

  return misAJour;
}

/**
 * Remplace le contenu d'un cours existant par un nouvel import (Word ou
 * PDF). Le titre, le niveau, la matière et le statut de publication ne sont
 * pas modifiés.
 */
export async function remplacerContenuCours(id: string, contenuFichier: ContenuFichier) {
  const cours = await prisma.cours.findUnique({ where: { id } });
  if (!cours) {
    throw new CoursError("Cours introuvable.");
  }

  const champsContenu = await resoudreContenu(id, contenuFichier);

  const misAJour = await prisma.cours.update({
    where: { id },
    data: champsContenu,
  });

  // Nettoyage de l'ancien contenu, après succès de la mise à jour.
  if (cours.pdfChemin && cours.pdfChemin !== misAJour.pdfChemin) {
    await supprimerPdfCours(cours.pdfChemin);
  }
  if (cours.typeContenu === TypeContenuCours.HTML && contenuFichier.type === "PDF") {
    await supprimerImagesCours(id);
  }

  return misAJour;
}

export async function listerCoursProf() {
  return prisma.cours.findMany({
    orderBy: [
      { niveau: "asc" },
      { matiere: "asc" },
      { chapitre: "asc" },
      { ordre: "asc" },
      { createdAt: "desc" },
    ],
  });
}

export async function obtenirCoursParId(id: string) {
  return prisma.cours.findUnique({ where: { id } });
}

// Un élève ne doit voir que les cours de sa propre section (NSI/SNT/Techno),
// déduite de son niveau — jamais les cours des autres sections, même si un
// cours est mal étiqueté (matiere ne correspondant pas à son niveau).
export async function listerCoursPublies(niveau: Niveau) {
  return prisma.cours.findMany({
    where: { niveau, matiere: MATIERE_PAR_NIVEAU[niveau], publie: true, visibleEleves: true },
    orderBy: [{ matiere: "asc" }, { chapitre: "asc" }, { ordre: "asc" }, { createdAt: "asc" }],
  });
}

export async function obtenirCoursPublieParSlug(slug: string, niveau: Niveau) {
  return prisma.cours.findFirst({
    where: { slug, niveau, matiere: MATIERE_PAR_NIVEAU[niveau], publie: true, visibleEleves: true },
  });
}

// Variante sans filtre de niveau — réservée à la « vue élève » du prof
// (app/prof/cours/vue-eleve) : il peut prévisualiser n'importe quel niveau
// sans y être rattaché, tant que le cours est bien publié et visible côté
// élève (sinon la prévisualisation ne reflèterait pas ce qu'ils voient).
export async function obtenirCoursPublieParSlugPourProf(slug: string) {
  return prisma.cours.findFirst({
    where: { slug, publie: true, visibleEleves: true },
  });
}

export async function listerDerniersCoursPublies(niveau: Niveau, limit = 5) {
  return prisma.cours.findMany({
    where: { niveau, matiere: MATIERE_PAR_NIVEAU[niveau], publie: true, visibleEleves: true },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });
}

// Sélection minimale pour la barre de recherche du dashboard (voir
// components/recherche-cours.tsx) — pas besoin du contenu du cours ni des
// autres champs, seulement de quoi afficher un résultat et construire son lien.
export async function listerCoursRecherche(niveau: Niveau) {
  return prisma.cours.findMany({
    where: { niveau, matiere: MATIERE_PAR_NIVEAU[niveau], publie: true, visibleEleves: true },
    select: {
      id: true,
      titre: true,
      titreInteractif: true,
      slug: true,
      pageInteractive: true,
      typeSimple: true,
      fichierUrl: true,
      chapitre: true,
      matiere: true,
    },
    orderBy: [{ matiere: "asc" }, { chapitre: "asc" }, { ordre: "asc" }],
  });
}

export async function listerCoursRechercheProf() {
  return prisma.cours.findMany({
    select: { id: true, titre: true, titreInteractif: true, chapitre: true, matiere: true, niveau: true },
    orderBy: [{ niveau: "asc" }, { matiere: "asc" }, { chapitre: "asc" }, { ordre: "asc" }],
  });
}

export async function basculerVisibiliteEleves(id: string, visible: boolean) {
  return prisma.cours.update({
    where: { id },
    data: { visibleEleves: visible },
  });
}

export async function basculerEstPublic(id: string, estPublic: boolean) {
  return prisma.cours.update({
    where: { id },
    data: { estPublic },
  });
}

export async function basculerCorrectionVisible(id: string, correctionVisible: boolean) {
  return prisma.cours.update({
    where: { id },
    data: { correctionVisible },
  });
}

export async function basculerCollageAutorise(id: string, collageAutorise: boolean) {
  return prisma.cours.update({
    where: { id },
    data: { collageAutorise },
  });
}

export async function basculerDepotActive(id: string, depotActive: boolean) {
  return prisma.cours.update({
    where: { id },
    data: { depotActive },
  });
}

/** `dateLimiteDepot` null = pas de délai, dépôt toujours ouvert. */
export async function modifierDateLimiteDepot(id: string, dateLimiteDepot: Date | null) {
  return prisma.cours.update({
    where: { id },
    data: { dateLimiteDepot },
  });
}

/**
 * Renomme un cours depuis le clic rapide de la liste "Mes cours". L'élève
 * voit `titreInteractif` en priorité sur `titre` quand il est renseigné
 * (voir app/eleve/cours/**) : on met donc à jour celui des deux qui est
 * réellement affiché, pour que ce renommage rapide se répercute toujours
 * côté élève plutôt que d'être masqué par un `titreInteractif` resté
 * inchangé.
 */
/**
 * Remplace le numéro d'un titre qui commence par « Chapitre N » (casse et
 * séparateur conservés : « chapitre 10 : … », « Chapitre1-… »). Seuls les
 * titres qui portent l'ancien numéro sont touchés — un titre sans préfixe ou
 * avec un autre numéro est laissé tel quel.
 */
export function renumeroterTitre(titre: string, ancien: number, nouveau: number): string {
  return titre.replace(/^(\s*chapitre\s*)(\d+)/i, (tout, debut: string, n: string) =>
    Number(n) === ancien ? `${debut}${nouveau}` : tout
  );
}

/**
 * Réordonne les chapitres d'une matière. `ordreAnciens` liste les numéros
 * actuels dans le nouvel ordre voulu ; chaque chapitre reçoit le numéro de sa
 * nouvelle position parmi les numéros existants (triés), donc les numéros
 * utilisés restent les mêmes (1..n si la suite est continue) et aucun
 * chapitre ne se retrouve fusionné avec un autre.
 *
 * Les quiz de la matière suivent la même renumérotation pour rester alignés
 * avec leurs cours, et les titres « Chapitre N … » sont mis à jour.
 */
export async function reordonnerChapitres(matiere: Matiere, ordreAnciens: number[]) {
  const cours = await prisma.cours.findMany({
    where: { matiere, chapitre: { not: null } },
    select: { id: true, chapitre: true, titre: true, titreInteractif: true },
  });

  const existants = [...new Set(cours.map((c) => c.chapitre!))].sort((a, b) => a - b);
  const demandes = [...ordreAnciens].sort((a, b) => a - b);
  if (
    new Set(ordreAnciens).size !== ordreAnciens.length ||
    existants.length !== demandes.length ||
    existants.some((n, i) => n !== demandes[i])
  ) {
    throw new CoursError("La liste des chapitres a changé entre-temps. Recharge la page.");
  }

  const nouveauNumero = new Map(ordreAnciens.map((ancien, i) => [ancien, existants[i]]));
  if ([...nouveauNumero].every(([ancien, nouveau]) => ancien === nouveau)) return;

  const quiz = await prisma.quiz.findMany({
    where: { matiere, chapitre: { in: existants } },
    select: { id: true, chapitre: true, titre: true },
  });

  // Mises à jour par id (et non par updateMany sur l'ancien numéro) : sinon
  // 7→2 puis 2→3 déplacerait deux fois les cours du chapitre 7.
  await prisma.$transaction([
    ...cours
      .filter((c) => nouveauNumero.get(c.chapitre!) !== c.chapitre)
      .map((c) => {
        const ancien = c.chapitre!;
        const nouveau = nouveauNumero.get(ancien)!;
        return prisma.cours.update({
          where: { id: c.id },
          data: {
            chapitre: nouveau,
            titre: renumeroterTitre(c.titre, ancien, nouveau),
            titreInteractif:
              c.titreInteractif === null ? null : renumeroterTitre(c.titreInteractif, ancien, nouveau),
          },
        });
      }),
    ...quiz
      .filter((q) => nouveauNumero.get(q.chapitre!) !== q.chapitre)
      .map((q) => {
        const ancien = q.chapitre!;
        const nouveau = nouveauNumero.get(ancien)!;
        return prisma.quiz.update({
          where: { id: q.id },
          data: { chapitre: nouveau, titre: renumeroterTitre(q.titre, ancien, nouveau) },
        });
      }),
  ]);
}

/**
 * Change le chapitre d'un seul cours (badge « Ch. N » de la liste prof). Le
 * titre suit s'il commence par « Chapitre <ancien numéro> ». null = sans
 * chapitre.
 */
export async function changerChapitreCours(id: string, chapitre: number | null) {
  if (chapitre !== null && (!Number.isInteger(chapitre) || chapitre < 1)) {
    throw new CoursError("Le numéro de chapitre doit être un entier positif.");
  }

  const cours = await prisma.cours.findUnique({
    where: { id },
    select: { chapitre: true, titre: true, titreInteractif: true },
  });
  if (!cours) {
    throw new CoursError("Cours introuvable.");
  }

  const ancien = cours.chapitre;
  const renumerote = (titre: string) =>
    ancien !== null && chapitre !== null ? renumeroterTitre(titre, ancien, chapitre) : titre;

  return prisma.cours.update({
    where: { id },
    data: {
      chapitre,
      titre: renumerote(cours.titre),
      titreInteractif: cours.titreInteractif === null ? null : renumerote(cours.titreInteractif),
    },
  });
}

export async function renommerCours(id: string, titre: string) {
  const titreNettoye = titre.trim();
  if (!titreNettoye) {
    throw new CoursError("Le titre est obligatoire.");
  }

  const cours = await prisma.cours.findUnique({ where: { id }, select: { titreInteractif: true } });
  if (!cours) {
    throw new CoursError("Cours introuvable.");
  }

  return prisma.cours.update({
    where: { id },
    data: cours.titreInteractif !== null
      ? { titreInteractif: titreNettoye }
      : { titre: titreNettoye },
  });
}

// Un seul cours à la fois est en vitrine : le désactiver ne demande qu'une
// mise à jour, mais l'activer doit d'abord retirer le badge de l'ancien.
// Mettre un cours en vitrine le rend aussi public (sinon /decouvrir et
// l'accueil ne pourraient pas l'afficher) : un seul clic suffit au prof.
export async function basculerVitrine(id: string, enVitrine: boolean) {
  if (!enVitrine) {
    return prisma.cours.update({ where: { id }, data: { enVitrine: false } });
  }

  return prisma.$transaction(async (tx) => {
    await tx.cours.updateMany({
      where: { enVitrine: true, id: { not: id } },
      data: { enVitrine: false },
    });
    return tx.cours.update({ where: { id }, data: { enVitrine: true, estPublic: true } });
  });
}

export async function obtenirCoursVitrine() {
  return prisma.cours.findFirst({
    where: { enVitrine: true, estPublic: true },
  });
}

export async function obtenirCoursPublicParId(id: string) {
  return prisma.cours.findFirst({
    where: { id, estPublic: true },
  });
}

export async function supprimerCours(id: string) {
  const cours = await prisma.cours.findUnique({
    where: { id },
    include: {
      piecesJointes: { select: { chemin: true } },
    },
  });

  if (!cours) throw new CoursError("Cours introuvable.");

  // Supprimer les pièces jointes (fichiers-lfi)
  const cheminsPJ = cours.piecesJointes.map((p) => p.chemin);
  if (cheminsPJ.length > 0) {
    await supabaseAdmin.storage.from(BUCKET_PIECES_JOINTES).remove(cheminsPJ);
  }

  // Supprimer le PDF du cours si applicable (fichiers-lfi)
  if (cours.pdfChemin) {
    await supabaseAdmin.storage.from(BUCKET_PIECES_JOINTES).remove([cours.pdfChemin]);
  }

  // Supprimer l'image de couverture si présente
  if (cours.imageCouvertureChemin) {
    await supprimerImageCouverture(cours.imageCouvertureChemin);
  }

  // Supprimer le dossier d'images (cours HTML importé depuis Word)
  if (cours.typeContenu === TypeContenuCours.HTML) {
    await supprimerImagesCours(id);
  }

  // Supprimer le fichier du formulaire simplifié (bucket "cours"), si présent
  await supprimerFichierCoursSimple(cours.fichierUrl);

  // Supprimer le cours en DB (cascade gère PJ, comptes-rendus, progression)
  await prisma.cours.delete({ where: { id } });
}
