import "server-only";
import { prisma } from "./prisma";
import { suiviDuCours } from "./direct";
import { coursEnLecture } from "./studio/cours";
import { mediasDuContenu, pourEleve } from "./studio/blocs/registre";
import { adressesDesMedias } from "./studio/medias-serveur";
import type { ContenuCours } from "./studio/types";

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
