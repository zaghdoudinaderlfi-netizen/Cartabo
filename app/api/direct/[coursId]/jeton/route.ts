import { NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { utilisateurCourant } from "@/lib/acces";
import { coursEnDirectDeLEleve, suiviDuCours } from "@/lib/direct";
import { jetonLiveKit, salleDAttenteActive } from "@/lib/livekit";
import { prisma } from "@/lib/prisma";
import { nomCompletLocalise } from "@/lib/utilisateurs";

/**
 * Jeton d'entrée dans la classe virtuelle d'un cours en direct. Le prof n'en
 * obtient que pour SES cours ouverts ; l'élève, que pour un cours ouvert de SA
 * classe. Le compte de démonstration n'entre pas (aucune vidéo réelle).
 */
export async function POST(_requete: Request, { params }: { params: Promise<{ coursId: string }> }) {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  if (!acces.etablissementId || acces.isDemo || (acces.role !== "ENSEIGNANT" && acces.role !== "ELEVE")) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const { coursId } = await params;

  const autorise =
    acces.role === "ENSEIGNANT"
      ? !!(await suiviDuCours(acces.etablissementId, acces.id, coursId))?.etat.enCours
      : (await coursEnDirectDeLEleve(acces.etablissementId, acces.id)).some((c) => c.id === coursId);
  if (!autorise) return NextResponse.json({ error: "Introuvable." }, { status: 404 });

  const [moi, langue] = await Promise.all([prisma.user.findUnique({ where: { id: acces.id }, select: { nom: true, prenom: true, nomAr: true, prenomAr: true } }), getLocale()]);
  if (!moi) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const role = acces.role === "ENSEIGNANT" ? "prof" : "eleve";
  // Salle d'attente active : l'élève entre sans rien voir ni envoyer, jusqu'à ce que le prof le fasse entrer.
  const enAttente = role === "eleve" && (await salleDAttenteActive(coursId));
  const jeton = await jetonLiveKit(coursId, { role, userId: acces.id, nom: nomCompletLocalise(langue, moi), enAttente });
  if (!jeton) return NextResponse.json({ error: "Classe virtuelle non réglée." }, { status: 503 });
  return NextResponse.json(jeton, { headers: { "Cache-Control": "no-store" } });
}
