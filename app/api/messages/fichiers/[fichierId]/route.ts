import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { adresseDuFichierJoint } from "@/lib/messagerie";

/**
 * Téléchargement d'une pièce jointe de la messagerie : réservé aux participants
 * de la discussion, puis renvoi vers une adresse signée du stockage privé,
 * valable une minute.
 */
export async function GET(_requete: Request, { params }: { params: Promise<{ fichierId: string }> }) {
  // Compte relu en base : rien n'est lu pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });

  const adresse = await adresseDuFichierJoint(acces, (await params).fichierId);
  if (!adresse) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  if (adresse === "stockage") return NextResponse.json({ error: "Stockage indisponible." }, { status: 503 });
  return NextResponse.redirect(adresse, { status: 302, headers: { "Cache-Control": "no-store" } });
}
