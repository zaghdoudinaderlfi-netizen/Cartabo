import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { CompteRenduError, preparerEnvoiDirectCompteRendu } from "@/lib/comptes-rendus";
import { adresseIpAppelant, limiterFrequence } from "@/lib/limite-acces";
import { reponseDemoBloquee } from "@/lib/demo-guard";

/**
 * Délivre une URL d'envoi signée pour déposer le fichier joint d'un
 * compte-rendu directement dans le stockage (au-delà de la limite de 4,5 Mo
 * d'une requête vers le serveur). Le dépôt (POST /api/comptes-rendus)
 * transmet ensuite seulement le chemin obtenu ici.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "ELEVE") {
    return NextResponse.json({ error: "Connecte-toi pour déposer un compte-rendu." }, { status: 401 });
  }
  if (session.user.isDemo) return reponseDemoBloquee();

  const ip = await adresseIpAppelant();
  if (!(await limiterFrequence(`cr-envoi:${ip}`, 10, 60_000))) {
    return NextResponse.json({ error: "Trop d'envois en peu de temps, réessaie dans une minute." }, { status: 429 });
  }

  const corps = (await request.json().catch(() => null)) as { coursId?: unknown; nom?: unknown; taille?: unknown } | null;
  if (!corps || typeof corps.coursId !== "string" || typeof corps.nom !== "string" || typeof corps.taille !== "number") {
    return NextResponse.json({ error: "Champs manquants ou invalides." }, { status: 400 });
  }

  try {
    const envoi = await preparerEnvoiDirectCompteRendu(corps.coursId, corps.nom, corps.taille);
    return NextResponse.json(envoi);
  } catch (error) {
    if (error instanceof CompteRenduError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 });
  }
}
