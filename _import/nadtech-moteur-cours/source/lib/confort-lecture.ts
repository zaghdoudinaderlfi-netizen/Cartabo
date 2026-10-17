// Réglages de confort de lecture — préférences ordinaires ouvertes à tous
// les élèves (police adaptée, interlignage, fond teinté, animations
// réduites), stockées en base sur le compte pour suivre l'élève d'un
// appareil à l'autre (voir prisma/schema.prisma, section "Confort de
// lecture" du modèle User). Jamais présenté comme un "aménagement PAP" côté
// UI élève — voir app/eleve/profil/confort-lecture-form.tsx.

export type PrefsConfortLecture = {
  confortPoliceAdaptee: boolean;
  confortInterlignage: boolean;
  confortFondTeinte: boolean;
  confortAnimationsReduites: boolean;
};

export const PREFS_CONFORT_PAR_DEFAUT: PrefsConfortLecture = {
  confortPoliceAdaptee: false,
  confortInterlignage: false,
  confortFondTeinte: false,
  confortAnimationsReduites: false,
};

export const CHAMPS_CONFORT_LECTURE = Object.keys(
  PREFS_CONFORT_PAR_DEFAUT
) as (keyof PrefsConfortLecture)[];
