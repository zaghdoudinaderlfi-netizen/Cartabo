// Remontée des erreurs du navigateur (pages qui plantent, erreurs non
// attrapées) : règles pures, testées par tests/erreurs-client.test.ts.
// On ne garde que ce qui sert à corriger : jamais de contenu de page, de
// réponse d'élève ni d'adresse email ; l'adresse de la page sans ses
// paramètres ; des textes tronqués.

import { z } from "zod";

export const schemaErreurClient = z.object({
  type: z.enum(["page", "globale", "promesse"]),
  nom: z.string().max(120).optional(),
  message: z.string().max(2000),
  pile: z.string().max(8000).optional(),
  digest: z.string().max(120).optional(),
  page: z.string().max(500),
  navigateur: z.string().max(400).optional(),
});
export type ErreurClient = z.infer<typeof schemaErreurClient>;

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const JETON = /\b(eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}|[A-Za-z0-9_-]{40,})\b/g;

/** Retire ce qui pourrait identifier quelqu'un ou servir d'accès (emails, jetons), et tronque. */
export function nettoyer(texte: string | undefined, max: number): string | undefined {
  if (!texte) return undefined;
  return texte.replace(EMAIL, "[email]").replace(JETON, "[jeton]").slice(0, max);
}

/** L'adresse de la page sans paramètres ni ancre (ils peuvent contenir des données). */
export function pageSansParametres(page: string): string {
  try {
    return new URL(page, "https://x.invalid").pathname.slice(0, 300);
  } catch {
    return page.split(/[?#]/)[0].slice(0, 300);
  }
}

/** La ligne écrite dans les journaux du serveur (Vercel → Logs, rechercher « erreur-client »). */
export function ligneDeJournal(e: ErreurClient, compte: { role: string; etablissementId: string | null } | null) {
  return {
    quoi: "erreur-client",
    type: e.type,
    nom: nettoyer(e.nom, 120),
    message: nettoyer(e.message, 500),
    pile: nettoyer(e.pile, 3000),
    digest: e.digest,
    page: pageSansParametres(e.page),
    navigateur: nettoyer(e.navigateur, 200),
    role: compte?.role ?? "visiteur",
    etablissement: compte?.etablissementId ?? null,
  };
}

/** Une même erreur n'est envoyée qu'une fois par page, et au plus 5 par page. */
export function filtreDEnvoi(max = 5) {
  const vues = new Set<string>();
  return (e: Pick<ErreurClient, "message" | "page">) => {
    const cle = `${e.page}|${e.message.slice(0, 200)}`;
    if (vues.has(cle) || vues.size >= max) return false;
    vues.add(cle);
    return true;
  };
}
