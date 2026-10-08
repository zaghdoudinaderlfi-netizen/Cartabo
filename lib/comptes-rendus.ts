import { randomUUID } from "crypto";
import { Matiere } from "@prisma/client";
import { prisma } from "./prisma";
import { notifierProfs, notifierEleve } from "./notifications";
import { formaterNomComplet } from "./utilisateurs";
import { MAX_COEQUIPIERS } from "./groupes";
import { PREFIXE_ID_REPONSE_LIBRE } from "./cours-interactif";
import { supabaseAdmin, BUCKET_COMPTES_RENDUS, assurerBucketPublic } from "./supabase";
import { TAILLE_MAX_OCTETS, EXTENSIONS_DOCUMENTS, extensionDe, nomFichierSur } from "./fichiers";

export class CompteRenduError extends Error {}

const TRAVAIL_LONGUEUR_MAX = 200_000;
export const NOTE_ETOILES_MAX = 5;
// Même plafond que les groupes de devoir (voir lib/groupes.ts) : l'auteur
// plus jusqu'à MAX_COEQUIPIERS camarades, soit 1 à 4 élèves par dépôt.
export { MAX_COEQUIPIERS };

export type DeposerCompteRenduInput = {
  coursId: string;
  // Identité vérifiée côté serveur (session), jamais une saisie libre : un
  // dépôt sans compte permettrait à n'importe qui possédant le lien du
  // cours de déposer sous un nom usurpé.
  eleveId: string;
  // Coéquipiers choisis dans le widget de recherche — doivent appartenir à
  // la même classe que l'auteur. Plafonné à MAX_COEQUIPIERS ci-dessous.
  camaradesIds?: string[];
  travail?: string;
  // Fichier optionnel (ex: document de recherche) — voir televerserFichierCompteRendu.
  fichier?: File;
  // Ou fichier déjà envoyé directement au stockage par le navigateur (voir
  // preparerEnvoiDirectCompteRendu) : on ne reçoit alors que son chemin.
  fichierChemin?: string;
};

/**
 * Dépose le fichier joint optionnel dans le bucket "comptes-rendus-lfi" et
 * renvoie son URL publique, à stocker dans `CompteRendu.fichierUrl` — même
 * mécanisme que televerserFichierCoursSimple (lib/cours-simple.ts).
 */
export async function televerserFichierCompteRendu(coursId: string, fichier: File): Promise<string> {
  if (fichier.size === 0) {
    throw new CompteRenduError("Le fichier joint est vide.");
  }
  if (fichier.size > TAILLE_MAX_OCTETS) {
    throw new CompteRenduError("Le fichier joint dépasse la taille maximale autorisée (10 Mo).");
  }

  const extension = extensionDe(fichier.name);
  if (!EXTENSIONS_DOCUMENTS.has(extension)) {
    throw new CompteRenduError("Type de fichier non autorisé.");
  }

  await assurerBucketPublic(BUCKET_COMPTES_RENDUS);

  const nomNettoye = nomFichierSur(fichier.name);
  const chemin = `${coursId}/${randomUUID()}-${nomNettoye}`;

  const { error } = await supabaseAdmin.storage.from(BUCKET_COMPTES_RENDUS).upload(chemin, fichier, {
    contentType: fichier.type || "application/octet-stream",
    upsert: false,
  });

  if (error) {
    throw new CompteRenduError("Échec de l'envoi du fichier joint.");
  }

  const { data } = supabaseAdmin.storage.from(BUCKET_COMPTES_RENDUS).getPublicUrl(chemin);
  return data.publicUrl;
}

// Envoi direct navigateur → stockage : une requête vers une fonction Vercel
// est plafonnée à 4,5 Mo, trop peu pour un PowerPoint. Le serveur délivre une
// URL d'envoi signée, le navigateur y dépose le fichier, puis le dépôt ne
// transmet que le chemin, revérifié ici (dossier du cours, type, taille).
export const TAILLE_MAX_ENVOI_DIRECT = 6 * 1024 * 1024; // 6 Mo

function verifierFichierDirect(nom: string, taille: number) {
  if (!Number.isFinite(taille) || taille <= 0) throw new CompteRenduError("Le fichier joint est vide.");
  if (taille > TAILLE_MAX_ENVOI_DIRECT) {
    throw new CompteRenduError("Le fichier joint dépasse la taille maximale autorisée (6 Mo).");
  }
  if (!EXTENSIONS_DOCUMENTS.has(extensionDe(nom))) throw new CompteRenduError("Type de fichier non autorisé.");
}

