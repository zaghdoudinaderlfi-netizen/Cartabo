import { NextResponse } from "next/server";
import { inscrireEleve, InscriptionError } from "@/lib/inscription";
import { adresseIpAppelant, limiterFrequence } from "@/lib/limite-acces";

// Le code (XXX-XXX-XX, aléatoire) n'est plus devinable par force brute, mais
// on garde ce verrou par IP contre les essais répétés.
const MAX_TENTATIVES_IP = 15;
const FENETRE_BLOCAGE_MS = 30 * 60 * 1000;

export async function POST(request: Request) {
  const ip = await adresseIpAppelant();
  const autorise = await limiterFrequence(`inscription:ip:${ip}`, MAX_TENTATIVES_IP, FENETRE_BLOCAGE_MS);
  if (!autorise) {
    return NextResponse.json(
      { error: "Trop de tentatives d'inscription. Réessaie dans 30 minutes." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Corps de requête invalide." },
      { status: 400 }
    );
  }

  const { nom, prenom, email, motDePasse, codeInscription, dateNaissance } = body as Record<
    string,
    unknown
  >;

  if (
    typeof nom !== "string" ||
    typeof prenom !== "string" ||
    typeof email !== "string" ||
    typeof motDePasse !== "string" ||
    typeof codeInscription !== "string" ||
    typeof dateNaissance !== "string"
  ) {
    return NextResponse.json(
      { error: "Champs manquants ou invalides." },
      { status: 400 }
    );
  }

  try {
    const user = await inscrireEleve({ nom, prenom, email, motDePasse, codeInscription, dateNaissance });
    return NextResponse.json(
      { id: user.id, email: user.email, nom: user.nom, prenom: user.prenom, role: user.role },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof InscriptionError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 });
  }
}
