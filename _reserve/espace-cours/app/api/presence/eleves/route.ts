import { NextResponse } from "next/server";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { listerElevesAvecPresence } from "@/lib/presence";

/** Liste des classes/élèves avec statut de connexion — pour la bulle de présence prof. */
export async function GET() {
  const acces = await accesProfOuCollegue();
  if (!acces) {
    return NextResponse.json({ error: "Accès réservé aux professeurs." }, { status: 401 });
  }

  const classes = await listerElevesAvecPresence(acces.classeIds);
  return NextResponse.json(classes);
}