export async function preparerEnvoiDirectCompteRendu(coursId: string, nom: string, taille: number) {
  verifierFichierDirect(nom, taille);
  const cours = await prisma.cours.findUnique({ where: { id: coursId }, select: { id: true } });
  if (!cours) throw new CompteRenduError("Cours introuvable.");

  await assurerBucketPublic(BUCKET_COMPTES_RENDUS);
  const chemin = `${coursId}/${randomUUID()}-${nomFichierSur(nom)}`;
  const { data, error } = await supabaseAdmin.storage.from(BUCKET_COMPTES_RENDUS).createSignedUploadUrl(chemin);
  if (error || !data) throw new CompteRenduError("Impossible de préparer l'envoi du fichier.");
  return { chemin, urlEnvoi: data.signedUrl };
}

/** URL publique d'un fichier envoyé directement, après contrôle de son chemin et de sa taille réelle. */
async function urlFichierEnvoyeDirect(coursId: string, chemin: string): Promise<string> {
  const [dossier, nom, ...reste] = chemin.split("/");
  if (dossier !== coursId || !nom || reste.length > 0 || nom !== nomFichierSur(nom)) {
    throw new CompteRenduError("Fichier joint invalide.");
  }
  const { data } = await supabaseAdmin.storage.from(BUCKET_COMPTES_RENDUS).list(dossier, { search: nom, limit: 5 });
  const objet = data?.find((o) => o.name === nom);
  if (!objet) throw new CompteRenduError("Le fichier joint n'a pas été reçu, réessaie.");
  const taille = Number((objet.metadata as { size?: number } | null)?.size ?? 0);
  try {
    verifierFichierDirect(nom, taille);
  } catch (error) {
    await supabaseAdmin.storage.from(BUCKET_COMPTES_RENDUS).remove([chemin]);
    throw error;
  }
  return supabaseAdmin.storage.from(BUCKET_COMPTES_RENDUS).getPublicUrl(chemin).data.publicUrl;
}

export type ExerciceRendu = { exercice: string; code: string };

/** Relit le JSON de `travail` ; renvoie [] si absent ou illisible. */
export function lireTravail(travail: string | null): ExerciceRendu[] {
  if (!travail) return [];
  try {
    const donnees = JSON.parse(travail);
    if (!Array.isArray(donnees)) return [];
    return donnees.filter(
      (e): e is ExerciceRendu =>
        typeof e?.exercice === "string" && typeof e?.code === "string"
    );
  } catch {
    return [];
  }
}

/**
 * Élèves de la même classe qu'un élève donné (hors lui-même) — pour le
 * widget de recherche de coéquipiers au moment du dépôt.
 */
export async function listerCamaradesClasse(eleveId: string) {
  const eleve = await prisma.user.findUnique({
    where: { id: eleveId },
    select: { classeId: true },
  });
  if (!eleve?.classeId) return [];

  return prisma.user.findMany({
    where: { classeId: eleve.classeId, role: "ELEVE", NOT: { id: eleveId } },
    select: { id: true, nom: true, prenom: true },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });
}

/**
 * Enregistre le dépôt d'un compte-rendu par un élève (ou un groupe) depuis
 * la page HTML statique d'un cours interactif. `eleveId` doit être une
 * session vérifiée par l'appelant (route API) — l'identité et la classe
 * viennent toujours du compte, jamais d'une saisie libre.
 */
