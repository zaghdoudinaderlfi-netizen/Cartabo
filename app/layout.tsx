import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Atkinson_Hyperlegible, Noto_Kufi_Arabic, Noto_Naskh_Arabic } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { estLangue, LANGUE_PAR_DEFAUT, sensEcriture } from "@/i18n/config";
import Script from "next/script";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { AuthSessionProvider } from "@/components/session-provider";
import { BandeauVersionTest } from "@/components/bandeau-version-test";
import { RemonteeErreurs } from "@/components/erreurs/remontee-erreurs";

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

// Police de lecture proposée aux élèves pour un cours en arabe (barre
// d'aménagements du studio) : chargée seulement quand elle est choisie.
const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-naskh",
  display: "swap",
  preload: false,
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
  // Le clavier du téléphone réduit la page au lieu de la recouvrir : une zone de saisie collée en bas reste visible.
  interactiveWidget: "resizes-content",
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
      className={`${titres.variable} ${texte.variable} ${arabe.variable} ${naskh.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body className="font-sans antialiased">
        <BandeauVersionTest />
        <RemonteeErreurs />
        <Script id="pwa-install-capture" strategy="beforeInteractive">
          {PWA_INSTALL_CAPTURE_SCRIPT}
        </Script>
        <NextIntlClientProvider>
          <AuthSessionProvider>
            <ToastProvider>{children}</ToastProvider>
          </AuthSessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
