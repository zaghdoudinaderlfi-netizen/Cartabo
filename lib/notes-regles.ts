// Règles de la saisie des notes. Module pur, sans base de données : testé dans
// tests/notes-regles.test.ts et appelé par lib/notes.ts.
//
// Aucune moyenne n'est calculée ici : les règles de calcul (poids des devoirs,
// moyenne annuelle, rang, mentions) viendront de bulletins réels.

// Codes d'erreur traduits par les Server Actions (messages « notes.erreurs »).
export type ErreurNotes =
  | "acces"
  | "formulaire"
  | "introuvable"
  | "dateInvalide"
  | "dateHorsPeriode"
  | "periodeCloturee"
  | "titreObligatoire"
  | "titreTropLong"
  | "baremeInvalide"
  | "noteInvalide"
  | "noteAuDessusDuBareme"
  | "eleveHorsClasse";

export const LONGUEUR_MAX_TITRE = 80;
export const BAREME_PAR_DEFAUT = 20;
export const BAREME_MAX = 100;

export type LigneNote = { eleveId: string; valeur: number | null; absent: boolean };

export function nettoyerTitre(valeur: unknown): { titre: string } | { erreur: ErreurNotes } {
  const titre = typeof valeur === "string" ? valeur.trim().replace(/\s+/g, " ") : "";
  if (!titre) return { erreur: "titreObligatoire" };
  if (titre.length > LONGUEUR_MAX_TITRE) return { erreur: "titreTropLong" };
  return { titre };
}

/** Nombre saisi avec une virgule ou un point, deux décimales au plus. */
function parserNombre(valeur: string): number | null {
  const texte = valeur.trim().replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(texte)) return null;
  return Number(texte);
}

/** Note maximale d'une évaluation : un nombre de 1 à 100 (20 si le champ est vide). */
export function parserBareme(valeur: unknown): number | null {
  if (typeof valeur !== "string" || !valeur.trim()) return BAREME_PAR_DEFAUT;
  const bareme = parserNombre(valeur);
  return bareme !== null && bareme >= 1 && bareme <= BAREME_MAX ? bareme : null;
}

/**
 * Note saisie pour un élève. Champ vide : pas de note (`null`). Sinon un nombre
 * de 0 au barème.
 */
export function parserNote(valeur: unknown, bareme: number): { valeur: number | null } | { erreur: ErreurNotes } {
  if (typeof valeur !== "string" || !valeur.trim()) return { valeur: null };
  const note = parserNombre(valeur);
  if (note === null) return { erreur: "noteInvalide" };
  if (note > bareme) return { erreur: "noteAuDessusDuBareme" };
  return { valeur: note };
}

/**
 * Lignes d'une feuille de notes : champs « note-<id> » (nombre) et
 * « absent-<id> » (case cochée). Un élève absent n'a pas de note ; un élève
 * de la feuille sans note ni absence va dans `vides` (sa note est à retirer).
 */
export function lireFeuilleDeNotes(
  champs: Iterable<[string, unknown]>,
  bareme: number
): { lignes: LigneNote[]; vides: string[] } | { erreur: ErreurNotes } {
  const saisies = new Map<string, unknown>();
  const absents = new Set<string>();
  for (const [nom, valeur] of champs) {
    if (nom.startsWith("note-") && nom.length > 5) saisies.set(nom.slice(5), valeur);
    if (nom.startsWith("absent-") && nom.length > 7) absents.add(nom.slice(7));
  }

  const lignes: LigneNote[] = [];
  const vides: string[] = [];
  for (const eleveId of new Set([...saisies.keys(), ...absents])) {
    if (absents.has(eleveId)) {
      lignes.push({ eleveId, valeur: null, absent: true });
      continue;
    }
    const note = parserNote(saisies.get(eleveId), bareme);
    if ("erreur" in note) return note;
    if (note.valeur !== null) lignes.push({ eleveId, valeur: note.valeur, absent: false });
    else vides.push(eleveId);
  }
  return { lignes, vides };
}

type PeriodeDatee = { id: string; dateDebut: Date; dateFin: Date; cloturee: boolean };

/** Trimestre qui contient la date ; une évaluation ne se place pas pendant les vacances. */
export function periodeDeLaDate<P extends PeriodeDatee>(date: Date, periodes: P[]): P | null {
  return periodes.find((p) => date >= p.dateDebut && date <= p.dateFin) ?? null;
}

/** « 12,5 » en français comme en arabe (chiffres latins, comme en Tunisie). */
export function formaterNote(valeur: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(valeur);
}
