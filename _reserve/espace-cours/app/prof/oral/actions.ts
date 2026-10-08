"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import {
  EvaluationOraleError,
  enregistrerEvaluation,
  listerDepotsProjet,
  listerElevesAvecEvaluation,
} from "@/lib/evaluation-orale";
import { TAILLE_MAX_GROUPE, obtenirGrille } from "@/lib/grilles-oral";

export async function enregistrerEvaluationOraleAction(
  _prevState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const acces = await accesProfOuCollegue();
  if (!acces) return "Accès réservé aux professeurs.";
  const session = await auth();
  if (session?.user?.isDemo) return "Action désactivée en mode démo.";

  const grilleId = formData.get("grille");
  const eleveIds = [...new Set(formData.getAll("eleveId"))];
  const commentaire = formData.get("commentaire");
  const brouillon = formData.get("brouillon") === "1";
  if (typeof grilleId !== "string" || eleveIds.some((id) => typeof id !== "string")) return "Formulaire invalide.";
  if (eleveIds.length === 0 || eleveIds.length > TAILLE_MAX_GROUPE) {
    return `Choisis entre 1 et ${TAILLE_MAX_GROUPE} élèves.`;
  }

  const grille = obtenirGrille(grilleId);
  if (!grille) return "Grille inconnue.";

  // On vérifie la classe RÉELLE de chaque élève, pas une valeur du formulaire.
  const eleves = await prisma.user.findMany({
    where: { id: { in: eleveIds as string[] }, role: "ELEVE" },
    select: { id: true, nom: true, prenom: true, classeId: true },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
  });
  if (eleves.length !== eleveIds.length || eleves.some((e) => !peutAccederClasse(acces, e.classeId))) {
    return "Accès refusé à un des élèves.";
  }

  const niveaux: Record<string, number> = {};
  for (const c of grille.criteres) {
    const valeur = formData.get(`niveau-${c.id}`);
    niveaux[c.id] = typeof valeur === "string" ? Number.parseInt(valeur, 10) : NaN;
  }

  try {
    // Grille commune pour tout le groupe ; chaque élève peut avoir des
    // ajustements sur certains critères (`ajust-<eleve>-<critère>`) et un
    // commentaire personnel, ajouté après le commentaire commun. Chacun
    // reçoit sa propre évaluation, visible dans ses notes.
    for (const eleve of eleves) {
      const niveauxEleve = { ...niveaux };
      for (const c of grille.criteres) {
        const ajust = formData.get(`ajust-${eleve.id}-${c.id}`);
        if (typeof ajust === "string" && ajust !== "") niveauxEleve[c.id] = Number.parseInt(ajust, 10);
      }
      const perso = formData.get(`commentaire-${eleve.id}`);
      const commentaireEleve = [commentaire, perso]
        .map((t) => (typeof t === "string" ? t.trim() : ""))
        .filter(Boolean)
        .join("\n\n");
      await enregistrerEvaluation({
        grilleId,
        eleveId: eleve.id,
        classeId: eleve.classeId,
        niveaux: niveauxEleve,
        commentaire: commentaireEleve || null,
        brouillon,
      });
    }
  } catch (error) {
    if (error instanceof EvaluationOraleError) return error.message;
    throw error;
  }

  revalidatePath("/prof/oral");
  revalidatePath("/eleve/notes");

  const classeId = eleves[0].classeId;
  const liste = `/prof/oral?grille=${grilleId}&classe=${classeId ?? ""}`;
  if (!brouillon && formData.get("suivant") === "1" && classeId) {
    // Enchaîner sur le prochain élève pas encore noté (ordre alphabétique,
    // après le dernier élève du groupe).
    const tous = await listerElevesAvecEvaluation(classeId, grilleId);
    const index = Math.max(...eleves.map((e) => tous.findIndex((t) => t.id === e.id)));
    const suivant = [...tous.slice(index + 1), ...tous.slice(0, index)].find(
      (e) => e.evaluationsOrales.length === 0,
    );
    if (suivant) {
      // S'il a déposé le projet en groupe, on ouvre la grille de tout son groupe.
      const depot = (await listerDepotsProjet(grille, [suivant.id])).get(suivant.id);
      const idsClasse = new Set(tous.map((t) => t.id));
      const groupe = (depot?.eleveIds ?? [suivant.id]).filter((id) => idsClasse.has(id)).slice(0, TAILLE_MAX_GROUPE);
      if (!groupe.includes(suivant.id)) groupe.splice(0, 1, suivant.id);
      redirect(`/prof/oral/noter?grille=${grilleId}&${groupe.map((id) => `eleve=${id}`).join("&")}`);
    }
  }
  redirect(liste);
}
