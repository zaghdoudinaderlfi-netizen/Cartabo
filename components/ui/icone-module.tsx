import type { LucideIcon } from "lucide-react";
import { Icon, type IconName } from "./Icon";

/** Icône Cartabo par son nom ; à défaut, une icône lucide en attendant son dessin (docs/design-cartabo.md). */
export type IconeDeModule = IconName | LucideIcon;

/** Affiche l'icône d'un module, qu'elle soit déjà dessinée pour Cartabo ou encore tirée de lucide. */
export function IconeModule({ icone: Icone, taille = 20, className = "" }: { icone: IconeDeModule; taille?: number; className?: string }) {
  if (typeof Icone === "string") return <Icon name={Icone} size={taille} className={className} />;
  return <Icone width={taille} height={taille} className={className} strokeWidth={1.75} aria-hidden />;
}
