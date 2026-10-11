import { NextRequest, NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { listerNotifications, versVue } from "@/lib/notifications";

/** Une page de notifications du compte connecté : `?cursor=` pour la suite, `?filtre=nonlues` pour les non lues. */
export async function GET(request: NextRequest) {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const { notifications, curseurSuivant } = await listerNotifications(acces.id, { curseur: params.get("cursor"), nonLues: params.get("filtre") === "nonlues" });
  return NextResponse.json({ notifications: notifications.map(versVue), curseurSuivant }, { headers: { "Cache-Control": "no-store" } });
}
