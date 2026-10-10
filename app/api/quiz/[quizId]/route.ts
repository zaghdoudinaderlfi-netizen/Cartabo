import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { rendreQuiz } from "@/lib/quiz";

/**
 * L'élève rend un quiz : le serveur corrige ses réponses ({ reponses: { questionId: rang } })
 * et renvoie la correction. Le passage est enregistré, sauf pour un compte de
 * démonstration (lecture seule) : il reçoit la correction, rien n'est écrit.
 */
export async function POST(requete: Request, { params }: { params: Promise<{ quizId: string }> }) {
  // Compte relu en base : rien n'est lu ni écrit pour un établissement suspendu ou expiré.
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ erreur: "acces" }, { status: 401 });
  if (acces.role !== "ELEVE" || !acces.etablissementId) return NextResponse.json({ erreur: "acces" }, { status: 403 });

  const corps: unknown = await requete.json().catch(() => null);
  const reponses = corps && typeof corps === "object" && "reponses" in corps ? corps.reponses : null;
  const resultat = await rendreQuiz(acces.etablissementId, acces.id, (await params).quizId, reponses, !acces.isDemo);
  if (!resultat.ok) return NextResponse.json({ erreur: resultat.erreur }, { status: resultat.erreur === "tentativesEpuisees" ? 409 : 404 });
  return NextResponse.json(resultat, { headers: { "Cache-Control": "no-store" } });
}
