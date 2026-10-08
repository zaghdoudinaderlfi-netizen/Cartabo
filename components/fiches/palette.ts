import type { Matiere } from "@prisma/client";

// Une couleur par notion : l'élève associe chaque notion à une couleur, ce
// qui aide à la mémorisation (et à se repérer dans la page). Classes écrites
// en entier pour que Tailwind les détecte.
export type CouleurNotion = {
  bord: string;
  pastille: string;
  titre: string;
  surligne: string;
  tete: string;
  puce: string;
  chip: string;
  carte: string;
};

export const PALETTE: CouleurNotion[] = [
  {
    bord: "border-l-violet-500",
    pastille: "bg-violet-500/15 ring-violet-500/40",
    titre: "text-violet-600 dark:text-violet-300",
    surligne: "bg-violet-500/15",
    tete: "bg-violet-500/15 text-violet-800 dark:text-violet-200",
    puce: "marker:text-violet-500",
    chip: "border-violet-500/40 bg-violet-500/10 text-violet-700 hover:bg-violet-500/20 dark:text-violet-200",
    carte: "from-violet-500/25 to-violet-500/5 border-violet-500/40",
  },
  {
    bord: "border-l-sky-500",
    pastille: "bg-sky-500/15 ring-sky-500/40",
    titre: "text-sky-600 dark:text-sky-300",
    surligne: "bg-sky-500/15",
    tete: "bg-sky-500/15 text-sky-800 dark:text-sky-200",
    puce: "marker:text-sky-500",
    chip: "border-sky-500/40 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:text-sky-200",
    carte: "from-sky-500/25 to-sky-500/5 border-sky-500/40",
  },
  {
    bord: "border-l-emerald-500",
    pastille: "bg-emerald-500/15 ring-emerald-500/40",
    titre: "text-emerald-600 dark:text-emerald-300",
    surligne: "bg-emerald-500/15",
    tete: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
    puce: "marker:text-emerald-500",
    chip: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-200",
    carte: "from-emerald-500/25 to-emerald-500/5 border-emerald-500/40",
  },
  {
    bord: "border-l-amber-500",
    pastille: "bg-amber-500/15 ring-amber-500/40",
    titre: "text-amber-600 dark:text-amber-300",
    surligne: "bg-amber-500/20",
    tete: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
    puce: "marker:text-amber-500",
    chip: "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-200",
    carte: "from-amber-500/25 to-amber-500/5 border-amber-500/40",
  },
  {
    bord: "border-l-rose-500",
    pastille: "bg-rose-500/15 ring-rose-500/40",
    titre: "text-rose-600 dark:text-rose-300",
    surligne: "bg-rose-500/15",
    tete: "bg-rose-500/15 text-rose-800 dark:text-rose-200",
    puce: "marker:text-rose-500",
    chip: "border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-200",
    carte: "from-rose-500/25 to-rose-500/5 border-rose-500/40",
  },
  {
    bord: "border-l-teal-500",
    pastille: "bg-teal-500/15 ring-teal-500/40",
    titre: "text-teal-600 dark:text-teal-300",
    surligne: "bg-teal-500/15",
    tete: "bg-teal-500/15 text-teal-800 dark:text-teal-200",
    puce: "marker:text-teal-500",
    chip: "border-teal-500/40 bg-teal-500/10 text-teal-700 hover:bg-teal-500/20 dark:text-teal-200",
    carte: "from-teal-500/25 to-teal-500/5 border-teal-500/40",
  },
  {
    bord: "border-l-orange-500",
    pastille: "bg-orange-500/15 ring-orange-500/40",
    titre: "text-orange-600 dark:text-orange-300",
    surligne: "bg-orange-500/15",
    tete: "bg-orange-500/15 text-orange-800 dark:text-orange-200",
    puce: "marker:text-orange-500",
    chip: "border-orange-500/40 bg-orange-500/10 text-orange-700 hover:bg-orange-500/20 dark:text-orange-200",
    carte: "from-orange-500/25 to-orange-500/5 border-orange-500/40",
  },
  {
    bord: "border-l-indigo-500",
    pastille: "bg-indigo-500/15 ring-indigo-500/40",
    titre: "text-indigo-600 dark:text-indigo-300",
    surligne: "bg-indigo-500/15",
    tete: "bg-indigo-500/15 text-indigo-800 dark:text-indigo-200",
    puce: "marker:text-indigo-500",
    chip: "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-200",
    carte: "from-indigo-500/25 to-indigo-500/5 border-indigo-500/40",
  },
];

export function couleurNotion(index: number): CouleurNotion {
  return PALETTE[index % PALETTE.length];
}

// Post-it de « L'essentiel » : fonds pastel qui restent lisibles dans les deux thèmes.
export const POST_IT = [
  "bg-yellow-200 text-yellow-950 -rotate-1",
  "bg-pink-200 text-pink-950 rotate-1",
  "bg-sky-200 text-sky-950 -rotate-[0.5deg]",
  "bg-lime-200 text-lime-950 rotate-[0.75deg]",
  "bg-violet-200 text-violet-950 -rotate-[0.75deg]",
];

// Couleur d'accent de la matière (mêmes couleurs arcade que le reste du site).
export const ACCENT_MATIERE: Record<Matiere, { texte: string; fond: string; bord: string; degrade: string }> = {
  TECHNOLOGIE: {
    texte: "text-techno",
    fond: "bg-techno/15",
    bord: "border-techno/40",
    degrade: "from-techno/30 via-techno/10 to-transparent",
  },
  SNT: {
    texte: "text-snt",
    fond: "bg-snt/15",
    bord: "border-snt/40",
    degrade: "from-snt/30 via-snt/10 to-transparent",
  },
  NSI: {
    texte: "text-nsi",
    fond: "bg-nsi/15",
    bord: "border-nsi/40",
    degrade: "from-nsi/30 via-nsi/10 to-transparent",
  },
};
