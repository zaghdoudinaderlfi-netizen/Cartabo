import { Accessibility, BookOpen, CalendarCheck2, CalendarClock, Dices, Hand, Inbox, KeyRound, LifeBuoy, Link2, ListChecks, Mic, ScrollText, Sparkles, Users, Utensils, Video, Wrench, Zap, type LucideIcon } from "lucide-react";
import type { IconName } from "./Icon";

// Icônes dessinées des modules : formes pleines aux couleurs de la charte, cernées
// d'un trait sombre — le style des icônes de la page de connexion
// (components/connexion/icone-espace.tsx). Elles servent sur les pastilles des
// modules (menu, tableaux de bord, accueil), par IconeModule. Les petits signes
// d'interface (chevron, valider, fermer…) restent ceux de Icon.tsx.
const TRAIT = { stroke: "var(--cb-trait, #1b2a23)", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const FIN = { ...TRAIT, strokeWidth: 2 } as const;
const NU = { ...TRAIT, fill: "none" } as const;
const ENCRE = "var(--cb-trait, #1b2a23)";
const V = "#2f8f6b";
const O = "#f4b93a";
const B = "#fffdf8";
const R = "#e3793b";

export const DESSINS: Partial<Record<IconName, React.ReactNode>> = {
  accueil: (
    <>
      <rect x="10" y="20" width="28" height="21" rx="2.5" fill={B} {...TRAIT} />
      <path d="M24 5.5 4.5 23l4 4L24 13l15.5 14 4-4Z" fill={O} {...TRAIT} />
      <path d="M20 41v-9a4 4 0 0 1 8 0v9Z" fill={V} {...TRAIT} />
    </>
  ),
  "cahier-textes": (
    <>
      <rect x="9" y="6" width="30" height="36" rx="4.5" fill={V} {...TRAIT} />
      <path d="M13.5 6H18v36h-4.5A4.5 4.5 0 0 1 9 37.5v-27A4.5 4.5 0 0 1 13.5 6Z" fill={O} {...TRAIT} />
      <path d="M24 16h9M24 23h9" {...NU} stroke={B} />
    </>
  ),
  devoirs: (
    <>
      <rect x="8" y="9" width="32" height="33" rx="4.5" fill={B} {...TRAIT} />
      <rect x="17" y="5" width="14" height="9" rx="3.5" fill={O} {...TRAIT} />
      <path d="m15.5 27 6 6 11-12" {...NU} stroke={V} strokeWidth={4} />
    </>
  ),
  notes: (
    <>
      <rect x="7" y="6" width="27" height="36" rx="4.5" fill={B} {...TRAIT} />
      <path d="M13 15h14M13 22h8" {...NU} strokeWidth={2} />
      <circle cx="33" cy="32" r="10" fill={O} {...TRAIT} />
      <path d="m33 26 1.8 3.9 4.2.4-3.2 2.8 1 4.1-3.8-2.2-3.8 2.2 1-4.1-3.2-2.8 4.2-.4Z" fill={B} {...FIN} strokeWidth={1.5} />
    </>
  ),
  absences: (
    <>
      <path d="M5 41c0-9 6-14.5 14-14.5S33 32 33 41Z" fill={V} {...TRAIT} />
      <circle cx="19" cy="15" r="8.5" fill={O} {...TRAIT} />
      <circle cx="35" cy="33" r="9" fill={R} {...TRAIT} />
      <path d="M30.5 33h9" {...NU} stroke={B} strokeWidth={3} />
    </>
  ),
  appel: (
    <>
      <rect x="6" y="6" width="36" height="36" rx="5.5" fill={B} {...TRAIT} />
      <path d="m12 15.5 2.8 2.8 4.7-5.3M12 24.5l2.8 2.8 4.7-5.3" {...NU} stroke={V} strokeWidth={3} />
      <circle cx="15.5" cy="34" r="3" fill={O} {...FIN} />
      <path d="M25 16h11M25 25h11M25 34h11" {...NU} strokeWidth={2} />
    </>
  ),
  bulletins: (
    <>
      <path d="M12.5 6H29l10 10v21.5A4.5 4.5 0 0 1 34.5 42h-22A4.5 4.5 0 0 1 8 37.5v-27A4.5 4.5 0 0 1 12.5 6Z" fill={B} {...TRAIT} />
      <path d="M29 6v6a4 4 0 0 0 4 4h6Z" fill={O} {...TRAIT} />
      <path d="M14 24h17M14 30h17" {...NU} strokeWidth={2} />
      <path d="M14 36h8" {...NU} stroke={V} strokeWidth={3} />
    </>
  ),
  cours: (
    <>
      <path d="M24 34v7M16 41h16" {...NU} />
      <rect x="5" y="7" width="38" height="27" rx="4.5" fill={V} {...TRAIT} />
      <path d="M20 14.5v12l10.5-6Z" fill={B} {...FIN} />
    </>
  ),
  quiz: (
    <>
      <path d="M24 6c10.5 0 18 6.8 18 15.5S34.5 37 24 37c-2 0-4-.3-5.8-.8L10.5 41l1.7-7.3C8.3 30.8 6 26.5 6 21.5 6 12.8 13.5 6 24 6Z" fill={O} {...TRAIT} />
      <path d="M19.5 17.5a4.5 4.5 0 1 1 6.7 3.9c-1.6.9-2.2 1.8-2.2 3.4" {...NU} strokeWidth={3} />
      <circle cx="24" cy="30" r="1.9" fill={ENCRE} />
    </>
  ),
  fiches: (
    <>
      <rect x="6" y="5" width="25" height="31" rx="4.5" fill={O} {...TRAIT} />
      <rect x="17" y="12" width="25" height="31" rx="4.5" fill={B} {...TRAIT} />
      <path d="M23 21h13M23 28h13" {...NU} strokeWidth={2} />
      <path d="M23 35h7" {...NU} stroke={V} strokeWidth={3} />
    </>
  ),
  messages: (
    <>
      <rect x="18" y="5" width="25" height="19" rx="5.5" fill={O} {...TRAIT} />
      <path d="M9 15h19a4.5 4.5 0 0 1 4.5 4.5v12A4.5 4.5 0 0 1 28 36h-9l-7 6v-6H9a4.5 4.5 0 0 1-4.5-4.5v-12A4.5 4.5 0 0 1 9 15Z" fill={V} {...TRAIT} />
      <circle cx="12.5" cy="25.5" r="1.9" fill={B} />
      <circle cx="18.5" cy="25.5" r="1.9" fill={B} />
      <circle cx="24.5" cy="25.5" r="1.9" fill={B} />
    </>
  ),
  notifications: (
    <>
      <path d="M18.5 37.5h11a5.5 5.5 0 0 1-11 0Z" fill={V} {...TRAIT} />
      <path d="M24 5a3 3 0 0 1 3 3v1.3a12 12 0 0 1 9 11.6V29l4.2 5.8a1.7 1.7 0 0 1-1.4 2.7H9.2a1.7 1.7 0 0 1-1.4-2.7L12 29v-8.1a12 12 0 0 1 9-11.6V8a3 3 0 0 1 3-3Z" fill={O} {...TRAIT} />
    </>
  ),
  profil: (
    <>
      <circle cx="24" cy="24" r="18.5" fill={B} {...TRAIT} />
      <path d="M11 37c2.6-6 7.2-9 13-9s10.4 3 13 9a18.5 18.5 0 0 1-26 0Z" fill={V} {...TRAIT} />
      <circle cx="24" cy="18.5" r="6.5" fill={O} {...TRAIT} />
    </>
  ),
  classes: (
    <>
      <path d="M3.5 39c0-6 3.3-10 7.8-10 1.6 0 3 .5 4.2 1.4-2.1 2.3-3.4 5.2-3.6 8.6ZM44.5 39c0-6-3.3-10-7.8-10-1.6 0-3 .5-4.2 1.4 2.1 2.3 3.4 5.2 3.6 8.6Z" fill={B} {...TRAIT} />
      <circle cx="11" cy="20" r="5" fill={O} {...TRAIT} />
      <circle cx="37" cy="20" r="5" fill={O} {...TRAIT} />
      <path d="M11.5 41c0-8 5.2-13 12.5-13s12.5 5 12.5 13Z" fill={V} {...TRAIT} />
      <circle cx="24" cy="15.5" r="7" fill={O} {...TRAIT} />
    </>
  ),
  evaluations: (
    <>
      <rect x="6" y="6" width="26" height="36" rx="4.5" fill={B} {...TRAIT} />
      <path d="M12 15h13M12 22h8" {...NU} strokeWidth={2} />
      <path d="m23 41 2.6-8.9L37.5 20.2l6.3 6.3L31.9 38.4Z" fill={O} {...TRAIT} />
      <path d="m23 41 2.6-8.9 6.3 6.3Z" fill={B} {...FIN} />
    </>
  ),
  statistiques: (
    <>
      <rect x="5" y="25" width="10" height="17" rx="2.5" fill={O} {...TRAIT} />
      <rect x="19" y="7" width="10" height="35" rx="2.5" fill={V} {...TRAIT} />
      <rect x="33" y="16" width="10" height="26" rx="2.5" fill={B} {...TRAIT} />
    </>
  ),
  etablissement: (
    <>
      <path d="M24 9V3.5l6 2.3-6 2.3" fill={R} {...FIN} />
      <rect x="7" y="21" width="34" height="21" rx="2.5" fill={B} {...TRAIT} />
      <path d="M24 8 4 22.5h40Z" fill={O} {...TRAIT} />
      <path d="M20 42v-8a4 4 0 0 1 8 0v8Z" fill={V} {...TRAIT} />
      <rect x="11.5" y="27" width="5" height="6" rx="1.2" fill={V} {...FIN} />
      <rect x="31.5" y="27" width="5" height="6" rx="1.2" fill={V} {...FIN} />
    </>
  ),
  "emploi-du-temps": (
    <>
      <rect x="6" y="9" width="36" height="33" rx="5.5" fill={B} {...TRAIT} />
      <path d="M11.5 9h25A5.5 5.5 0 0 1 42 14.5V20H6v-5.5A5.5 5.5 0 0 1 11.5 9Z" fill={V} {...TRAIT} />
      <path d="M15 5v8M33 5v8" {...NU} strokeWidth={3} />
      <rect x="12" y="25" width="6.5" height="5" rx="1.3" fill={O} {...FIN} strokeWidth={1.7} />
      <rect x="21.5" y="25" width="6.5" height="5" rx="1.3" fill={V} {...FIN} strokeWidth={1.7} />
      <rect x="12" y="33" width="6.5" height="5" rx="1.3" fill={V} {...FIN} strokeWidth={1.7} />
      <rect x="30.5" y="33" width="6.5" height="5" rx="1.3" fill={O} {...FIN} strokeWidth={1.7} />
    </>
  ),
  parents: (
    <>
      <path d="M3.5 41c0-9 5.5-15 13-15s13 6 13 15Z" fill={V} {...TRAIT} />
      <circle cx="16.5" cy="13.5" r="7.5" fill={O} {...TRAIT} />
      <path d="M24.5 41c0-6 4-10 10-10s10 4 10 10Z" fill={B} {...TRAIT} />
      <circle cx="34.5" cy="24.5" r="5.5" fill={O} {...TRAIT} />
    </>
  ),
  "vie-scolaire": (
    <>
      <rect x="6" y="11" width="36" height="31" rx="5.5" fill={V} {...TRAIT} />
      <rect x="19" y="5" width="10" height="10" rx="3.5" fill={O} {...TRAIT} />
      <circle cx="17.5" cy="24.5" r="4.5" fill={B} {...FIN} />
      <path d="M10.5 36c1-4 3.6-6 7-6s6 2 7 6Z" fill={B} {...FIN} />
      <path d="M30 23h7M30 30h7" {...NU} stroke={B} />
    </>
  ),
  documents: (
    <>
      <path d="M4.5 13.5A3.5 3.5 0 0 1 8 10h9.5l4.5 5.5h18a3.5 3.5 0 0 1 3.5 3.5v3h-39Z" fill={O} {...TRAIT} />
      <rect x="4.5" y="17" width="39" height="24.5" rx="4.5" fill={V} {...TRAIT} />
      <rect x="10.5" y="31" width="13" height="5.5" rx="2.75" fill={B} {...FIN} strokeWidth={1.7} />
    </>
  ),
  annonces: (
    <>
      <path d="M13.5 30h7l2 9.5a2.2 2.2 0 0 1-2.1 2.7h-2.2a2.2 2.2 0 0 1-2.1-1.7Z" fill={V} {...TRAIT} />
      <path d="M5.5 19.5A3.5 3.5 0 0 1 9 16h6.5l14.8-8a1.6 1.6 0 0 1 2.4 1.4v27.2a1.6 1.6 0 0 1-2.4 1.4L15.5 30H9a3.5 3.5 0 0 1-3.5-3.5Z" fill={O} {...TRAIT} />
      <path d="M37.5 18.5a6.5 6.5 0 0 1 0 9M41 14.5a12 12 0 0 1 0 17" {...NU} stroke={V} strokeWidth={3} />
    </>
  ),
};

// Les mêmes dessins pour les modules qui passaient par une icône lucide (cantine, casier, oral…).
export const DESSINS_LUCIDE = new Map<LucideIcon, React.ReactNode>([
  [
    // Mise en route : la fusée.
    ListChecks,
    <>
      <path d="m17 26-6.5 7 6.5 2ZM31 26l6.5 7-6.5 2Z" fill={O} {...TRAIT} />
      <path d="M19.5 33h9L24 43Z" fill={R} {...TRAIT} />
      <path d="M24 4c7.5 5.5 9.5 14 7 29H17c-2.5-15-.5-23.5 7-29Z" fill={B} {...TRAIT} />
      <circle cx="24" cy="18" r="4" fill={V} {...TRAIT} />
    </>,
  ],
  [
    Utensils,
    <>
      <circle cx="25" cy="24" r="11.5" fill={B} {...TRAIT} />
      <circle cx="25" cy="24" r="6" fill={O} {...FIN} />
      <path d="M5 7v8a3.5 3.5 0 0 0 7 0V7M8.5 7v34" {...NU} />
      <path d="M43 7c-3.5 3-4.5 8-4.5 15H43ZM43 7v34" fill={B} {...TRAIT} />
    </>,
  ],
  [
    BookOpen,
    <>
      <path d="M24 12C19.5 8.5 13 7.5 5 8.5v27c8-1 14.5 0 19 3.5Z" fill={B} {...TRAIT} />
      <path d="M24 12c4.5-3.5 11-4.5 19-3.5v27c-8-1-14.5 0-19 3.5Z" fill={O} {...TRAIT} />
      <path d="M11 17c3-.2 5.5.2 8 1.2M11 24c3-.2 5.5.2 8 1.2" {...NU} stroke={V} />
    </>,
  ],
  [
    Users,
    <>
      <path d="M5 41c0-9 6-14.5 14-14.5S33 32 33 41Z" fill={V} {...TRAIT} />
      <circle cx="19" cy="15" r="8.5" fill={O} {...TRAIT} />
      <circle cx="35" cy="33" r="9" fill={B} {...TRAIT} />
      <path d="M30.5 33h9M35 28.5v9" {...NU} stroke={V} strokeWidth={3} />
    </>,
  ],
  [
    KeyRound,
    <>
      <path d="m21 22 21 21h-7.5v-5.5H29V32h-4.5l-7-7Z" fill={B} {...TRAIT} />
      <circle cx="16" cy="17" r="11" fill={O} {...TRAIT} />
      <circle cx="13.5" cy="14.5" r="3.2" fill={B} {...FIN} />
    </>,
  ],
  [
    Accessibility,
    <>
      <circle cx="24" cy="24" r="18.5" fill={V} {...TRAIT} />
      <circle cx="24" cy="13.5" r="3.2" fill={B} />
      <path d="M14 20h20M24 20v9M24 29l-5.5 9M24 29l5.5 9" {...NU} stroke={B} strokeWidth={3.5} />
    </>,
  ],
  [
    Inbox,
    <>
      <path d="m5.5 26 6.5-17h24l6.5 17Z" fill={B} {...TRAIT} />
      <path d="M5.5 26H17a7 7 0 0 0 14 0h11.5v10.5A4.5 4.5 0 0 1 38 41H10a4.5 4.5 0 0 1-4.5-4.5Z" fill={O} {...TRAIT} />
    </>,
  ],
  [
    Mic,
    <>
      <path d="M10 22a14 14 0 0 0 28 0M24 36v7M16.5 43h15" {...NU} />
      <rect x="16.5" y="4.5" width="15" height="25" rx="7.5" fill={O} {...TRAIT} />
      <path d="M21 13h6M21 19h6" {...NU} stroke={B} strokeWidth={2} />
    </>,
  ],
  [
    Link2,
    <>
      <rect x="4.5" y="16.5" width="22" height="15" rx="7.5" fill={O} {...TRAIT} />
      <rect x="21.5" y="16.5" width="22" height="15" rx="7.5" fill={V} {...TRAIT} />
      <path d="M16 24h16" {...NU} stroke={B} strokeWidth={3.5} />
    </>,
  ],
  [
    Video,
    <>
      <path d="m30 22 12.5-7v18L30 26Z" fill={O} {...TRAIT} />
      <rect x="5" y="11" width="27" height="26" rx="5.5" fill={V} {...TRAIT} />
      <circle cx="12.5" cy="18.5" r="2.3" fill={B} />
    </>,
  ],
  [
    LifeBuoy,
    <>
      <circle cx="24" cy="24" r="18.5" fill={R} {...TRAIT} />
      <path d="m11 11 8 8M37 11l-8 8M11 37l8-8M37 37l-8-8" {...NU} stroke={B} strokeWidth={7} strokeLinecap="butt" />
      <circle cx="24" cy="24" r="18.5" {...NU} />
      <circle cx="24" cy="24" r="7.5" fill={B} {...TRAIT} />
    </>,
  ],
  [
    Sparkles,
    <>
      <path d="M21 5c1.5 9.5 5.5 13.5 15 15-9.5 1.5-13.5 5.5-15 15-1.5-9.5-5.5-13.5-15-15 9.5-1.5 13.5-5.5 15-15Z" fill={O} {...TRAIT} />
      <path d="M37 28c.8 4.2 2.3 5.7 6.5 6.5-4.2.8-5.7 2.3-6.5 6.5-.8-4.2-2.3-5.7-6.5-6.5 4.2-.8 5.7-2.3 6.5-6.5Z" fill={V} {...FIN} />
    </>,
  ],
  [
    ScrollText,
    <>
      <rect x="10" y="9" width="28" height="33" rx="4.5" fill={B} {...TRAIT} />
      <rect x="5.5" y="5.5" width="37" height="9" rx="4.5" fill={O} {...TRAIT} />
      <path d="M16 22h16M16 28h16" {...NU} strokeWidth={2} />
      <path d="M16 34h8" {...NU} stroke={V} strokeWidth={3} />
    </>,
  ],
  [
    Hand,
    <>
      <path d="M15 43c-5-4-8-9.5-8-16.5V17a3.5 3.5 0 0 1 7 0v7h1V9a3.5 3.5 0 0 1 7 0v13h1V7a3.5 3.5 0 0 1 7 0v15h1V12a3.5 3.5 0 0 1 7 0v17c0 8-4 14-11 14Z" fill={O} {...TRAIT} />
    </>,
  ],
  [
    Dices,
    <>
      <rect x="6.5" y="6.5" width="35" height="35" rx="8" fill={B} {...TRAIT} />
      <circle cx="16" cy="16" r="3" fill={V} />
      <circle cx="32" cy="16" r="3" fill={V} />
      <circle cx="24" cy="24" r="3" fill={R} />
      <circle cx="16" cy="32" r="3" fill={V} />
      <circle cx="32" cy="32" r="3" fill={V} />
    </>,
  ],
  [
    Zap,
    <>
      <path d="M28 4 8 27h12.5L17 44l22-25H26.5Z" fill={O} {...TRAIT} />
    </>,
  ],
  [
    // Outils : la boîte à outils.
    Wrench,
    <>
      <path d="M16.5 17v-5.5a3.5 3.5 0 0 1 3.5-3.5h8a3.5 3.5 0 0 1 3.5 3.5V17" {...NU} />
      <rect x="4.5" y="16" width="39" height="25" rx="4.5" fill={V} {...TRAIT} />
      <path d="M4.5 27h39" {...NU} />
      <rect x="19.5" y="23" width="9" height="8" rx="2.5" fill={O} {...TRAIT} />
    </>,
  ],
  [
    CalendarClock,
    <>
      <rect x="5" y="9" width="33" height="31" rx="5.5" fill={B} {...TRAIT} />
      <path d="M10.5 9h22A5.5 5.5 0 0 1 38 14.5V19H5v-4.5A5.5 5.5 0 0 1 10.5 9Z" fill={V} {...TRAIT} />
      <path d="M13 5v8M30 5v8" {...NU} strokeWidth={3} />
      <circle cx="34" cy="33" r="10" fill={O} {...TRAIT} />
      <path d="M34 28v5.5l3.5 2" {...NU} />
    </>,
  ],
  [
    CalendarCheck2,
    <>
      <rect x="5" y="9" width="33" height="31" rx="5.5" fill={B} {...TRAIT} />
      <path d="M10.5 9h22A5.5 5.5 0 0 1 38 14.5V19H5v-4.5A5.5 5.5 0 0 1 10.5 9Z" fill={V} {...TRAIT} />
      <path d="M13 5v8M30 5v8" {...NU} strokeWidth={3} />
      <circle cx="34" cy="33" r="10" fill={O} {...TRAIT} />
      <path d="m29.5 33 3.2 3.2 5.8-6.4" {...NU} strokeWidth={3} />
    </>,
  ],
]);


export function IconeDessin({ dessin, taille, className = "" }: { dessin: React.ReactNode; taille: number; className?: string }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 48 48" aria-hidden focusable="false" className={`shrink-0 ${className}`}>
      {dessin}
    </svg>
  );
}
