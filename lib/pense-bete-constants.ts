// Pense-bête : constantes et fonctions pures (validation, liens Google
// Agenda) — module sans accès base, importable aussi par des composants client.

export const TEXTE_MAX = 200;
export const RAPPELS_MAX = 30;

export type Rappel = {
  id: string;
  texte: string;
  /** "YYYY-MM-DD" */
  date: string | null;
  /** "HH:MM" */
  heure: string | null;
};

export function estDateValide(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`));
}

export function estHeureValide(heure: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(heure);
}

/**
 * Accepte ce que Google Agenda donne dans « Paramètres → Intégrer
 * l'agenda » : soit l'URL seule, soit tout le code `<iframe src="…">`.
 * Renvoie l'URL d'intégration nettoyée, ou null si ce n'en est pas une —
 * seul un iframe calendar.google.com/calendar/embed est accepté, pour ne
 * jamais afficher une page arbitraire dans le tableau de bord.
 */
export function normaliserLienAgendaGoogle(saisie: string): string | null {
  const brut = saisie.trim();
  const src = brut.match(/src\s*=\s*["']([^"']+)["']/i)?.[1] ?? brut;
  let url: URL;
  try {
    url = new URL(src.replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "calendar.google.com") return null;
  if (!url.pathname.startsWith("/calendar/embed")) return null;
  return url.toString();
}

/**
 * Lien « Ajouter à Google Agenda » (formulaire d'événement pré-rempli, sans
 * connexion à l'API) : journée entière sans heure, sinon 1 h à partir de
 * l'heure indiquée, heure de Paris.
 */
export function lienAjoutAgendaGoogle(rappel: Pick<Rappel, "texte" | "date" | "heure">): string | null {
  if (!rappel.date) return null;
  const jour = rappel.date.replace(/-/g, "");
  let dates: string;
  if (rappel.heure) {
    const [h, m] = rappel.heure.split(":").map(Number);
    const fin = new Date(Date.UTC(2000, 0, 1, h + 1, m));
    const finJour = h === 23 ? lendemain(rappel.date).replace(/-/g, "") : jour;
    const hh = (n: number) => String(n).padStart(2, "0");
    dates = `${jour}T${hh(h)}${hh(m)}00/${finJour}T${hh(fin.getUTCHours())}${hh(fin.getUTCMinutes())}00`;
  } else {
    dates = `${jour}/${lendemain(rappel.date).replace(/-/g, "")}`;
  }
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: rappel.texte,
    dates,
    ctz: "Europe/Paris",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function lendemain(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
