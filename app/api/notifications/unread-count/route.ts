import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { noterPresence } from "@/lib/messagerie";
import { etatDesNotifications } from "@/lib/notifications";

/** Compteurs de non-lues, dernière arrivée et bandeaux : interrogé par NotificationsProvider. */
export async function GET() {
  // Compte relu en base : rien n'est lu pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });

  // Ce passage régulier sert aussi à dire que le compte est connecté (jamais pour un compte de démonstration).
  if (!acces.isDemo) await noterPresence(acces.id).catch(() => {});

  return NextResponse.json(await etatDesNotifications(acces.id), { headers: { "Cache-Control": "no-store" } });
}
