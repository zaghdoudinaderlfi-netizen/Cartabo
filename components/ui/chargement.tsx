import { Logo } from "./logo";

/**
 * Chargement : le cartable de Cartabo qui sautille au-dessus de son ombre.
 * `plein` : au milieu de l'écran (hors des espaces) ; sinon au milieu de la page.
 */
export function Chargement({ libelle, plein = false }: { libelle: string; plein?: boolean }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-3 ${plein ? "min-h-screen" : "min-h-[50vh]"}`}>
      <span className="chargement-cartable">
        <Logo variante="symbole-seul" taille="lg" />
      </span>
      <span className="chargement-ombre" aria-hidden />
      <span className="sr-only">{libelle}</span>
    </div>
  );
}
