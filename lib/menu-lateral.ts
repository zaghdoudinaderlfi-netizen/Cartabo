/** Cookie de la disposition du menu sur ordinateur : écrit par le menu (components/nav/app-shell.tsx), lu par app/(espace)/layout.tsx. */
export const COOKIE_MENU = "cartabo-menu";

/** « haut » : barre horizontale sous l'en-tête (par défaut) ; « ouvert » : menu latéral entier ; « reduit » : menu latéral réduit aux icônes. */
export type DispositionMenu = "haut" | "ouvert" | "reduit";

export function lireDispositionMenu(valeur: string | undefined): DispositionMenu {
  return valeur === "ouvert" || valeur === "reduit" ? valeur : "haut";
}
