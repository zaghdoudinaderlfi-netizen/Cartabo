// Le résumé affiché sur la couverture, mis en phrase (sans base : testé dans tests/couvertures.test.ts).
import { isoler } from "@/i18n/config";
import type { ProchainCours } from "./couvertures-serveur";

type Traduire = (cle: string, valeurs?: Record<string, string | number>) => string;

/** Nom du jour (1 = lundi … 7 = dimanche) dans la langue de l'interface. */
export function nomDuJour(jour: number, langue: string): string {
  // Le 5 janvier 2026 est un lundi.
  return new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + jour)));
}

/** « 3 copies à corriger · prochain cours 10 h, 3e B » ; rien quand il n'y a rien à dire. */
export function detailEnseignant(r: { copies: number; prochain: ProchainCours | null }, t: Traduire, langue: string): string | null {
  const morceaux: string[] = [];
  if (r.copies > 0) morceaux.push(t("copies", { n: r.copies }));
  if (r.prochain) {
    // Nom de classe isolé : « 7 B 1 » ne se retourne pas dans une phrase en arabe.
    const p = { ...r.prochain, classe: isoler(r.prochain.classe) };
    morceaux.push(p.aujourdhui ? t("prochainAujourdhui", { heure: p.heure, classe: p.classe }) : t("prochainJour", { jour: nomDuJour(p.jour, langue), heure: p.heure, classe: p.classe }));
  }
  return morceaux.length ? morceaux.join(" · ") : null;
}
