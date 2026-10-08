import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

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
        { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
        {
          key: "Content-Security-Policy",
          value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
        },
      ],
    },
    // PDF du guide de stage : téléchargement direct sous un nom lisible
    // (sinon Vercel envoie `inline; filename="rapport.pdf"`, qui l'emporte
    // sur l'attribut download du lien).
    ...[
      ["rapport", "Guide-Redaction-Rapport-de-Stage.pdf"],
      ["oral", "Guide-Preparation-Oral-Stage.pdf"],
    ].map(([fichier, nom]) => ({
      source: `/stage/pdf/${fichier}.pdf`,
      headers: [{ key: "Content-Disposition", value: `attachment; filename="${nom}"` }],
    })),
  ];
}

const nextConfig: NextConfig = {
  headers: headersSecurite,
  // Les pages d'exercices sont lues sur le disque : par /cours/[fichier] qui
  // les sert, et par /prof/cours/[id] qui liste les fichiers associables au
  // cours. Sans ça elles manqueraient au bundle sur un hébergement
  // serverless — et le sélecteur du prof s'afficherait vide.
  outputFileTracingIncludes: {
    "/cours/[fichier]": ["./contenu/cours/**"],
    "/prof/cours/[id]": ["./contenu/cours/**"],
    "/stage/[[...page]]": ["./contenu/stage/**"],
    // Le sprite d'icônes (voir app/layout.tsx) est lu sur le disque depuis
    // le layout racine, donc par TOUTES les routes — sans ça, la même
    // erreur ENOENT que ci-dessus casserait le site entier en serverless
    // (déjà vu en production : le dossier public/ n'est pas inclus dans le
    // bundle d'une fonction par défaut).
    "/**": ["./public/icons/**"],
  },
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

export default withPWA(nextConfig);
