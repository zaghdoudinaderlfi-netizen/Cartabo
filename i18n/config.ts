// Langues de l'interface. Module pur : importable côté serveur comme client.
export const LANGUES = ["fr", "ar"] as const;
export type Langue = (typeof LANGUES)[number];

export const LANGUE_PAR_DEFAUT: Langue = "fr";

// Cookie lisible par le navigateur : la langue se change sans Server Action,
// donc aussi pour un compte de démonstration (lecture seule).
export const COOKIE_LANGUE = "cartabo-langue";

export const NOM_LANGUE: Record<Langue, string> = {
  fr: "Français",
  ar: "العربية",
};

export function estLangue(valeur: string | null | undefined): valeur is Langue {
  return !!valeur && (LANGUES as readonly string[]).includes(valeur);
}

export function sensEcriture(langue: Langue): "ltr" | "rtl" {
  return langue === "ar" ? "rtl" : "ltr";
}

/** Nom dans la langue de l'interface ; le nom français sert de repli. */
export function nomLocalise(langue: string, { nom, nomAr }: { nom: string; nomAr?: string | null }): string {
  return langue === "ar" && nomAr?.trim() ? nomAr : nom;
}

/** Date du calendrier scolaire (stockée à minuit UTC). Chiffres latins en arabe, comme en Tunisie. */
export function formaterDate(langue: string, date: Date): string {
  return new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

/** Date et heure à l'heure de Tunis (ouverture et date limite d'un devoir). */
export function formaterDateHeure(langue: string, date: Date): string {
  return new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tunis" }).format(date);
}

/**
 * Isole un texte du sens d'écriture qui l'entoure (caractères Unicode FSI…PDI).
 * Sans cela, un nom de classe comme « 7 B 1 » s'affiche « B 1 7 » dans une
 * page en arabe. Fonctionne aussi dans une <option>, où <bdi> est impossible.
 */
export function isoler(texte: string): string {
  return `⁨${texte}⁩`;
}
