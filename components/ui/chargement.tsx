import { LogoAnime } from "./logo-anime";

/**
 * Chargement : le logo Cartabo se monte, puis sautille au-dessus de son ombre
 * tant que la page charge (components/ui/logo-anime.tsx).
 * `plein` : au milieu de l'écran (hors des espaces), avec le nom ; sinon au milieu de la page.
 */
export function Chargement({ libelle, plein = false }: { libelle: string; plein?: boolean }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center gap-3 ${plein ? "min-h-screen" : "min-h-[50vh]"}`}>
      <LogoAnime className={plein ? "h-24 w-24" : "h-16 w-16"} />
      <span className="logo-anime-ombre" aria-hidden />
      {plein && (
        <span aria-hidden className="chargement-nom font-heading text-3xl font-extrabold leading-none text-vert" style={{ letterSpacing: "-0.03em" }}>
          cartabo
        </span>
      )}
      <span className="sr-only">{libelle}</span>
    </div>
  );
}