export async function deposerCompteRendu({
  coursId,
  eleveId: idAuteur,
  camaradesIds,
  travail,
  fichier,
  fichierChemin,
}: DeposerCompteRenduInput) {
  if (travail && travail.length > TRAVAIL_LONGUEUR_MAX) {
    throw new CompteRenduError("Le travail joint est trop volumineux.");
  }

  const cours = await prisma.cours.findUnique({
    where: { id: coursId },
    select: { id: true, titre: true, matiere: true },
  });
  if (!cours) {
    throw new CompteRenduError("Cours introuvable.");
  }

  const eleve = await prisma.user.findUnique({
    where: { id: idAuteur },
    select: { id: true, nom: true, prenom: true, classeId: true },
  });
  if (!eleve?.classeId) {
    throw new CompteRenduError("Ton compte n'est rattaché à aucune classe.");
  }

  const eleveId = eleve.id;
  const classeId = eleve.classeId;
  let nomsFinal: string;
  let camaradesValides: string[] = [];

  if (camaradesIds?.length) {
    // Plafonné à MAX_COEQUIPIERS : un dépôt de groupe, pas la classe entière.
    const idsPlafonnes = [...new Set(camaradesIds)].slice(0, MAX_COEQUIPIERS);
    const camarades = await prisma.user.findMany({
      where: {
        id: { in: idsPlafonnes },
        classeId: eleve.classeId,
        role: "ELEVE",
        NOT: { id: eleve.id },
      },
      select: { id: true, nom: true, prenom: true },
    });
    camaradesValides = camarades.map((c) => c.id);
    nomsFinal = [eleve, ...camarades].map(formaterNomComplet).join(", ");
  } else {
    nomsFinal = formaterNomComplet(eleve);
  }

  const fichierUrl = fichierChemin
    ? await urlFichierEnvoyeDirect(coursId, fichierChemin)
    : fichier
      ? await televerserFichierCompteRendu(coursId, fichier)
      : null;

  // Instantané du travail réel de l'élève sur CE cours, au moment précis du
  // dépôt : les cellules de code (ProgressionExercice, sauvegardées en
  // continu pendant que l'élève tape) plus les réponses libres envoyées par
  // le widget (collecterTravail côté client, champs `[data-reponse]`, pour
  // les pages qui n'utilisent pas de cellules de code). On fige les deux ici
  // plutôt que de les relier dynamiquement à la progression : l'élève peut
  // continuer à modifier son code après le dépôt, le prof doit voir la
  // version rendue, pas une version modifiée après coup.
  const progressions = await prisma.progressionExercice.findMany({
    where: { eleveId, coursId },
    select: { exerciceId: true, codeSauvegarde: true },
    orderBy: { exerciceId: "asc" },
  });
  // Les champs `[data-reponse]` (pages sans cellule de code, ex: Technologie)
  // sont déjà dans `travailClient` avec leur vrai libellé — voir
  // PREFIXE_ID_REPONSE_LIBRE. Les reprendre ici doublonnerait la réponse
  // sous un id illisible ("Exercice reponse-0").
  const travailProgression: ExerciceRendu[] = progressions
    .filter((p) => !p.exerciceId.startsWith(PREFIXE_ID_REPONSE_LIBRE))
    .map((p) => ({
      exercice: `Exercice ${p.exerciceId}`,
      code: p.codeSauvegarde,
    }));
  const travailClient = lireTravail(travail ?? null);
  const travailComplet = [...travailProgression, ...travailClient];
  const travailFinal = travailComplet.length ? JSON.stringify(travailComplet) : null;

  const compteRendu = await prisma.compteRendu.create({
    data: {
      coursId,
      noms: nomsFinal,
      travail: travailFinal,
      classeId,
      eleveId,
      fichierUrl,
      membres: camaradesValides.length
        ? { create: camaradesValides.map((id) => ({ eleveId: id })) }
        : undefined,
    },
  });

  await notifierProfs(
    `Compte-rendu déposé par ${nomsFinal} — « ${cours.titre} »`,
    `/prof/comptes-rendus/${compteRendu.id}`,
    cours.matiere
  );

  return compteRendu;
}

/** Note en étoiles (0-5) donnée par le prof à un dépôt précis. */
export async function noterCompteRendu(id: string, noteEtoiles: number) {
  if (!Number.isInteger(noteEtoiles) || noteEtoiles < 0 || noteEtoiles > NOTE_ETOILES_MAX) {
    throw new CompteRenduError(`La note doit être un entier entre 0 et ${NOTE_ETOILES_MAX}.`);
  }

  const compteRendu = await prisma.compteRendu.update({
    where: { id },
    data: { noteEtoiles },
    include: {
      cours: { select: { titre: true, matiere: true } },
      membres: { select: { eleveId: true } },
    },
  });

  const destinataires = [
    ...(compteRendu.eleveId ? [compteRendu.eleveId] : []),
    ...compteRendu.membres.map((m) => m.eleveId),
  ];
  await Promise.all(
    destinataires.map((eleveId) =>
      notifierEleve(
        eleveId,
        `Ton compte-rendu « ${compteRendu.cours.titre} » a été noté : ${noteEtoiles}/${NOTE_ETOILES_MAX}`,
        undefined,
        compteRendu.cours.matiere,
        "NOTE"
      )
    )
  );

  return compteRendu;
}

