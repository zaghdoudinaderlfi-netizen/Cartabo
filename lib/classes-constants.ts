import type { Matiere, Niveau } from "@prisma/client";

// Constantes pures liées aux classes, sans dépendance à Prisma/Supabase.
// Ce module peut être importé aussi bien par des composants serveur que client.

export const NIVEAU_LABELS: Record<Niveau, string> = {
  TROISIEME: "3ème",
  SECONDE: "2nde",
  PREMIERE: "1ère",
};

export const MATIERE_LABELS: Record<Matiere, string> = {
  TECHNOLOGIE: "Technologie",
  SNT: "SNT",
  NSI: "NSI",
};

// Matière principale associée à chaque niveau (convention pédagogique).
// Utilisé pour filtrer les classes par onglet matière dans le tableau de bord.
export const NIVEAU_PAR_MATIERE: Record<string, Niveau> = {
  TECHNOLOGIE: "TROISIEME",
  SNT: "SECONDE",
  NSI: "PREMIERE",
};

// Inverse de NIVEAU_PAR_MATIERE : la matière d'un élève se déduit du niveau
// de sa classe. Sert à borner tout ce qu'un élève peut voir (cours, quiz,
// devoirs, notifications) à sa propre section, même si un contenu est
// mal étiqueté côté prof (matiere ne correspondant pas à son niveau).
export const MATIERE_PAR_NIVEAU: Record<Niveau, Matiere> = {
  TROISIEME: "TECHNOLOGIE",
  SECONDE: "SNT",
  PREMIERE: "NSI",
};

export const MATIERES_VALIDES = new Set<string>(["TECHNOLOGIE", "SNT", "NSI"]);

export function estMatiereValide(m: string | null | undefined): m is Matiere {
  return !!m && MATIERES_VALIDES.has(m);
}

const ORDRE_NIVEAU: Record<Niveau, number> = { TROISIEME: 0, SECONDE: 1, PREMIERE: 2 };

// Division à laquelle appartient une classe, déduite de son nom : les
// demi-groupes « 2nd E groupe 1 » et « 2nd E groupe 2 » tombent tous deux
// dans « 2nde E ». Tolère les graphies saisies à la main (« 3 ème B »,
// « 3eme C », « 2 B groupe 1 »). Le chiffre du nom l'emporte sur le niveau
// enregistré, pour qu'une classe créée avec le mauvais niveau reste rangée
// avec sa division. Les classes de 1ère numérotées (« NSI 4 », « NSI-2 »)
// restent séparées ; les classes de test ou de démo, et les classes
// de 1ère sans numéro (« nsi », « classe NSI »), sont mises à part en fin
// de liste ; tout autre nom non reconnu forme sa propre division.
export const DIVISION_TESTS = "Tests et démo";

export function divisionClasse(nom: string, niveau: Niveau): { cle: string; ordre: number } {
  const propre = nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s*[-–]?\s*(demi[- ]?)?groupe\s*\d+\s*$/, "")
    .trim();
  if (/\b(test|demo|demonstration)\b/.test(propre) || (niveau === "PREMIERE" && !/\d/.test(propre))) {
    return { cle: DIVISION_TESTS, ordre: 99 };
  }
  const m = propre.match(/^([23])\s*(?:e|eme|nde?|nd)?\s*([a-z])$/);
  if (m) {
    const niv: Niveau = m[1] === "3" ? "TROISIEME" : "SECONDE";
    return { cle: `${NIVEAU_LABELS[niv]} ${m[2].toUpperCase()}`, ordre: ORDRE_NIVEAU[niv] };
  }
  return { cle: nom.trim(), ordre: ORDRE_NIVEAU[niveau] };
}

// Regroupe des classes par division, triées par niveau puis par nom.
export function regrouperParDivision<T extends { nom: string; niveau: Niveau }>(classes: T[]) {
  const groupes = new Map<string, { cle: string; ordre: number; classes: T[] }>();
  for (const classe of classes) {
    const { cle, ordre } = divisionClasse(classe.nom, classe.niveau);
    const groupe = groupes.get(cle) ?? { cle, ordre, classes: [] };
    groupe.classes.push(classe);
    groupes.set(cle, groupe);
  }
  const comparer = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true });
  return [...groupes.values()]
    .map((g) => ({ ...g, classes: g.classes.sort((a, b) => comparer(a.nom, b.nom)) }))
    .sort((a, b) => a.ordre - b.ordre || comparer(a.cle, b.cle));
}
