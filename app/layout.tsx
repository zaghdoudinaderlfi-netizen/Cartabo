import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Atkinson_Hyperlegible, Noto_Kufi_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { estLangue, LANGUE_PAR_DEFAUT, sensEcriture } from "@/i18n/config";
import Script from "next/script";
import { readFileSync } from "fs";
import { join } from "path";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { AuthSessionProvider } from "@/components/session-provider";

// Charte Cartabo (docs/design-cartabo.md, 2.6) : Bricolage Grotesque pour les
// titres et le logo, Atkinson Hyperlegible pour le texte et l'interface.
const titres = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  weight: ["700", "800"],
  variable: "--font-heading",
  display: "swap",
});

const texte = Atkinson_Hyperlegible({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
  variable: "--font-body",
  display: "swap",
});

// Les deux polices latines n'ont pas de glyphes arabes : Noto Kufi Arabic les
// remplace quand la page est en arabe (voir la fin de globals.css).
const arabe = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-arabe",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: t("titre"),
    description: t("description"),
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Cartabo",
    },
    other: {
      "mobile-web-app-capable": "yes",
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#1F4D3A",
};

// Capture "beforeinstallprompt" le plus tôt possible. Cet événement ne se
// déclenche qu'une fois, et le composant React qui affiche le bouton
// d'installation ne s'hydrate qu'après un aller-retour serveur (session +
// requêtes Prisma) sur TOUTES les pages du site — pour un visiteur qui
// revient (service worker déjà en cache), Chrome peut évaluer
// l'installabilité et déclencher l'événement avant que ce composant existe.
// Un script bloquant dans <head> le stocke donc sur `window` avant que la
// moindre ligne de React ne s'exécute ; lib/use-pwa-install.ts le relit.
const PWA_INSTALL_CAPTURE_SCRIPT = `
window.__pwaDeferredPrompt = null;
window.__pwaInstalled = false;
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  window.__pwaDeferredPrompt = e;
  window.dispatchEvent(new Event("__pwaDeferredPromptReady"));
});
window.addEventListener("appinstalled", function () {
  window.__pwaDeferredPrompt = null;
  window.__pwaInstalled = true;
  window.dispatchEvent(new Event("__pwaInstalledEvent"));
});
`;

// Sprite d'icônes colorées (voir components/ui/icon.tsx) — lu une seule
// fois au chargement du module (pas par requête) et injecté brut dans le
// DOM pour que tous ses <symbol> deviennent réutilisables partout via
// <use href="#icon-...">.
//
// Le fichier source masque son <svg> racine avec style="display:none" ;
// on le remplace ici par la technique "clip à 0×0" (position absolute +
// taille nulle + overflow hidden). display:none retire complètement le
// sous-arbre du rendu, ce qui empêche Chrome de résoudre les dégradés
// (fill="url(#g-cyan)" etc.) pour les <use> ailleurs sur la page — les
// icônes s'affichaient alors en blanc uni, sans leurs couleurs. Vérifié
// par capture d'écran avant/après ce correctif.
const ICON_SPRITE = readFileSync(
  join(process.cwd(), "public/icons/icones-dashboard.svg"),
  "utf-8"
).replace(
  'style="display:none"',
  'style="position:absolute;width:0;height:0;overflow:hidden"'
);

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const localeBrute = await getLocale();
  const langue = estLangue(localeBrute) ? localeBrute : LANGUE_PAR_DEFAUT;

  return (
    <html
      lang={langue}
      dir={sensEcriture(langue)}
      className={`${titres.variable} ${texte.variable} ${arabe.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body className="font-sans antialiased">
        <Script id="pwa-install-capture" strategy="beforeInteractive">
          {PWA_INSTALL_CAPTURE_SCRIPT}
        </Script>
        <div dangerouslySetInnerHTML={{ __html: ICON_SPRITE }} />
        <NextIntlClientProvider>
          <AuthSessionProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthSessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
