export type EtatHibou =
  | "idle"
  | "reflechit"
  | "pense"
  | "lunettes"
  | "bravo"
  // États de la page de connexion (app/connexion/scene-hibou.tsx) :
  | "suit" // suit la saisie du regard (décalage : variable CSS --hibou-regard-x)
  | "cache" // se cache les yeux pendant la saisie du mot de passe
  | "coucou"; // regarde entre ses ailes quand le mot de passe est affiché

const CLASSE_ETAT: Record<EtatHibou, string> = {
  idle: "",
  reflechit: "hibou-state-reflechit",
  pense: "hibou-state-pense",
  lunettes: "hibou-state-lunettes",
  bravo: "hibou-state-bravo",
  suit: "hibou-state-suit",
  cache: "hibou-state-cache",
  coucou: "hibou-state-coucou",
};

/**
 * Hibou-tuteur, mascotte de la fonctionnalité tuteur IA — repris de la
 * maquette fournie (bob/clignement en continu, + 4 états pilotables par
 * classe CSS : reflechit/pense/lunettes/bravo). Animations et couleurs
 * définies dans app/globals.css sous `.hibou-tuteur-wrap`. Les couleurs sont
 * des valeurs fixes (pas les tokens clair/sombre du site) : c'est l'identité
 * visuelle propre à cette mascotte, comme le hero "arcade" de la page
 * d'accueil.
 */