/** Note en étoiles (0-5) donnée par le prof à un coéquipier précis d'un dépôt de groupe. */
export async function noterMembreCompteRendu(compteRenduId: string, eleveId: string, noteEtoiles: number) {
  if (!Number.isInteger(noteEtoiles) || noteEtoiles < 0 || noteEtoiles > NOTE_ETOILES_MAX) {
    throw new CompteRenduError(`La note doit être un entier entre 0 et ${NOTE_ETOILES_MAX}.`);
  }

  const membre = await prisma.membreCompteRendu.update({
    where: { compteRenduId_eleveId: { compteRenduId, eleveId } },
    data: { etoiles: noteEtoiles },
    include: { compteRendu: { select: { cours: { select: { titre: true, matiere: true } } } } },
  });

  await notifierEleve(
    eleveId,
    `Ton compte-rendu « ${membre.compteRendu.cours.titre} » a été noté : ${noteEtoiles}/${NOTE_ETOILES_MAX}`,
    undefined,
    membre.compteRendu.cours.matiere,
    "NOTE"
  );

  return membre;
}

export async function obtenirCompteRendu(id: string) {
  return prisma.compteRendu.findUnique({
    where: { id },
    include: {
      cours: { select: { titre: true, matiere: true, niveau: true } },
      classe: { select: { nom: true } },
      eleve: { select: { nom: true, prenom: true } },
      membres: { include: { eleve: { select: { nom: true, prenom: true } } } },
    },
  });
}

export type TriComptesRendus = "date" | "cours";

export type FiltresComptesRendus = {
  tri?: TriComptesRendus;
  matiere?: Matiere;
  classeId?: string;
  // true → uniquement les dépôts de la "Classe Démo" (compte prof démo) ;
  // false → tous les vrais dépôts, jamais ceux de la démo. Un dépôt fait
  // hors connexion (classeId null) n'appartient à aucune classe : on le
  // garde côté "vrai" (comportement historique, avant l'existence de la
  // démo) mais jamais côté démo. Voir prisma/seed-demo.ts.
  estDemo?: boolean;
  // Restriction aux classes confiées à un COLLEGUE (exclut aussi les dépôts
  // hors connexion, sans classe). undefined = aucune restriction.
  classeIds?: string[];
};

function filtreClasseDemo(estDemo: boolean | undefined) {
  if (estDemo === undefined) return {};
  return estDemo
    ? { classe: { estDemo: true } }
    : { OR: [{ classeId: null }, { classe: { estDemo: false } }] };
}

export async function listerComptesRendus({
  tri = "date",
  matiere,
  classeId,
  estDemo,
  classeIds,
}: FiltresComptesRendus = {}) {
  return prisma.compteRendu.findMany({
    where: {
      ...(matiere ? { cours: { matiere } } : {}),
      ...(classeId ? { classeId } : {}),
      ...(classeIds ? { classeId: classeId ? { in: classeIds.filter((c) => c === classeId) } : { in: classeIds } } : {}),
      ...filtreClasseDemo(estDemo),
    },
    include: {
      cours: { select: { titre: true, matiere: true, niveau: true } },
      classe: { select: { nom: true } },
      eleve: { select: { nom: true, prenom: true } },
      membres: { include: { eleve: { select: { nom: true, prenom: true } } } },
    },
    orderBy: tri === "cours" ? { cours: { titre: "asc" } } : { dateDepot: "desc" },
  });
}

export async function compterComptesRendus(estDemo?: boolean, classeIds?: string[] | null) {
  return prisma.compteRendu.count({
    where: {
      ...filtreClasseDemo(estDemo),
      ...(classeIds ? { classeId: { in: classeIds } } : {}),
    },
  });
}

/** Classes ayant au moins un compte-rendu — pour ne proposer que des filtres utiles. */
export async function listerClassesAvecComptesRendus(estDemo?: boolean, classeIds?: string[]) {
  const classes = await prisma.classe.findMany({
    where: {
      comptesRendus: { some: {} },
      ...(classeIds ? { id: { in: classeIds } } : {}),
      ...(estDemo === undefined ? {} : { estDemo }),
    },
    select: { id: true, nom: true, niveau: true },
    orderBy: { nom: "asc" },
  });
  return classes;
}

/**
 * Supprime un dépôt d'élève. `MembreCompteRendu` part en cascade (voir le
 * schéma) et aucun fichier n'est stocké pour un compte-rendu — le travail
 * est du texte dans la colonne `travail`. Rien d'autre à nettoyer.
 *
 * À savoir : si le dépôt était noté, sa note disparaît de la moyenne du
 * critère « comptes-rendus » de la note orale (voir lib/suivi-oral.ts).
 */
export async function supprimerCompteRendu(id: string) {
  const compteRendu = await prisma.compteRendu.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!compteRendu) throw new CompteRenduError("Compte-rendu introuvable.");

  await prisma.compteRendu.delete({ where: { id } });
}
