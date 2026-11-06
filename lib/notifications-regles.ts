// Règles des notifications, sans accès à la base : valeurs par défaut des
// préférences, regroupement, libellés. Testées dans tests/notifications-regles.test.ts.

export const TYPES_NOTIFICATION = ["MESSAGE", "NOTE", "DEVOIR", "ABSENCE", "BULLETIN", "ANNONCE", "COURS", "GENERALE"] as const;
export type TypeDeNotification = (typeof TYPES_NOTIFICATION)[number];

export const PRIORITES = ["NORMALE", "IMPORTANTE", "URGENTE"] as const;
export type Priorite = (typeof PRIORITES)[number];

export type Preference = { inApp: boolean; push: boolean; email: boolean };

/** Deux notifications du même type sur le même lien, à moins de dix minutes d'écart, n'en font qu'une. */
export const FENETRE_REGROUPEMENT_MS = 10 * 60 * 1000;

/**
 * Préférence d'un compte qui n'a rien réglé.
 * - dans l'application : toujours ;
 * - push : messages, absences et annonces urgentes ;
 * - email : seulement les absences, pour les parents.
 */
export function preferenceParDefaut(type: TypeDeNotification, priorite: Priorite, role: string): Preference {
  return {
    inApp: true,
    // Urgent : annonce urgente, ou cours en direct qui commence (l'élève doit le savoir tout de suite, même site fermé).
    push: type === "MESSAGE" || type === "ABSENCE" || ((type === "ANNONCE" || type === "COURS") && priorite === "URGENTE"),
    email: type === "ABSENCE" && role === "PARENT",
  };
}

/** La plus forte de deux priorités : un regroupement garde l'urgence de sa ligne la plus urgente. */
export function prioriteMax(a: Priorite, b: Priorite): Priorite {
  return PRIORITES.indexOf(a) >= PRIORITES.indexOf(b) ? a : b;
}

/** Chiffre d'une pastille : « 9+ » au-delà de neuf. */
export function libelleCompteur(nombre: number): string {
  return nombre > 9 ? "9+" : String(nombre);
}

/** Une notification s'affiche en bandeau tant qu'elle n'est pas lue : les urgentes, et les annonces importantes. */
export function estPrioritaire(type: TypeDeNotification, priorite: Priorite): boolean {
  return priorite === "URGENTE" || (type === "ANNONCE" && priorite === "IMPORTANTE");
}

/** Icône Cartabo et couleur de module d'un type de notification. */
export const HABILLAGE: Record<TypeDeNotification, { icone: "messages" | "notes" | "devoirs" | "absences" | "bulletins" | "annonces" | "cours" | "notifications"; module: "messages" | "notes" | "cahier" | "absences" | "cours" | "reglages" }> = {
  MESSAGE: { icone: "messages", module: "messages" },
  NOTE: { icone: "notes", module: "notes" },
  DEVOIR: { icone: "devoirs", module: "cahier" },
  ABSENCE: { icone: "absences", module: "absences" },
  BULLETIN: { icone: "bulletins", module: "notes" },
  ANNONCE: { icone: "annonces", module: "messages" },
  COURS: { icone: "cours", module: "cours" },
  GENERALE: { icone: "notifications", module: "reglages" },
};

/**
 * Pages de module qui portent un badge dans le menu : le type de notification
 * et la fin de l'adresse (« /eleve/notes », « /parent/notes »…). Ouvrir la
 * page marque ces notifications comme lues.
 */
export const BADGES_DE_MODULE: { type: TypeDeNotification; page: string }[] = [
  { type: "NOTE", page: "/notes" },
  { type: "DEVOIR", page: "/cahier" },
  { type: "BULLETIN", page: "/bulletins" },
  { type: "ABSENCE", page: "/absences" },
  { type: "COURS", page: "/cours" },
];

/** Type de notification dont la page est ouverte, s'il y en a un (« /eleve/notes/… » → NOTE). */
export function typeDeLaPage(chemin: string): TypeDeNotification | null {
  const segments = chemin.split("/").filter(Boolean);
  if (segments.length < 2) return null;
  return BADGES_DE_MODULE.find((b) => b.page === `/${segments[1]}`)?.type ?? null;
}

export type Jour = "aujourdhui" | "hier" | "semaine" | "avant";

/** Range une date dans « Aujourd'hui », « Hier », « Cette semaine » (les sept derniers jours) ou « Plus ancien ». */
export function jourDe(date: Date, maintenant: Date): Jour {
  const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const ecart = Math.round((minuit(maintenant) - minuit(date)) / 86_400_000);
  if (ecart <= 0) return "aujourdhui";
  if (ecart === 1) return "hier";
  return ecart < 7 ? "semaine" : "avant";
}

/** Titre de l'onglet du navigateur : « (3) Cartabo ». */
export function titreAvecCompteur(titre: string, nombre: number): string {
  const sans = titre.replace(/^\(\d+\+?\)\s*/, "");
  return nombre > 0 ? `(${libelleCompteur(nombre)}) ${sans}` : sans;
}
