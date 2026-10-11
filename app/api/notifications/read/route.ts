import { NextRequest, NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { marquerNotificationLue, marquerNotificationsLues } from "@/lib/notifications";
import { TYPES_NOTIFICATION, type TypeDeNotification } from "@/lib/notifications-regles";

/**
 * Marque comme lues des notifications du compte connecté : une seule (`id`),
 * celles d'un type (`type`, à l'ouverture de la page du module) ou toutes (`tout`).
 */
export async function POST(request: NextRequest) {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  // Compte de démonstration : rien n'est écrit, l'écran se comporte comme si c'était lu.
  if (acces.isDemo) return NextResponse.json({ ok: true });

  const corps = await request.json().catch(() => null);
  if (typeof corps?.id === "string") {
    await marquerNotificationLue(corps.id, acces.id);
  } else if (typeof corps?.type === "string" && (TYPES_NOTIFICATION as readonly string[]).includes(corps.type)) {
    await marquerNotificationsLues(acces.id, { type: corps.type as TypeDeNotification });
  } else if (corps?.tout === true) {
    await marquerNotificationsLues(acces.id);
  } else {
    return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
