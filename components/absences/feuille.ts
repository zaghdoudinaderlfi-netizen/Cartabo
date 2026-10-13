import { estAnniversaire, type TypeMarque, type TypeRemarque } from "@/lib/absences-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import type { EleveDeLaFeuille, SaisieAppel } from "./tableau-appel";

type Eleve = { id: string; nom: string; prenom: string | null; nomAr: string | null; prenomAr: string | null; delegue: boolean; dateNaissance: Date | null };
type Appel = { absences: { eleveId: string; type: TypeMarque; minutes: number | null }[]; remarques: { eleveId: string; type: TypeRemarque; texte: string }[] } | null;

/** Ce que le tableau d'appel affiche : les élèves (délégué, anniversaire à la date du cours) et ce qui est déjà noté. */
export function enFeuille(langue: string, date: Date, eleves: Eleve[], appel: Appel): { eleves: EleveDeLaFeuille[]; saisie: Record<string, SaisieAppel> } {
  const saisie: Record<string, SaisieAppel> = {};
  for (const a of appel?.absences ?? []) saisie[a.eleveId] = { marque: a.type, minutes: a.minutes };
  for (const r of appel?.remarques ?? []) (saisie[r.eleveId] ??= {}).remarques = { ...saisie[r.eleveId].remarques, [r.type]: r.texte };
  return {
    eleves: eleves.map((e) => ({ id: e.id, nom: nomCompletLocalise(langue, e), delegue: e.delegue, anniversaire: estAnniversaire(e.dateNaissance, date) })),
    saisie,
  };
}
