import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { reponseDemoBloquee } from "@/lib/demo-guard";
import { jourParis } from "@/lib/investissement-constants";

// Au-delà de cet écart entre deux battements (envoyés toutes les 30s), on
// considère que l'élève était parti : l'intervalle n'est pas compté.
const ECART_MAX_MS = 75_000;

/**
 * Battement de coeur de présence — appelé périodiquement côté élève (voir
 * components/eleve/presence-heartbeat.tsx, et le script injecté dans les
 * pages de cours). Chaque battement ajoute au temps d'écran du jour le temps
 * écoulé depuis le battement précédent : deux onglets ouverts se partagent
 * donc le même temps au lieu de le compter double.
 */
export async function POST() {
  const session = await auth();
  if (session?.user?.role !== "ELEVE") {
    return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  }
  if (session.user.isDemo) return reponseDemoBloquee();

  const eleveId = session.user.id;
  const maintenant = new Date();
  const avant = await prisma.user.findUnique({
    where: { id: eleveId },
    select: { derniereActivite: true },
  });

  await prisma.user.update({
    where: { id: eleveId },
    data: { derniereActivite: maintenant },
  });

  const ecart = avant?.derniereActivite ? maintenant.getTime() - avant.derniereActivite.getTime() : Infinity;
  const secondes = ecart > 0 && ecart <= ECART_MAX_MS ? Math.round(ecart / 1000) : 0;
  if (secondes > 0) {
    const jour = jourParis(maintenant);
    await prisma.tempsEcran.upsert({
      where: { eleveId_jour: { eleveId, jour } },
      create: { eleveId, jour, secondes },
      update: { secondes: { increment: secondes } },
    });
  }

  return NextResponse.json({ ok: true });
}
