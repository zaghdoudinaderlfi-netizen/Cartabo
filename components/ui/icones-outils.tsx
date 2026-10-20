import type { LucideIcon } from "lucide-react";
import { IconeDessin } from "./icone-dessin";

// Icônes dessinées des outils du studio (un dessin par type de bloc) et des
// choix de « Nouveau cours » : même charte que les icônes des modules
// (icone-dessin.tsx) — formes pleines aux couleurs de Cartabo, cernées d'un
// trait sombre, sur une grille de 48. Rangées par type, pas par icône lucide :
// une même icône lucide sert parfois à un autre module (ListChecks = la mise en route).
const TRAIT = { stroke: "var(--cb-trait, #1b2a23)", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const FIN = { ...TRAIT, strokeWidth: 2 } as const;
const NU = { ...TRAIT, fill: "none" } as const;
const ENCRE = "var(--cb-trait, #1b2a23)";
const V = "#2f8f6b";
const O = "#f4b93a";
const B = "#fffdf8";
const R = "#e3793b";

/** Une page : feuille crème au coin replié jaune. */
const page = (
  <>
    <path d="M11 5h18l9 9v26.5a3.5 3.5 0 0 1-3.5 3.5h-23A3.5 3.5 0 0 1 8 40.5v-32A3.5 3.5 0 0 1 11 5Z" fill={B} {...TRAIT} />
    <path d="M29 5v6.5a2.5 2.5 0 0 0 2.5 2.5H38Z" fill={O} {...TRAIT} />
  </>
);

export const DESSINS_OUTILS: Record<string, React.ReactNode> = {
  titre: (
    <>
      <rect x="5" y="7" width="38" height="34" rx="5" fill={B} {...TRAIT} />
      <path d="M14 15h20M24 15v19" {...NU} stroke={V} strokeWidth={5} />
      <circle cx="36" cy="34" r="3" fill={O} {...FIN} />
    </>
  ),
  texte: (
    <>
      {page}
      <path d="M14 21h17M14 27.5h17M14 34h11" {...NU} stroke={V} strokeWidth={3} />
    </>
  ),
  encadre: (
    <>
      <rect x="5" y="8" width="38" height="32" rx="5" fill={O} {...TRAIT} />
      <rect x="11" y="14" width="26" height="20" rx="3" fill={B} {...FIN} />
      <path d="M17 21h14M17 27h9" {...NU} stroke={V} strokeWidth={3} />
    </>
  ),
  image: (
    <>
      <rect x="5" y="8" width="38" height="32" rx="5" fill={B} {...TRAIT} />
      <circle cx="16" cy="18" r="4" fill={O} {...FIN} />
      <path d="M7 36.5 18 26l7 6.5 6-5.5 10 9V40H7Z" fill={V} {...TRAIT} />
    </>
  ),
  "image-legendee": (
    <>
      <rect x="4" y="5" width="34" height="27" rx="4.5" fill={B} {...TRAIT} />
      <circle cx="14" cy="14" r="3.5" fill={O} {...FIN} />
      <path d="M6 29 15 21l6 5 5-4 10 8.5" fill={V} {...TRAIT} />
      <path d="M26 30h13.5l4.5 6-4.5 6H26a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3Z" fill={R} {...TRAIT} />
      <circle cx="29" cy="36" r="1.8" fill={B} />
    </>
  ),
  video: (
    <>
      <rect x="5" y="15" width="38" height="27" rx="4.5" fill={B} {...TRAIT} />
      <path d="M5 15 9 6h32l2 9Z" fill={O} {...TRAIT} />
      <path d="m15 6-3 9M25 6l-3 9M35 6l-3 9" {...NU} strokeWidth={2} />
      <path d="M20.5 22.5v13l11-6.5Z" fill={V} {...TRAIT} />
    </>
  ),
  lien: (
    <>
      <path d="M21 15.5 25.5 11a8 8 0 0 1 11.3 11.3L32 27" {...NU} stroke={ENCRE} strokeWidth={9} />
      <path d="M21 15.5 25.5 11a8 8 0 0 1 11.3 11.3L32 27" {...NU} stroke={O} strokeWidth={4.5} />
      <path d="M27 32.5 22.5 37a8 8 0 0 1-11.3-11.3L16 21" {...NU} stroke={ENCRE} strokeWidth={9} />
      <path d="M27 32.5 22.5 37a8 8 0 0 1-11.3-11.3L16 21" {...NU} stroke={V} strokeWidth={4.5} />
      <path d="m19 29 10-10" {...NU} strokeWidth={3} />
    </>
  ),
  separateur: (
    <>
      <path d="M5 24h12M31 24h12" {...NU} strokeWidth={3.5} />
      <path d="M24 15 33 24l-9 9-9-9Z" fill={O} {...TRAIT} />
      <circle cx="24" cy="24" r="2.5" fill={V} />
    </>
  ),
  qcm: (
    <>
      <rect x="5" y="5" width="38" height="38" rx="5.5" fill={B} {...TRAIT} />
      <circle cx="14" cy="15" r="3.5" fill={B} {...FIN} />
      <circle cx="14" cy="24.5" r="3.5" fill={V} {...FIN} />
      <circle cx="14" cy="34" r="3.5" fill={B} {...FIN} />
      <path d="M22 15h13M22 24.5h13M22 34h9" {...NU} strokeWidth={2.5} />
      <path d="m12.3 24.5 1.3 1.3 2.4-2.6" {...NU} stroke={B} strokeWidth={1.6} />
    </>
  ),
  trous: (
    <>
      <rect x="4" y="9" width="40" height="30" rx="5" fill={B} {...TRAIT} />
      <path d="M10 19h7M10 29h12" {...NU} stroke={V} strokeWidth={3} />
      <rect x="21" y="14.5" width="17" height="9" rx="2.5" fill={O} {...FIN} />
      <path d="M29.5 26.5v7" {...NU} strokeWidth={2.5} />
    </>
  ),
  "vrai-faux": (
    <>
      <circle cx="15" cy="24" r="11" fill={V} {...TRAIT} />
      <path d="m10 24.5 3.5 3.5 6.5-7" {...NU} stroke={B} strokeWidth={3.5} />
      <circle cx="34" cy="24" r="10" fill={R} {...TRAIT} />
      <path d="m30 20 8 8M38 20l-8 8" {...NU} stroke={B} strokeWidth={3.5} />
    </>
  ),
  association: (
    <>
      <path d="M13 13c13 0 9 22 22 22" {...NU} strokeWidth={3} strokeDasharray="0.1 6" />
      <path d="M13 35c10 0 12-22 22-22" {...NU} strokeWidth={3} />
      <rect x="4" y="7" width="12" height="12" rx="3.5" fill={O} {...TRAIT} />
      <rect x="4" y="29" width="12" height="12" rx="3.5" fill={V} {...TRAIT} />
      <circle cx="37" cy="13" r="6.5" fill={V} {...TRAIT} />
      <circle cx="37" cy="35" r="6.5" fill={O} {...TRAIT} />
    </>
  ),
  ordre: (
    <>
      <rect x="4" y="6" width="27" height="9" rx="3" fill={V} {...TRAIT} />
      <rect x="4" y="19.5" width="27" height="9" rx="3" fill={O} {...TRAIT} />
      <rect x="4" y="33" width="27" height="9" rx="3" fill={B} {...TRAIT} />
      <path d="M39.5 8v31M35 34.5l4.5 4.5 4.5-4.5M35 12.5 39.5 8l4.5 4.5" {...NU} strokeWidth={2.5} />
    </>
  ),
  "reponse-libre": (
    <>
      <path d="M9.5 6h26A4.5 4.5 0 0 1 40 10.5v18a4.5 4.5 0 0 1-4.5 4.5H19l-8 7v-7H9.5A4.5 4.5 0 0 1 5 28.5v-18A4.5 4.5 0 0 1 9.5 6Z" fill={B} {...TRAIT} />
      <path d="M12 15h20M12 22h12" {...NU} stroke={V} strokeWidth={3} />
      <path d="m30 39 12.5-12.5 3.5 3.5L33.5 42.5 29 43.5Z" fill={O} {...TRAIT} />
    </>
  ),
  depot: (
    <>
      <path d="M4 29h11l3 5h12l3-5h11v9.5A4.5 4.5 0 0 1 39.5 43h-31A4.5 4.5 0 0 1 4 38.5Z" fill={V} {...TRAIT} />
      <path d="M17 24.5V13h-6L24 3l13 10h-6v11.5Z" fill={O} {...TRAIT} />
    </>
  ),
  document: (
    <>
      {page}
      <path d="M14 18.5h10" {...NU} strokeWidth={2.5} />
      <rect x="13" y="24" width="20" height="6" rx="2" fill={V} {...FIN} />
      <path d="M14 36h6" {...NU} strokeWidth={2.5} />
      <rect x="23" y="33.5" width="10" height="5" rx="1.8" fill={O} {...FIN} />
    </>
  ),
  bibliotheque: (
    <>
      <rect x="5" y="9" width="9" height="33" rx="2.5" fill={V} {...TRAIT} />
      <rect x="15.5" y="5" width="9" height="37" rx="2.5" fill={O} {...TRAIT} />
      <path d="m27 11.5 8.5-2.5 8 30.5-8.5 2.5Z" fill={R} {...TRAIT} />
      <path d="M8 16h3M18.5 12h3M8 35h3M18.5 35h3" {...NU} stroke={B} strokeWidth={2.5} />
    </>
  ),
  python: (
    <>
      <rect x="4" y="7" width="40" height="34" rx="5.5" fill={V} {...TRAIT} />
      <path d="M4 15.5h40" {...NU} />
      <circle cx="9.5" cy="11.3" r="1.6" fill={O} />
      <circle cx="15" cy="11.3" r="1.6" fill={B} />
      <path d="m11 22.5 6 5-6 5" {...NU} stroke={B} strokeWidth={3.5} />
      <path d="M22 33h13" {...NU} stroke={O} strokeWidth={3.5} />
    </>
  ),
  html: (
    <>
      <rect x="4" y="7" width="40" height="34" rx="5.5" fill={B} {...TRAIT} />
      <path d="M9.5 7h29A5.5 5.5 0 0 1 44 12.5V16H4v-3.5A5.5 5.5 0 0 1 9.5 7Z" fill={V} {...TRAIT} />
      <path d="m17.5 22.5-6 6 6 6M30.5 22.5l6 6-6 6" {...NU} stroke={V} strokeWidth={3} />
      <path d="m26 21.5-4 14" {...NU} stroke={R} strokeWidth={3} />
    </>
  ),
  minuteur: (
    <>
      <path d="M20 4h8M24 4v5" {...NU} strokeWidth={3} />
      <circle cx="24" cy="27" r="17" fill={B} {...TRAIT} />
      <path d="M24 27V17.5A9.5 9.5 0 0 1 33.5 27Z" fill={O} {...FIN} />
      <path d="M24 27v-9.5" {...NU} stroke={V} strokeWidth={3.5} />
      <path d="m36 12 3-3" {...NU} strokeWidth={3} />
      <circle cx="24" cy="27" r="2.5" fill={V} {...FIN} />
    </>
  ),
};

/** « Nouveau cours » : cours vide, modèle, copie, import de documents. */
export const DESSINS_DEPART: Record<"vide" | "modele" | "copie" | "importer", React.ReactNode> = {
  vide: (
    <>
      {page}
      <circle cx="34" cy="35" r="9" fill={V} {...TRAIT} />
      <path d="M34 30.5v9M29.5 35h9" {...NU} stroke={B} strokeWidth={3} />
    </>
  ),
  modele: (
    <>
      <rect x="5" y="5" width="38" height="38" rx="5.5" fill={B} {...TRAIT} />
      <rect x="10" y="10" width="28" height="9" rx="2.5" fill={V} {...FIN} />
      <rect x="10" y="23" width="12" height="15" rx="2.5" fill={O} {...FIN} />
      <path d="M27 25h11M27 31h11M27 37h7" {...NU} strokeWidth={2.5} />
    </>
  ),
  copie: (
    <>
      <rect x="13" y="4" width="28" height="33" rx="4" fill={O} {...TRAIT} />
      <rect x="7" y="11" width="28" height="33" rx="4" fill={B} {...TRAIT} />
      <path d="M13 21h16M13 27.5h16M13 34h10" {...NU} stroke={V} strokeWidth={3} />
    </>
  ),
  importer: (
    <>
      {page}
      <circle cx="33" cy="34" r="10" fill={V} {...TRAIT} />
      <path d="M33 39v-9.5M28.5 33.5 33 29l4.5 4.5" {...NU} stroke={B} strokeWidth={3} />
    </>
  ),
};

/** L'icône d'un outil du studio : son dessin Cartabo, sinon l'icône lucide de son registre. */
export function IconeOutil({ type, icone: Icone, taille = 24, className = "" }: { type: string; icone: LucideIcon; taille?: number; className?: string }) {
  const dessin = DESSINS_OUTILS[type];
  if (dessin) return <IconeDessin dessin={dessin} taille={taille} className={className} />;
  return <Icone width={taille} height={taille} className={className} strokeWidth={1.75} aria-hidden />;
}
