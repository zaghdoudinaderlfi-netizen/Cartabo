import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { tableauPourLEleve, tracerAuTableau } from "@/lib/direct-tableau";

const SANS_CACHE = { headers: { "Cache-Control": "no-store" } };

/** L'élève lit le tableau d'un cours en direct de sa classe : le document montré et les traits de l'enseignant. */
export async function GET(_requete: Request, { params }: { params: Promise<{ coursId: string }> }) {
  // Compte relu en base : rien n'est lu pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  if (acces.role !== "ELEVE" || !acces.etablissementId) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const tableau = await tableauPourLEleve(acces.etablissementId, acces.id, (await params).coursId);
  if (!tableau) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  return NextResponse.json(tableau, SANS_CACHE);
}

/** L'enseignant enregistre ce qu'il a tracé sur le document montré pendant son cours ({ traits }). */
export async function POST(requete: Request, { params }: { params: Promise<{ coursId: string }> }) {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  // La démonstration est en lecture seule.
  if (acces.role !== "ENSEIGNANT" || !acces.etablissementId || acces.isDemo) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const corps: unknown = await requete.json().catch(() => null);
  const traits = corps && typeof corps === "object" && "traits" in corps ? corps.traits : null;
  const resultat = await tracerAuTableau(acces.etablissementId, acces.id, (await params).coursId, traits);
  if (!resultat.ok) return NextResponse.json({ error: resultat.erreur }, { status: resultat.erreur === "termine" ? 409 : 404 });
  return NextResponse.json({ ok: true }, SANS_CACHE);
}
