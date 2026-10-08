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
