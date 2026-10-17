import { z } from "zod";

// Bloc Python (moteur Skulpt, dans le navigateur) : un code de départ, et des
// tests définis par l'enseignant — une entrée et la sortie attendue, ou une
// assertion sur une fonction (« carre(3) == 9 »).
//
// Les tests tournent dans le navigateur de l'élève : leur énoncé (entrées et
// sorties attendues) lui est visible, et le score enregistré est celui que son
// navigateur a calculé. L'enseignant relit le code dans la copie.
export const CODE_MAX = 20_000;
export const TESTS_MAX = 20;

const test = z.object({
  id: z.string().regex(/^[a-z0-9]{1,8}$/),
  sorte: z.enum(["sortie", "assertion"]),
  /** Lignes données à input(), une par ligne (si le programme en demande). */
  entree: z.string().max(2000),
  /** sortie : ce que le programme doit afficher. assertion : l'expression qui doit être vraie. */
  attendu: z.string().max(2000),
});
export type TestPython = z.infer<typeof test>;

export const schema = z.object({
  consigne: z.string().max(2000),
  code: z.string().max(CODE_MAX),
  tests: z.array(test).max(TESTS_MAX),
  /** Durée maximale d'une exécution, en secondes (boucle infinie interrompue). */
  dureeMax: z.number().int().min(1).max(60),
  /** Zone de dessin turtle. */
  turtle: z.boolean(),
});
export type PropsPython = z.infer<typeof schema>;

export const schemaReponse = z.object({
  code: z.string().max(CODE_MAX),
  /** Dernier passage des tests dans le navigateur de l'élève. */
  tests: z.object({ reussis: z.number().int().min(0).max(TESTS_MAX), total: z.number().int().min(0).max(TESTS_MAX) }).nullable(),
});
export type ReponsePython = z.infer<typeof schemaReponse>;

export const defaut = (): PropsPython => ({ consigne: "", code: 'nom = input("Ton prénom ? ")\nprint("Bonjour", nom)\n', tests: [], dureeMax: 10, turtle: false });

export const verifier = (p: PropsPython) => (p.consigne.trim() || p.code.trim() ? null : "vide");

/** Sortie comparable : fins de ligne unifiées, espaces de fin de ligne et lignes vides finales retirés. */
export const normaliserSortie = (s: string) => s.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/\n+$/, "");

/** Le programme lancé pour un test « assertion » : le code de l'élève, puis l'assertion. */
export const programmeAssertion = (code: string, expression: string) => `${code}\n\nif not (${expression.replace(/\n/g, " ")}):\n    raise AssertionError("${expression.replace(/["\\\n]/g, " ").slice(0, 200)}")\n`;
