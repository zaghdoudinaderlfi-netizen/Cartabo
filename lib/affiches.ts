// Affiches de la page de connexion : la liste vient du dossier
// public/connexion/affiches/, dressée par scripts/generer-affiches.mjs.
import liste from "./affiches.generated.json";

type Texte = { surtitre: string; titre: string; texte: string };
type AfficheBrute = { id: string; type: string; couleur: string; icone: string; fr: Texte | null; ar: Texte | null; media: string | null; du: string | null; au: string | null };
export type Affiche = { id: string; type: "texte" | "image" | "video"; couleur: string; icone: string; texte: Texte | null; media: string | null };

/** Vrai si le jour « MM-JJ » tombe dans la période (qui peut enjamber le Nouvel An). Sans bornes : toujours. */
export function dansLaPeriode(jour: string, du: string | null, au: string | null): boolean {
  if (!du && !au) return true;
  const debut = du ?? "01-01";
  const fin = au ?? "12-31";
  return debut <= fin ? jour >= debut && jour <= fin : jour >= debut || jour <= fin;
}

/** Les affiches à montrer aujourd'hui (jour de Tunis) dans cette langue. Une affiche de texte sans traduction arabe ne passe qu'en français. */
export function affichesDuJour(langue: string, maintenant = new Date(), affiches: AfficheBrute[] = liste): Affiche[] {
  const jour = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(maintenant).slice(5);
  return affiches
    .filter((a) => dansLaPeriode(jour, a.du, a.au))
    .map((a) => ({ id: a.id, type: a.type === "video" ? ("video" as const) : a.type === "image" ? ("image" as const) : ("texte" as const), couleur: a.couleur, icone: a.icone, texte: langue === "ar" ? a.ar : a.fr, media: a.media }))
    .filter((a) => a.type !== "texte" || a.texte);
}
