// Feuilles qui tombent : 8 éléments, les 4 visuels repris deux fois (positions
// et durées dans globals.css, `.connexion-feuilles span:nth-child(n)`).
const FEUILLES = [1, 2, 3, 4, 1, 2, 3, 4];

/**
 * Décor animé du formulaire de connexion, repris de Nadtech : paysage, cycliste
 * qui traverse l'écran, arbres au premier plan et feuilles qui tombent, vus en
 * flou à travers la carte en verre (`.connexion-verre`). Purement décoratif ;
 * masqué si la personne a demandé moins d'animations ou un contraste élevé.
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
