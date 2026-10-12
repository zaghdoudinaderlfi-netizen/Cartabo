import type { Role } from "@prisma/client";
import { Monogramme } from "@/components/ui/monogramme";
import { AvatarDisplay } from "./avatar-display";

/**
 * Le portrait d'un compte. L'avatar dessiné est réservé aux élèves. Les autres
 * (enseignants, direction, vie scolaire, parents, plateforme) montrent leur
 * photo s'ils en ont importé une, sinon leurs initiales.
 */
export function Portrait({ user, role, nom, taille = "md" }: {
  user: { id: string; avatarStyle?: string | null; avatarOptions?: unknown; avatarPhotoUrl?: string | null };
  role: Role;
  /** Nom complet, pour les initiales. */
  nom: string;
  taille?: "xs" | "sm" | "md" | "lg" | "xl";
}) {
  if (role === "ELEVE" || user.avatarPhotoUrl) return <AvatarDisplay user={user} taille={taille} />;
  return <Monogramme nom={nom} taille={taille} />;
}
