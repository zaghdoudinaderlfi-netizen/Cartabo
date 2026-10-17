"use client";

/** Lecture à voix haute par la synthèse vocale du navigateur (rien ne part sur le réseau). */

export function syntheseDisponible(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Voix de synthèse disponibles ; attend l'événement « voiceschanged » si la liste n'est pas encore chargée. */
export function voix(): Promise<SpeechSynthesisVoice[]> {
  const liste = window.speechSynthesis.getVoices();
  if (liste.length) return Promise.resolve(liste);
  return new Promise((resoudre) => {
    const fin = () => resoudre(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", fin, { once: true });
    window.setTimeout(fin, 2000);
  });
}

/** Langue d'un texte : arabe s'il contient des lettres arabes, sinon celle du cours. */
export function langueDuTexte(texte: string, langue: "fr" | "ar"): "fr" | "ar" {
  return /[؀-ۿ]/.test(texte) ? "ar" : langue;
}

const PAUSE = "p, li, label, h1, h2, h3, h4, figcaption, dt, dd, legend";
const A_SAUTER = "button, script, style, textarea, select, [aria-hidden='true'], [data-pas-lire], .sr-only";

/**
 * Le texte d'un bloc tel qu'on le lit : énoncé, options, légendes. Les
 * boutons (« Vérifier »…) et les réponses déjà tapées sont sautés ; un champ
 * à compléter est lu comme un silence (« … »).
 */
export function texteALire(racine: HTMLElement): string {
  const morceaux: string[] = [];
  const parcours = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n.textContent?.replace(/\s+/g, " ").trim();
      if (t) morceaux.push(t);
      return;
    }
    if (!(n instanceof HTMLElement)) return;
    if (n.matches(A_SAUTER)) return;
    if (n instanceof HTMLInputElement) {
      if (n.type === "text" || n.type === "number" || n.type === "") morceaux.push("…");
      return;
    }
    if (n instanceof HTMLImageElement) {
      if (n.alt.trim()) morceaux.push(n.alt.trim());
      return;
    }
    n.childNodes.forEach(parcours);
    // Une petite pause après chaque paragraphe, choix ou étiquette.
    const dernier = morceaux[morceaux.length - 1];
    if (n.matches(PAUSE) && dernier && !/[.,;:!?؟،…]$/.test(dernier)) morceaux[morceaux.length - 1] = `${dernier},`;
  };
  parcours(racine);
  return morceaux.join(" ").replace(/\s+([.,;:!?؟،])/g, "$1").replace(/,$/, ".").trim();
}

export type ResultatLecture = "lu" | "rien" | "sansVoixFr" | "sansVoixAr";

/** Lit `texte` (coupe la lecture en cours) ; `onFin` à la fin ou à l'arrêt. */
export async function parler(texte: string, langue: "fr" | "ar", onFin: () => void): Promise<ResultatLecture> {
  const propre = texte.trim().slice(0, 4000);
  if (!propre) return "rien";
  const l = langueDuTexte(propre, langue);
  const choisie = (await voix()).find((v) => v.lang.toLowerCase().startsWith(l));
  if (!choisie) return l === "ar" ? "sansVoixAr" : "sansVoixFr";
  const enonce = new SpeechSynthesisUtterance(propre);
  enonce.voice = choisie;
  enonce.lang = choisie.lang;
  enonce.rate = 0.95;
  enonce.onend = onFin;
  enonce.onerror = onFin;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(enonce);
  return "lu";
}

export function arreterLecture() {
  if (syntheseDisponible()) window.speechSynthesis.cancel();
}
