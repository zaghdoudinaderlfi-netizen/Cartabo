// Types et constantes pour le travail en groupe (binôme à groupe de 4), sans dépendance
// à Prisma : ce module peut être importé depuis des composants client.

export type CamaradeClasse = {
  id: string;
  nom: string;
  prenom: string | null;
  avatarStyle?: string | null;
  avatarOptions?: unknown;
  avatarPhotoUrl?: string | null;
};

// Un groupe = l'élève qui rend + au plus 3 coéquipiers (groupes de 2 à 4,
// comme les projets et les oraux de groupe — voir TAILLE_MAX_GROUPE).
export const MAX_COEQUIPIERS = 3;

// Nom du champ HTML utilisé pour sélectionner les coéquipiers dans les
// formulaires de dépôt de devoir.
export const NOM_CHAMP_COEQUIPIERS = "coequipierId";
