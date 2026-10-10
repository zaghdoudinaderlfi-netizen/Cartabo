import { nomLocalise, isoler } from "@/i18n/config";
import { teinteDe } from "@/lib/edt-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import type { CaseEdt } from "./grille-edt";

type Creneau = {
  id: string;
  jour: number;
  heure: number;
  duree: number;
  salle: string;
  enseignement: {
    classe: { id: string; nom: string };
    matiere: { id: string; nom: string; nomAr: string | null };
    enseignant: { nom: string; prenom: string | null; nomAr: string | null; prenomAr: string | null };
  };
};

/**
 * Un créneau devient une case de la grille : la matière en titre, et dessous
 * l'enseignant (vue d'une classe) ou la classe (vue d'un enseignant).
 */
export function enCase(langue: string, c: Creneau, vue: "classe" | "enseignant"): CaseEdt {
  return {
    id: c.id,
    jour: c.jour,
    heure: c.heure,
    duree: c.duree,
    salle: c.salle,
    teinte: teinteDe(c.enseignement.matiere.id),
    titre: nomLocalise(langue, c.enseignement.matiere),
    sousTitre: vue === "classe" ? nomCompletLocalise(langue, c.enseignement.enseignant) : isoler(c.enseignement.classe.nom),
  };
}
