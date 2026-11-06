import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { estQuestionEnDirect } from "./direct-projection";
import { userIdDe } from "./livekit-regles";
import { suiviDuCours } from "./direct";
import { coursEnLecture } from "./studio/cours";
import { corriger, mediasDuContenu, pourEleve } from "./studio/blocs/registre";
import { adressesDesMedias } from "./studio/medias-serveur";
import { lireContenu, type ContenuCours } from "./studio/types";

// Classe virtuelle, phase 3 : un cours du studio projeté pendant le direct.
// Le serveur vérifie que le cours en direct est bien celui de l'enseignant et
// en cours, et que le cours du studio lui est lisible (le sien, co-édité ou
// partagé). Il rend deux versions : la complète pour l'écran du prof, et celle
// des élèves, SANS les bonnes réponses (pourEleve) ; le prof la leur envoie
// par la salle (seuls les participants munis d'un jeton la reçoivent).

/** Les cours du studio que l'enseignant peut projeter : les siens et ceux co-édités, non archivés, les plus récents d'abord. */
export async function coursProjetables(etablissementId: string, enseignantId: string) {
  return prisma.cours.findMany({
    where: { etablissementId, statut: { not: "ARCHIVE" }, OR: [{ enseignantId }, { coEditeurs: { some: { enseignantId } } }] },
    orderBy: { updatedAt: "desc" },
    take: 60,
    select: { id: true, titre: true, titreAr: true, matiere: { select: { nom: true, nomAr: true } } },
  });
}

export type CoursProjete = { id: string; titre: string; titreAr: string | null; contenu: ContenuCours; contenuEleves: ContenuCours; medias: Record<string, string> };

/** Le cours du studio à projeter dans un cours en direct de l'enseignant. Null si l'un ou l'autre n'est pas à lui, ou si le direct est terminé. */
export async function coursPourLeDirect(etablissementId: string, enseignantId: string, coursEnDirectId: string, coursStudioId: string): Promise<CoursProjete | null> {
  const suivi = await suiviDuCours(etablissementId, enseignantId, coursEnDirectId);
  if (!suivi?.etat.enCours) return null;
  const cours = await coursEnLecture(etablissementId, enseignantId, coursStudioId);
  if (!cours) return null;
  return {
    id: cours.id,
    titre: cours.titre,
    titreAr: cours.titreAr,
    contenu: cours.contenu,
    contenuEleves: pourEleve(cours.contenu),
    // Adresses signées des images et fichiers : valables le temps du cours.
    medias: await adressesDesMedias(etablissementId, mediasDuContenu(cours.contenu), 3 * 3600),
  };
}

/**
 * Enregistre les réponses à une question fermée par le prof : seulement dans
 * SON cours en direct en cours, pour un bloc question du cours projeté, et
 * pour les élèves actifs de la classe. Une réponse mal formée est ignorée.
 * Rend le nombre de réponses enregistrées ; null si l'appel n'est pas permis.
 */
export async function enregistrerReponsesDirect(
  etablissementId: string,
  enseignantId: string,
  e: { coursEnDirectId: string; coursStudioId: string; blocId: string; reponses: Record<string, unknown> }
): Promise<number | null> {
  const suivi = await suiviDuCours(etablissementId, enseignantId, e.coursEnDirectId);
  if (!suivi?.etat.enCours) return null;
  const cours = await coursEnLecture(etablissementId, enseignantId, e.coursStudioId);
  const bloc = cours?.contenu.find((b) => b.id === e.blocId);
  if (!bloc || !estQuestionEnDirect(bloc)) return null;
  const classe = new Set(suivi.eleves.map((x) => x.id));
  const lignes = Object.entries(e.reponses)
    .slice(0, 200)
    .flatMap(([identite, reponse]) => {
      if (!identite.startsWith("eleve-")) return [];
      const eleveId = userIdDe(identite);
      const correction = corriger(bloc, reponse);
      return classe.has(eleveId) && correction ? [{ eleveId, reponse, juste: correction.points === correction.sur }] : [];
    });
  await prisma.$transaction(
    lignes.map((l) =>
      prisma.reponseDirect.upsert({
        where: { coursEnDirectId_blocId_eleveId: { coursEnDirectId: e.coursEnDirectId, blocId: e.blocId, eleveId: l.eleveId } },
        create: { etablissementId, coursEnDirectId: e.coursEnDirectId, coursStudioId: e.coursStudioId, blocId: e.blocId, eleveId: l.eleveId, reponse: l.reponse as Prisma.InputJsonValue, juste: l.juste },
        update: { reponse: l.reponse as Prisma.InputJsonValue, juste: l.juste, coursStudioId: e.coursStudioId },
      })
    )
  );
  return lignes.length;
}

/** Bilan des questions d'un cours en direct de l'enseignant : pour chacune, l'énoncé, les réponses justes et reçues. */
export async function resultatsDuDirect(etablissementId: string, enseignantId: string, coursEnDirectId: string) {
  const suivi = await suiviDuCours(etablissementId, enseignantId, coursEnDirectId);
  if (!suivi) return null;
  const reponses = await prisma.reponseDirect.findMany({
    where: { etablissementId, coursEnDirectId },
    orderBy: { createdAt: "asc" },
    select: { blocId: true, juste: true, coursStudio: { select: { contenu: true } } },
  });
  const parBloc = new Map<string, { enonce: string; justes: number; total: number }>();
  for (const r of reponses) {
    const ligne = parBloc.get(r.blocId) ?? { enonce: enonceDe(r.coursStudio?.contenu, r.blocId), justes: 0, total: 0 };
    ligne.total++;
    if (r.juste) ligne.justes++;
    parBloc.set(r.blocId, ligne);
  }
  return [...parBloc.entries()].map(([blocId, l]) => ({ blocId, ...l }));
}

/** L'énoncé d'une question (QCM : la question ; vrai / faux : l'affirmation), lu dans le contenu du cours. */
function enonceDe(contenu: unknown, blocId: string): string {
  const bloc = lireContenu(contenu).find((b) => b.id === blocId);
  const texte = bloc?.props.question ?? bloc?.props.affirmation;
  return typeof texte === "string" ? texte.slice(0, 200) : "";
}
