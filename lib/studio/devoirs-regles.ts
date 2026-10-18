// Règles des devoirs du studio (cours donnés à une classe, copies des élèves),
// sans base de données. Testées dans tests/studio-devoirs.test.ts.
import { z } from "zod";
import { attendUneReponse, corriger, definition } from "./blocs/registre";
import { CORRECTIONS, MODES_DEVOIR, type ContenuCours, type ReglagesDevoir } from "./types";

/** Tiers-temps : la durée d'un devoir minuté est multipliée par 1,33 (4/3). */
export const FACTEUR_TIERS_TEMPS = 4 / 3;
/** Marge accordée après la fin d'un devoir minuté (réseau lent, dernier enregistrement). */
export const MARGE_MS = 30_000;
export const CLASSES_MAX_PAR_ENVOI = 30;

// Formulaire « Donner à une classe ».
export const schemaDonnerCours = z
  .object({
    coursId: z.string().min(1).max(64),
    classeIds: z.array(z.string().min(1).max(64)).min(1).max(CLASSES_MAX_PAR_ENVOI),
    mode: z.enum(MODES_DEVOIR),
    correction: z.enum(CORRECTIONS),
    ouvertLe: z.string().datetime(),
    dateLimite: z.string().datetime().nullable(),
    dureeMinutes: z.number().int().min(1).max(600).nullable(),
  })
  .refine((d) => !d.dateLimite || new Date(d.dateLimite) > new Date(d.ouvertLe), { message: "dateLimite" });
export type DonnerCours = z.infer<typeof schemaDonnerCours>;

export function reglagesDuFormulaire(d: DonnerCours): ReglagesDevoir {
  return { mode: d.mode, correction: d.correction, ...(d.mode === "devoir" && d.dureeMinutes ? { dureeMinutes: d.dureeMinutes } : {}) };
}

export type EtatDevoir = "aVenir" | "ouvert" | "ferme";

export function etatDevoir(devoir: { ouvertLe: Date; dateLimite: Date | null }, maintenant: Date): EtatDevoir {
  if (maintenant < devoir.ouvertLe) return "aVenir";
  if (devoir.dateLimite && maintenant > devoir.dateLimite) return "ferme";
  return "ouvert";
}

/** Fin d'un devoir minuté pour cet élève (début : ouverture de sa copie), ou null s'il n'est pas minuté. */
export function finDuMinutage(debut: Date, dureeMinutes: number | undefined, tiersTemps: boolean): Date | null {
  if (!dureeMinutes) return null;
  return new Date(debut.getTime() + Math.round(dureeMinutes * (tiersTemps ? FACTEUR_TIERS_TEMPS : 1) * 60_000));
}

/** L'élève peut-il encore modifier ses réponses ? */
export function peutRepondre(p: { statut: "EN_COURS" | "RENDUE" | "CORRIGEE"; mode: ReglagesDevoir["mode"]; etat: EtatDevoir; finMinutage: Date | null; maintenant: Date }): boolean {
  if (p.mode !== "devoir" || p.statut !== "EN_COURS" || p.etat !== "ouvert") return false;
  return !p.finMinutage || p.maintenant.getTime() <= p.finMinutage.getTime() + MARGE_MS;
}

/** L'élève voit-il la correction (bonnes réponses, explications) ? */
export function correctionVisible(correction: ReglagesDevoir["correction"], statut: "EN_COURS" | "RENDUE" | "CORRIGEE"): boolean {
  if (correction === "jamais") return false;
  if (correction === "apres_rendu") return statut !== "EN_COURS";
  return statut === "CORRIGEE";
}

export const schemaReponses = z.record(z.string().max(64), z.unknown()).refine((r) => Object.keys(r).length <= 400);
export type Reponses = Record<string, unknown>;

