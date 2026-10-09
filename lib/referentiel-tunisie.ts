// Référentiel du système scolaire tunisien : niveaux et sections proposés à la
// création d'un établissement. Module pur (pas de base de données).
//
// À VALIDER par un établissement pilote : intitulés arabes et liste des
// sections. Les coefficients par matière ne sont pas ici : ils seront saisis
// à partir des barèmes officiels (voir docs/cartabo-plan.md, étape 8).

export type CycleScolaire = "PREPARATOIRE" | "PRIMAIRE" | "COLLEGE" | "LYCEE";

export type NiveauReference = {
  code: string;
  cycle: CycleScolaire;
  nom: string;
  nomAr: string;
  ordre: number;
};

export const NIVEAUX_TUNISIE: NiveauReference[] = [
  { code: "PREP", cycle: "PREPARATOIRE", nom: "Année préparatoire", nomAr: "السنة التحضيرية", ordre: 0 },
  { code: "P1", cycle: "PRIMAIRE", nom: "1ʳᵉ année primaire", nomAr: "السنة الأولى ابتدائي", ordre: 1 },
  { code: "P2", cycle: "PRIMAIRE", nom: "2ᵉ année primaire", nomAr: "السنة الثانية ابتدائي", ordre: 2 },
  { code: "P3", cycle: "PRIMAIRE", nom: "3ᵉ année primaire", nomAr: "السنة الثالثة ابتدائي", ordre: 3 },
  { code: "P4", cycle: "PRIMAIRE", nom: "4ᵉ année primaire", nomAr: "السنة الرابعة ابتدائي", ordre: 4 },
  { code: "P5", cycle: "PRIMAIRE", nom: "5ᵉ année primaire", nomAr: "السنة الخامسة ابتدائي", ordre: 5 },
  { code: "P6", cycle: "PRIMAIRE", nom: "6ᵉ année primaire", nomAr: "السنة السادسة ابتدائي", ordre: 6 },
  { code: "C7", cycle: "COLLEGE", nom: "7ᵉ année de base", nomAr: "السنة السابعة أساسي", ordre: 7 },
  { code: "C8", cycle: "COLLEGE", nom: "8ᵉ année de base", nomAr: "السنة الثامنة أساسي", ordre: 8 },
  { code: "C9", cycle: "COLLEGE", nom: "9ᵉ année de base", nomAr: "السنة التاسعة أساسي", ordre: 9 },
  { code: "L1", cycle: "LYCEE", nom: "1ʳᵉ année secondaire", nomAr: "السنة الأولى ثانوي", ordre: 10 },
  { code: "L2", cycle: "LYCEE", nom: "2ᵉ année secondaire", nomAr: "السنة الثانية ثانوي", ordre: 11 },
  { code: "L3", cycle: "LYCEE", nom: "3ᵉ année secondaire", nomAr: "السنة الثالثة ثانوي", ordre: 12 },
  { code: "L4", cycle: "LYCEE", nom: "4ᵉ année secondaire (baccalauréat)", nomAr: "السنة الرابعة ثانوي (باكالوريا)", ordre: 13 },
];

export type SectionReference = { code: string; nom: string; nomAr: string; ordre: number };

// Sections du secondaire, à partir de la 2ᵉ année.
export const SECTIONS_TUNISIE: SectionReference[] = [
  { code: "LETTRES", nom: "Lettres", nomAr: "الآداب", ordre: 1 },
  { code: "SCIENCES", nom: "Sciences", nomAr: "العلوم", ordre: 2 },
  { code: "MATHS", nom: "Mathématiques", nomAr: "الرياضيات", ordre: 3 },
  { code: "SC_EXP", nom: "Sciences expérimentales", nomAr: "العلوم التجريبية", ordre: 4 },
  { code: "SC_TECH", nom: "Sciences techniques", nomAr: "العلوم التقنية", ordre: 5 },
  { code: "ECO_SERVICES", nom: "Économie et services", nomAr: "الاقتصاد والخدمات", ordre: 6 },
  { code: "ECO_GESTION", nom: "Économie et gestion", nomAr: "الاقتصاد والتصرف", ordre: 7 },
  { code: "TECH_INFO", nom: "Technologies de l'informatique", nomAr: "تكنولوجيا الإعلامية", ordre: 8 },
  { code: "SC_INFO", nom: "Sciences de l'informatique", nomAr: "علوم الإعلامية", ordre: 9 },
  { code: "SPORT", nom: "Sport", nomAr: "الرياضة", ordre: 10 },
];

export type MatiereReference = { code: string; nom: string; nomAr: string };

// Matières courantes, proposées en un clic à la direction. Liste de départ,
// À VALIDER : elle ne fixe ni les matières de chaque niveau ni leurs
// coefficients, que la direction saisit elle-même.
export const MATIERES_COURANTES: MatiereReference[] = [
  { code: "ARABE", nom: "Arabe", nomAr: "العربية" },
  { code: "FRANCAIS", nom: "Français", nomAr: "الفرنسية" },
  { code: "ANGLAIS", nom: "Anglais", nomAr: "الإنجليزية" },
  { code: "MATHS", nom: "Mathématiques", nomAr: "الرياضيات" },
  { code: "EVEIL_SC", nom: "Éveil scientifique", nomAr: "الإيقاظ العلمي" },
  { code: "SC_PHYSIQUES", nom: "Sciences physiques", nomAr: "العلوم الفيزيائية" },
  { code: "SVT", nom: "Sciences de la vie et de la Terre", nomAr: "علوم الحياة والأرض" },
  { code: "HIST_GEO", nom: "Histoire-géographie", nomAr: "التاريخ والجغرافيا" },
  { code: "EDU_ISLAMIQUE", nom: "Éducation islamique", nomAr: "التربية الإسلامية" },
  { code: "EDU_CIVIQUE", nom: "Éducation civique", nomAr: "التربية المدنية" },
  { code: "TECHNOLOGIE", nom: "Éducation technologique", nomAr: "التربية التكنولوجية" },
  { code: "INFORMATIQUE", nom: "Informatique", nomAr: "الإعلامية" },
  { code: "PHILOSOPHIE", nom: "Philosophie", nomAr: "الفلسفة" },
  { code: "EDU_ARTISTIQUE", nom: "Éducation artistique", nomAr: "التربية التشكيلية" },
  { code: "EDU_MUSICALE", nom: "Éducation musicale", nomAr: "التربية الموسيقية" },
  { code: "EPS", nom: "Éducation physique", nomAr: "التربية البدنية" },
];

// Cycles ouverts par défaut à la création d'un établissement, selon son type.
export const CYCLES_DU_TYPE: Record<"ECOLE" | "COLLEGE" | "LYCEE" | "GROUPE_SCOLAIRE", CycleScolaire[]> = {
  ECOLE: ["PREPARATOIRE", "PRIMAIRE"],
  COLLEGE: ["COLLEGE"],
  LYCEE: ["LYCEE"],
  GROUPE_SCOLAIRE: ["PREPARATOIRE", "PRIMAIRE", "COLLEGE", "LYCEE"],
};

/** Niveaux d'un ou plusieurs cycles, dans l'ordre de la scolarité. */
export function niveauxDesCycles(cycles: CycleScolaire[]): NiveauReference[] {
  return NIVEAUX_TUNISIE.filter((n) => cycles.includes(n.cycle));
}
