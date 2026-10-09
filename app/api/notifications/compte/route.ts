import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { compterNotificationsNonLuesParType } from "@/lib/notifications";

/** Compte non lues par type — interrogé périodiquement côté client pour le son de notification. */
export async function GET() {
  // Compte relu en base : rien n'est lu pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) {
    return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  }

  const compte = await compterNotificationsNonLuesParType(acces.id);
  return NextResponse.json(compte);
}