/** Lit les réponses en base ou reçues : seuls les blocs du contenu qui attendent une réponse, et des réponses bien formées. */
export function validerReponses(contenu: ContenuCours, valeur: unknown): Reponses {
  const lecture = schemaReponses.safeParse(valeur ?? {});
  if (!lecture.success) return {};
  const valides: Reponses = {};
  for (const bloc of contenu) {
    if (!(bloc.id in lecture.data)) continue;
    const schema = definition(bloc.type)?.schemaReponse;
    if (!schema) continue;
    const r = schema.safeParse(lecture.data[bloc.id]);
    if (r.success) valides[bloc.id] = r.data;
  }
  return valides;
}

/** Une réponse est-elle donnée (pas vide) ? */
export function reponseDonnee(r: unknown): boolean {
  if (!r || typeof r !== "object") return false;
  const v = r as Record<string, unknown>;
  if (Array.isArray(v.choisis)) return v.choisis.length > 0;
  if (Array.isArray(v.trous)) return v.trous.some((t) => typeof t === "string" && t.trim() !== "");
  if (typeof v.texte === "string") return v.texte.trim() !== "";
  if (Array.isArray(v.fichiers)) return v.fichiers.length > 0;
  if (typeof v.valeur === "boolean") return true;
  if (typeof v.score === "number") return true;
  if (typeof v.code === "string") return v.tests != null;
  if (Array.isArray(v.ordre)) return v.ordre.length > 0;
  for (const cle of ["liens", "etiquettes"]) if (v[cle] && typeof v[cle] === "object" && Object.values(v[cle] as object).some((x) => typeof x === "string" && x !== "")) return true;
  if (v.exercices && typeof v.exercices === "object") return Object.values(v.exercices as Record<string, unknown>).some((x) => typeof x === "string" && x.trim() !== "");
  if (v.champs && typeof v.champs === "object") return Object.values(v.champs as Record<string, unknown>).some((x) => x === true || (typeof x === "string" && x.trim() !== ""));
  return false;
}

/** Blocs à réponse : combien, et combien de réponses données. */
export function progression(contenu: ContenuCours, reponses: Reponses): { faites: number; total: number } {
  const blocs = contenu.filter((b) => attendUneReponse(b.type));
  return { faites: blocs.filter((b) => reponseDonnee(reponses[b.id])).length, total: blocs.length };
}

export type NoteBloc = { blocId: string; points: number | null; sur: number };

/**
 * Note préremplie : points de la correction automatique ; un bloc corrigé par
 * l'enseignant (réponse libre, dépôt) compte pour son barème, avec 0 point en
 * attendant sa correction.
 */
export function noteAutomatique(contenu: ContenuCours, reponses: Reponses): { points: number; sur: number; blocs: NoteBloc[] } {
  const blocs: NoteBloc[] = [];
  for (const bloc of contenu) {
    if (!attendUneReponse(bloc.type)) continue;
    const auto = definition(bloc.type)?.grade ? corriger(bloc, reponses[bloc.id] ?? vide(bloc.type)) : null;
    if (auto) blocs.push({ blocId: bloc.id, points: auto.points, sur: auto.sur });
    else {
      const bareme = typeof bloc.props.bareme === "number" ? bloc.props.bareme : 0;
      if (bareme > 0) blocs.push({ blocId: bloc.id, points: null, sur: bareme });
    }
  }
  return { points: blocs.reduce((s, b) => s + (b.points ?? 0), 0), sur: blocs.reduce((s, b) => s + b.sur, 0), blocs };
}

/** Réponse vide d'un outil corrigé automatiquement (un bloc sans réponse vaut 0). */
function vide(type: string): unknown {
  return type === "qcm" ? { choisis: [] } : type === "trous" ? { trous: [] } : type === "document" ? { champs: {} } : type === "vrai-faux" ? { valeur: null, justification: "" } : type === "association" ? { liens: {} } : type === "ordre" ? { ordre: [] } : type === "image-legendee" ? { etiquettes: {} } : type === "python" ? { code: "", tests: null } : {};
}

// Correction par l'enseignant.
export const schemaCorrection = z.object({
  copieId: z.string().min(1).max(64),
  note: z.number().min(0).max(1000).nullable(),
  noteMax: z.number().min(1).max(1000).nullable(),
  commentaire: z.string().max(4000),
  rendre: z.boolean(),
});
