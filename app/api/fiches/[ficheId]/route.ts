import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { enregistrerValeurs } from "@/lib/fiches-interactives";

/**
 * L'élève enregistre ce qu'il a saisi dans un document interactif ouvert à sa
 * classe ({ valeurs, rendre }) ; `rendre: true` remet son compte rendu.
 */
export async function POST(requete: Request, { params }: { params: Promise<{ ficheId: string }> }) {
  // Compte relu en base : rien n'est écrit pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ erreur: "acces" }, { status: 401 });
  // La démonstration est en lecture seule.
  if (acces.role !== "ELEVE" || !acces.etablissementId || acces.isDemo) return NextResponse.json({ erreur: "acces" }, { status: 403 });

  const corps: unknown = await requete.json().catch(() => null);
  const donnees = corps && typeof corps === "object" ? (corps as { valeurs?: unknown; rendre?: unknown }) : {};
  const resultat = await enregistrerValeurs(acces.etablissementId, acces.id, (await params).ficheId, donnees.valeurs, donnees.rendre === true);
  if (!resultat.ok) return NextResponse.json({ erreur: resultat.erreur }, { status: resultat.erreur === "dejaRendue" ? 409 : 404 });
  return NextResponse.json(resultat, { headers: { "Cache-Control": "no-store" } });
}
