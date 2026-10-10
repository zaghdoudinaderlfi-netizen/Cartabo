import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { signalerPresence } from "@/lib/direct";

/**
 * Signe de vie de la page de l'élève pendant un cours en direct de sa classe.
 * Corps facultatif : { main: true } lève la main, { main: false } la baisse.
 */
export async function POST(requete: Request, { params }: { params: Promise<{ coursId: string }> }) {
  // Compte relu en base : rien n'est écrit pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  // La démonstration est en lecture seule.
  if (acces.role !== "ELEVE" || !acces.etablissementId || acces.isDemo) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const corps: unknown = await requete.json().catch(() => null);
  const main = corps && typeof corps === "object" && "main" in corps && typeof corps.main === "boolean" ? corps.main : undefined;
  const etat = await signalerPresence(acces.etablissementId, acces.id, (await params).coursId, main);
  if (!etat) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  return NextResponse.json(etat, { headers: { "Cache-Control": "no-store" } });
}
