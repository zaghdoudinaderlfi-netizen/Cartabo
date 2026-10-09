// Liste de démarrage d'un établissement : sept étapes, dans l'ordre où la
// direction les fait. Module pur, testé dans tests/demarrage-regles.test.ts.

export const ETAPES_DEMARRAGE = ["fiche", "annee", "structure", "enseignants", "eleves", "parents", "identifiants"] as const;
export type EtapeDemarrage = (typeof ETAPES_DEMARRAGE)[number];

/** Ce que la base dit de l'établissement (lib/demarrage.ts). */
export type Compteurs = {
  nomAr: boolean;
  logo: boolean;
  anneeCourante: boolean;
  periodes: number;
  niveaux: number;
  classes: number;
  matieres: number;
  enseignants: number;
  enseignements: number;
  eleves: number;
  parentsLies: number;
  identifiantsDistribues: boolean;
};

export type Etape = { cle: EtapeDemarrage; faite: boolean; lien: string };

// Page où chaque étape se fait.
const LIEN: Record<EtapeDemarrage, string> = {
  fiche: "/direction/etablissement",
  annee: "/direction/etablissement#annees",
  structure: "/direction/classes",
  enseignants: "/direction/import#enseignants",
  eleves: "/direction/import#eleves",
  parents: "/direction/import#parents",
  // Les accès se remettent classe par classe.
  identifiants: "/direction/classes",
};

export function etapesDemarrage(c: Compteurs): Etape[] {
  const faite: Record<EtapeDemarrage, boolean> = {
    fiche: c.nomAr && c.logo,
    annee: c.anneeCourante && c.periodes > 0,
    structure: c.niveaux > 0 && c.classes > 0 && c.matieres > 0,
    // Des professeurs, dont un au moins est rattaché à une classe et une matière.
    enseignants: c.enseignants > 0 && c.enseignements > 0,
    eleves: c.eleves > 0,
    parents: c.parentsLies > 0,
    identifiants: c.identifiantsDistribues,
  };
  return ETAPES_DEMARRAGE.map((cle) => ({ cle, faite: faite[cle], lien: LIEN[cle] }));
}

export function progression(etapes: Etape[]) {
  const faites = etapes.filter((e) => e.faite).length;
  return {
    faites,
    total: etapes.length,
    pourcent: Math.round((faites / etapes.length) * 100),
    termine: faites === etapes.length,
    // Première étape qui reste à faire : c'est elle que la liste met en avant.
    suivante: etapes.find((e) => !e.faite) ?? null,
  };
}
