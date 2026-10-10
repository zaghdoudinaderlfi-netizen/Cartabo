import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { suiviDuCours } from "@/lib/direct";

/** État d'un cours en direct de l'enseignant connecté (présences, mains levées) — interrogé périodiquement par son écran de suivi. */
export async function GET(_requete: Request, { params }: { params: Promise<{ coursId: string }> }) {
  // Compte relu en base : rien n'est lu pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  if (acces.role !== "ENSEIGNANT" || !acces.etablissementId) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const suivi = await suiviDuCours(acces.etablissementId, acces.id, (await params).coursId);
  if (!suivi) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  return NextResponse.json(suivi.etat, { headers: { "Cache-Control": "no-store" } });
}
