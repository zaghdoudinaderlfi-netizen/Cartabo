import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";
import createNextIntlPlugin from "next-intl/plugin";
import { CSP_PAGE, CSP_PAGE_ENSEIGNANT } from "./lib/cours-html/catalogue-regles";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Construit l'URL exacte de ce Codespace depuis les variables d'env GitHub Codespaces.
// Garantit que la config reste valide après chaque redémarrage sans URL codée en dur.
function originesCodespace(): string[] {
  const nom = process.env.CODESPACE_NAME;
  const domaine =
    process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN ?? "app.github.dev";
  if (!nom) return [];
  return [`${nom}-3000.${domaine}`];
}

const withPWA = withPWAInit({
  dest: "public",
  // Désactive le SW en dev pour ne pas interférer avec le hot-reload
  disable: process.env.NODE_ENV === "development",
  // Cache uniquement les ressources statiques (JS, CSS, images, fonts)
  // Les pages dynamiques et les routes API ne sont jamais mises en cache
  cacheOnFrontEndNav: false,
  aggressiveFrontEndNavCaching: false,
  workboxOptions: {
    // N'intercepte que les ressources statiques du build Next.js
    // Les routes d'auth, API et pages dynamiques passent toujours par le réseau
    runtimeCaching: [
      {
        urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
        handler: "CacheFirst",
        options: {
          cacheName: "google-fonts",
          expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
        },
      },
    ],
    // Exclut explicitement les routes sensibles du précache
    exclude: [
      /\/api\//,
      /\/auth\//,
      /\/_next\/data\//,
    ],
  },
});

// En-têtes de sécurité de base. Volontairement pas de directives CSP
// script-src/style-src : le site s'appuie sur des scripts inline (voir
// PWA_INSTALL_CAPTURE_SCRIPT et THEME_INIT_SCRIPT dans app/layout.tsx) et
// sur l'hydratation React/RSC de Next.js, qui injecte elle aussi du JSON
// inline — les restreindre correctement demanderait un système de nonce
// par requête (middleware) non mis en place, et une CSP mal réglée casse
// silencieusement des pages. Les directives ci-dessous n'ont aucun risque
// de casse : elles ne touchent ni aux scripts ni aux styles.
async function headersSecurite() {
  return [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // La caméra, le micro et le partage d'écran ne sont ouverts qu'à la page elle-même et à la visio intégrée des cours en direct (JaaS, 8x8.vc).
        { key: "Permissions-Policy", value: 'camera=(self "https://8x8.vc"), microphone=(self "https://8x8.vc"), display-capture=(self "https://8x8.vc"), geolocation=()' },
        {
          key: "Content-Security-Policy",
          value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
        },
      ],
    },
    // Pages de la bibliothèque : document isolé (voir CSP_PAGE). Placé après la
    // règle générale, dont il remplace l'en-tête CSP pour ces adresses.
    {
      source: "/bibliotheque/:page*",
      headers: [{ key: "Content-Security-Policy", value: CSP_PAGE }],
    },
    {
      source: "/page-html/:bloc*",
      headers: [{ key: "Content-Security-Policy", value: CSP_PAGE_ENSEIGNANT }],
    },
  ];
}

const nextConfig: NextConfig = {
  // Codespace à court de mémoire : `BUILD_SANS_TYPES=1 npx next build` saute la
  // vérification des types de Next.js, qui y est tuée en cours de route. Elle
  // reste faite par `npm run typecheck`, et par le build de Vercel (variable absente).
  typescript: { ignoreBuildErrors: process.env.BUILD_SANS_TYPES === "1" },
  headers: headersSecurite,
  // Pages de la bibliothèque officielle (contenu/cours/) : lues sur le disque par
  // la route qui les sert, l'écran de la plateforme et le studio (choix de la page).
  outputFileTracingIncludes: {
    "/bibliotheque/[page]": ["./contenu/cours/**/*.html"],
    "/plateforme/bibliotheque": ["./contenu/cours/**/*.html"],
    "/enseignant/studio/**": ["./contenu/cours/**/*.html"],
  },
  // L'espace de l'administrateur de la plateforme s'appelait /admin.
  redirects: async () => [
    { source: "/admin", destination: "/plateforme", permanent: true },
    { source: "/admin/:chemin*", destination: "/plateforme/:chemin*", permanent: true },
  ],
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost:3000",
        "*.app.github.dev",
        "*.preview.app.github.dev",
        "*.githubpreview.dev",
        ...originesCodespace(),
      ],
      bodySizeLimit: "10mb",
    },
  },
};

export default withNextIntl(withPWA(nextConfig));
