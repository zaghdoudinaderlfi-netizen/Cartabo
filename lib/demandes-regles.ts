// Demandes de démonstration ou de devis : lecture et contrôle du formulaire
// public. Module pur, sans base de données : testé dans
// tests/demandes-regles.test.ts.

export const TYPES_DEMANDE = ["ECOLE", "COLLEGE", "LYCEE", "GROUPE_SCOLAIRE"] as const;
export type TypeDemande = (typeof TYPES_DEMANDE)[number];

export const STATUTS_DEMANDE = ["NOUVELLE", "CONTACTEE", "DEMO_FAITE", "SIGNEE", "REFUSEE"] as const;
export type StatutDemande = (typeof STATUTS_DEMANDE)[number];

export function estStatutDemande(valeur: unknown): valeur is StatutDemande {
  return typeof valeur === "string" && (STATUTS_DEMANDE as readonly string[]).includes(valeur);
}

// Codes d'erreur traduits par l'action (messages « demande.erreurs »).
export type ErreurDemande =
  | "formulaire"
  | "etablissementObligatoire"
  | "typeInvalide"
  | "villeObligatoire"
  | "nbElevesInvalide"
  | "contactObligatoire"
  | "telephoneInvalide"
  | "emailInvalide"
  | "tropLong"
  | "tropDeDemandes";

export type DemandeValide = {
  nomEtablissement: string;
  type: TypeDemande;
  ville: string;
  nbEleves: number | null;
  contactNom: string;
  contactFonction: string | null;
  telephone: string;
  email: string;
  message: string | null;
};

// Champ piège : invisible pour une personne, rempli par les robots qui
// complètent tous les champs d'un formulaire.
export const CHAMP_PIEGE = "siteWeb";

export const LONGUEUR_MAX_CHAMP = 120;
export const LONGUEUR_MAX_MESSAGE = 2000;
export const NB_ELEVES_MAX = 20000;

const texte = (valeur: unknown) => (typeof valeur === "string" ? valeur.trim().replace(/[ \t]+/g, " ") : "");

/** Vrai si le champ piège a été rempli : la demande vient d'un robot. */
export function estPiege(champs: Record<string, unknown>): boolean {
  return texte(champs[CHAMP_PIEGE]) !== "";
}

export function validerDemande(
  champs: Record<string, unknown>
): { ok: true; demande: DemandeValide } | { ok: false; erreur: ErreurDemande } {
  const refus = (erreur: ErreurDemande) => ({ ok: false as const, erreur });

  const nomEtablissement = texte(champs.nomEtablissement);
  const type = champs.type;
  const ville = texte(champs.ville);
  const contactNom = texte(champs.contactNom);
  const contactFonction = texte(champs.contactFonction);
  const telephone = texte(champs.telephone);
  const email = texte(champs.email).toLowerCase();
  const message = typeof champs.message === "string" ? champs.message.trim() : "";
  const nbBrut = texte(champs.nbEleves);

  if (!nomEtablissement) return refus("etablissementObligatoire");
  if (typeof type !== "string" || !(TYPES_DEMANDE as readonly string[]).includes(type)) return refus("typeInvalide");
  if (!ville) return refus("villeObligatoire");
  if (!contactNom) return refus("contactObligatoire");
  if ([nomEtablissement, ville, contactNom, contactFonction, email].some((c) => c.length > LONGUEUR_MAX_CHAMP)) return refus("tropLong");
  if (message.length > LONGUEUR_MAX_MESSAGE) return refus("tropLong");

  let nbEleves: number | null = null;
  if (nbBrut) {
    if (!/^\d{1,5}$/.test(nbBrut)) return refus("nbElevesInvalide");
    nbEleves = Number(nbBrut);
    if (nbEleves < 1 || nbEleves > NB_ELEVES_MAX) return refus("nbElevesInvalide");
  }

  // Téléphone : chiffres, espaces, « + », « . », « - » et parenthèses ; 8 à 15 chiffres.
  const chiffres = telephone.replace(/\D/g, "");
  if (!/^[+\d][\d\s().-]*$/.test(telephone) || chiffres.length < 8 || chiffres.length > 15) return refus("telephoneInvalide");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return refus("emailInvalide");

  return {
    ok: true,
    demande: {
      nomEtablissement,
      type: type as TypeDemande,
      ville,
      nbEleves,
      contactNom,
      contactFonction: contactFonction || null,
      telephone,
      email,
      message: message || null,
    },
  };
}
