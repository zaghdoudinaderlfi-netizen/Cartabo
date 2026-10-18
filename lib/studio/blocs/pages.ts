// Blocs qui affichent une page complète avec les outils de Cartabo (aide,
// sauvegarde, dépôt, avis, parties pas comprises) : page de la bibliothèque
// officielle, ou page HTML de l'enseignant avec l'option « outils ».
export function estPageOutillee(bloc: { type: string; props: unknown }): boolean {
  return bloc.type === "bibliotheque" || (bloc.type === "html" && (bloc.props as { outils?: unknown } | null)?.outils === true);
}