export function HibouTuteur({
  etat = "idle",
  className,
}: {
  etat?: EtatHibou;
  /** Dimensionner via des classes Tailwind (ex: "h-20 w-20") — le SVG remplit la boîte. */
  className?: string;
}) {
  return (
    <div
      className={`hibou-tuteur-wrap ${CLASSE_ETAT[etat]} ${className ?? ""}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 200 200" width="100%" height="100%">
        {/* ombre au sol */}
        <ellipse cx="100" cy="188" rx="46" ry="7" fill="#000" opacity="0.18" />

        {/* pieds */}
        <path d="M84 172 L84 182 M80 182 L88 182" stroke="#b45309" strokeWidth="4" strokeLinecap="round" />
        <path d="M116 172 L116 182 M112 182 L120 182" stroke="#b45309" strokeWidth="4" strokeLinecap="round" />

        {/* corps */}
        <ellipse cx="100" cy="120" rx="58" ry="62" fill="url(#hibouBodyGrad)" />
        <ellipse cx="100" cy="132" rx="38" ry="42" fill="#fff8ec" />

        {/* aile gauche */}
        <g className="hibou-wing-left" style={{ transformOrigin: "64px 118px" }}>
          <ellipse cx="58" cy="128" rx="16" ry="34" fill="#6d28d9" />
        </g>
        {/* aile droite */}
        <g className="hibou-wing-right" style={{ transformOrigin: "136px 118px" }}>
          <ellipse cx="142" cy="128" rx="16" ry="34" fill="#6d28d9" />
        </g>

        {/* bras qui gratte la tête (état réfléchit) */}
        <g className="hibou-scratch-arm" style={{ transformOrigin: "70px 100px" }}>
          <path d="M62 132 C40 120 40 90 62 82" stroke="#6d28d9" strokeWidth="14" strokeLinecap="round" fill="none" />
        </g>
        {/* aile sous le menton (état pense) */}
        <g className="hibou-chin-wing">
          <ellipse cx="100" cy="158" rx="20" ry="10" fill="#6d28d9" />
        </g>

        {/* touffes sur la tête */}
        <path className="hibou-tuft" d="M78 62 L70 40 L86 56 Z" fill="#f59e0b" />
        <path className="hibou-tuft" d="M122 62 L130 40 L114 56 Z" fill="#f59e0b" />

        {/* tête */}
        <circle cx="100" cy="80" r="46" fill="url(#hibouHeadGrad)" />
        {/* disques faciaux */}
        <circle cx="80" cy="82" r="24" fill="#fff8ec" />
        <circle cx="120" cy="82" r="24" fill="#fff8ec" />

        {/* yeux */}
        <circle cx="80" cy="82" r="15" fill="#fff" />
        <circle cx="120" cy="82" r="15" fill="#fff" />
        <circle className="hibou-pupil" cx="80" cy="82" r="7.5" fill="#1e293b" />
        <circle className="hibou-pupil" cx="120" cy="82" r="7.5" fill="#1e293b" />
        <circle cx="82.5" cy="79" r="2.2" fill="#fff" />
        <circle cx="122.5" cy="79" r="2.2" fill="#fff" />
        {/* paupières (clignement) */}
        <rect className="hibou-eye-lid" x="65" y="67" width="30" height="30" fill="#0891b2" style={{ transformOrigin: "80px 82px" }} />
        <rect className="hibou-eye-lid hibou-eye-lid-r" x="105" y="67" width="30" height="30" fill="#0891b2" style={{ transformOrigin: "120px 82px" }} />

        {/* ailes devant les yeux (états cache / coucou) */}
        <g className="hibou-ailes-yeux">
          <ellipse cx="78" cy="84" rx="23" ry="18" fill="#6d28d9" transform="rotate(-14 78 84)" />
          <ellipse className="hibou-aile-oeil-d" cx="122" cy="84" rx="23" ry="18" fill="#6d28d9" transform="rotate(14 122 84)" />
        </g>

        {/* sourcils / lunettes (mode expert) */}
        <g className="hibou-glasses">
          <circle cx="80" cy="82" r="19" fill="none" stroke="#241d0f" strokeWidth="3.5" />
          <circle cx="120" cy="82" r="19" fill="none" stroke="#241d0f" strokeWidth="3.5" />
          <line x1="99" y1="82" x2="101" y2="82" stroke="#241d0f" strokeWidth="3.5" />
          <line x1="61" y1="80" x2="50" y2="76" stroke="#241d0f" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="139" y1="80" x2="150" y2="76" stroke="#241d0f" strokeWidth="3.5" strokeLinecap="round" />
        </g>

        {/* bec */}
        <path d="M92 96 L108 96 L100 110 Z" fill="#b45309" />

        {/* bouches */}
        <path className="hibou-mouth-idle" d="M94 108 Q100 112 106 108" stroke="#7c3e00" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".55" />
        <path className="hibou-mouth-smart" d="M92 108 Q100 116 108 108" stroke="#7c3e00" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <path className="hibou-mouth-happy" d="M88 106 Q100 122 112 106" stroke="#7c3e00" strokeWidth="3" fill="none" strokeLinecap="round" />

        {/* bulle de reflexion */}
        <g className="hibou-thought">
          <circle cx="146" cy="40" r="5" fill="#fff" />
          <circle cx="158" cy="28" r="7" fill="#fff" />
          <circle cx="174" cy="16" r="9" fill="#fff" />
          <text x="174" y="21" textAnchor="middle" fontSize="12" fill="#6d28d9" fontWeight="700">?</text>
        </g>

        {/* zzz mode pense */}
        <text className="hibou-zzz" x="150" y="48" fontSize="16" fill="#fff" fontWeight="700">···</text>

        {/* étincelles mode lunettes / bravo */}
        <g className="hibou-sparkles">
          <path d="M40 50 L43 58 L51 61 L43 64 L40 72 L37 64 L29 61 L37 58 Z" fill="#f59e0b" />
          <path d="M162 100 L164 105 L169 107 L164 109 L162 114 L160 109 L155 107 L160 105 Z" fill="#22d3ee" />
        </g>

        <defs>
          <linearGradient id="hibouBodyGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#0891b2" />
          </linearGradient>
          <linearGradient id="hibouHeadGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22d3ee" />
            <stop offset="1" stopColor="#0891b2" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
