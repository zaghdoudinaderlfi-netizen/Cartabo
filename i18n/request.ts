import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { COOKIE_LANGUE, LANGUE_PAR_DEFAUT, estLangue } from "./config";

// Pas de préfixe de langue dans les URL : la langue vient du cookie posé par
// le sélecteur (components/ui/selecteur-langue.tsx).
export default getRequestConfig(async () => {
  const valeur = (await cookies()).get(COOKIE_LANGUE)?.value;
  const locale = estLangue(valeur) ? valeur : LANGUE_PAR_DEFAUT;

  return {
    locale,
    // Fuseau fixe : sans lui, dates et heures diffèrent entre le rendu
    // serveur (UTC) et le navigateur.
    timeZone: "Africa/Tunis",
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
