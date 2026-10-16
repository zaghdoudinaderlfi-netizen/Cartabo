import { useId } from "react";

/**
 * Logo Cartabo animé, pour le chargement des pages. Le cartable se monte une
 * fois (anse tracée, corps qui se pose, rabat qui se ferme, fermoir qui
 * s'enclenche), puis, tant que la page charge, il sautille, son fermoir
 * pulse et un reflet le traverse. Animation en CSS (app/globals.css,
 * « logo-anime ») : rien à télécharger, net à toutes les tailles, immobile
 * si l'appareil demande moins d'animations.
 */
export function LogoAnime({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const forme = `forme-${id}`;
  const corps = "M28 22 H68 a14 14 0 0 1 14 14 V45 a12 12 0 0 1 -12 12 H26 a12 12 0 0 1 -12 -12 V36 a14 14 0 0 1 14 -14 z";
  const bas = "M14 57.04 A17 17 0 0 0 26 62 H70 A17 17 0 0 0 82 57.04 V76 a14 14 0 0 1 -14 14 H28 a14 14 0 0 1 -14 -14 z";

  return (
    <svg viewBox="0 0 96 96" aria-hidden className={`logo-anime ${className}`}>
      <defs>
        <clipPath id={forme}>
          <path d={corps} />
          <path d={bas} />
        </clipPath>
      </defs>
      <g className="logo-anime-sac">
        <path className="logo-anime-anse" d="M37 24 V20 a8 8 0 0 1 8 -8 h6 a8 8 0 0 1 8 8 V24" pathLength={1} fill="none" stroke="rgb(var(--vert))" strokeWidth="7" strokeLinecap="round" />
        <path className="logo-anime-bas" d={bas} fill="rgb(var(--vert))" />
        <path className="logo-anime-rabat" d={corps} fill="rgb(var(--vert))" />
        <g clipPath={`url(#${forme})`}>
          <rect className="logo-anime-reflet" x="-40" y="0" width="22" height="96" fill="#FFFFFF" transform="skewX(-20)" />
        </g>
        <rect className="logo-anime-fermoir" x="41" y="49" width="14" height="22" rx="7" fill="rgb(var(--cuir))" />
      </g>
    </svg>
  );
}
