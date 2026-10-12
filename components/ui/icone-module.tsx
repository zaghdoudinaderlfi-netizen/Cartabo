import type { LucideIcon } from "lucide-react";
import { Icon, type IconName } from "./Icon";
import { DESSINS, DESSINS_LUCIDE, IconeDessin } from "./icone-dessin";

/** Icône Cartabo par son nom, ou une icône lucide : l'une et l'autre s'affichent dessinées quand leur dessin existe (icone-dessin.tsx). */
export type IconeDeModule = IconName | LucideIcon;

/** Affiche l'icône d'un module, qu'elle soit déjà dessinée pour Cartabo ou encore tirée de lucide. */
export function IconeModule({ icone: Icone, taille = 20, className = "" }: { icone: IconeDeModule; taille?: number; className?: string }) {
  // Icône dessinée du module quand elle existe : un peu plus grande, ses détails se lisent mieux.
  const dessin = typeof Icone === "string" ? DESSINS[Icone] : DESSINS_LUCIDE.get(Icone);
  if (dessin) return <IconeDessin dessin={dessin} taille={taille + 4} className={className} />;
  if (typeof Icone === "string") return <Icon name={Icone} size={taille} className={className} />;
  return <Icone width={taille} height={taille} className={className} strokeWidth={1.75} aria-hidden />;
}
