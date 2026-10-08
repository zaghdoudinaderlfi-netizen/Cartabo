// Feuilles qui tombent : 8 éléments, les 4 visuels repris deux fois (positions
// et durées dans globals.css, `.connexion-feuilles span:nth-child(n)`).
const FEUILLES = [1, 2, 3, 4, 1, 2, 3, 4];

/**
 * Décor animé de la page de connexion, adapté d'une maquette fournie par
 * l'utilisateur (public/GlassEffect Login Form) : paysage, cycliste qui
 * traverse l'écran, arbres au premier plan et feuilles qui tombent — le tout
 * vu en flou à travers la carte en verre (`.connexion-verre`). Les images
 * sont recolorées dans la palette du site par un filtre CSS, différent en
 * thème clair et sombre (variables `--connexion-filtre-*`).
 */
export function SceneConnexion() {
  return (
    <div aria-hidden className="connexion-scene">
      <img src="/connexion/fond.webp" alt="" className="connexion-scene-plein connexion-scene-decor" />
      <img src="/connexion/cycliste.webp" alt="" className="connexion-scene-cycliste" />
      <img src="/connexion/arbres.webp" alt="" className="connexion-scene-plein connexion-scene-decor" />
      <div className="connexion-feuilles">
        {FEUILLES.map((n, i) => (
          <span key={i}>
            <img src={`/connexion/feuille-${n}.webp`} alt="" />
          </span>
        ))}
      </div>
    </div>
  );
}
