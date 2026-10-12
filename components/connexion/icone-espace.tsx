// Icônes des cinq espaces de la page de connexion : de petits dessins pleins,
// au trait sombre, sur un disque clair. Couleurs de la charte (vert, or).
export type EspaceDeConnexion = "direction" | "enseignants" | "vieScolaire" | "parents" | "eleves";

const TRAIT = { stroke: "#1b2a23", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const VERT = "#2f8f6b";
const OR = "#f4b93a";
const BLANC = "#fffdf8";

const DESSINS: Record<EspaceDeConnexion, React.ReactNode> = {
  // Direction : la boussole.
  direction: (
    <>
      <circle cx="24" cy="24" r="18" fill={OR} {...TRAIT} />
      <circle cx="24" cy="24" r="12" fill={BLANC} {...TRAIT} />
      <path d="M31 17 26.5 26.5 17 31 21.5 21.5Z" fill={VERT} {...TRAIT} strokeWidth={2} />
      <circle cx="24" cy="24" r="1.4" fill="#1b2a23" />
    </>
  ),
  // Enseignants : le tableau et sa craie.
  enseignants: (
    <>
      <rect x="7" y="9" width="34" height="25" rx="3.5" fill={VERT} {...TRAIT} />
      <path d="M13 25c2.5-8 5-8 6.5-3s4 4 5.5 0 3.5-4 5-1" fill="none" {...TRAIT} stroke={BLANC} />
      <rect x="4.5" y="34" width="39" height="6" rx="3" fill={OR} {...TRAIT} />
      <rect x="29" y="30.5" width="8" height="4" rx="1.2" fill={BLANC} {...TRAIT} strokeWidth={2} />
    </>
  ),
  // Vie scolaire : le cartable.
  vieScolaire: (
    <>
      <path d="M17.5 14v-3.5a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3V14" fill="none" {...TRAIT} />
      <rect x="7.5" y="13" width="33" height="28" rx="7" fill={VERT} {...TRAIT} />
      <path d="M7.5 22.5h33" fill="none" {...TRAIT} />
      <rect x="15.5" y="18" width="17" height="10" rx="3" fill={OR} {...TRAIT} />
      <path d="M21 23h6" fill="none" {...TRAIT} strokeWidth={2} />
    </>
  ),
  // Parents : la maison.
  parents: (
    <>
      <rect x="10" y="20" width="28" height="21" rx="2.5" fill={BLANC} {...TRAIT} />
      <path d="M24 5.5 4.5 23l4 4L24 13l15.5 14 4-4Z" fill={OR} {...TRAIT} />
      <path d="M20 41V32a4 4 0 0 1 8 0v9Z" fill={VERT} {...TRAIT} />
    </>
  ),
  // Élèves : le visage souriant sous sa casquette.
  eleves: (
    <>
      <circle cx="23" cy="27" r="15" fill={OR} {...TRAIT} />
      <path d="M8 25a15 15 0 0 1 30 0Z" fill={VERT} {...TRAIT} />
      <rect x="29" y="21" width="16" height="5.5" rx="2.75" fill={BLANC} {...TRAIT} />
      <circle cx="18" cy="31" r="1.7" fill="#1b2a23" />
      <circle cx="28" cy="31" r="1.7" fill="#1b2a23" />
      <path d="M18.5 35.5q4.5 3.5 9 0" fill="none" {...TRAIT} strokeWidth={2} />
    </>
  ),
};

export function IconeEspace({ espace, className = "h-12 w-12" }: { espace: EspaceDeConnexion; className?: string }) {
  return (
    <span className={`icone-espace flex shrink-0 items-center justify-center rounded-full bg-space-surface2 ${className}`}>
      <svg viewBox="0 0 48 48" className="h-[80%] w-[80%]" aria-hidden>
        {DESSINS[espace]}
      </svg>
    </span>
  );
}
