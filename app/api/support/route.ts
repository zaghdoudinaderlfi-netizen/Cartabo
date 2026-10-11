import { NextRequest, NextResponse } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { utilisateurCourant } from "@/lib/acces";
import { formaterDateHeure } from "@/lib/messagerie-regles";
import { ecrireAuSupport, lireSonFil } from "@/lib/support";
import { lireMessageSupport } from "@/lib/support-regles";

// Fil de support du compte connecté, pour la fenêtre de discussion. Un compte
// ne voit jamais que son propre fil.

async function fil(acces: NonNullable<Awaited<ReturnType<typeof utilisateurCourant>>>) {
  const [langue, t, sonFil] = await Promise.all([getLocale(), getTranslations("support"), lireSonFil(acces)]);
  return {
    id: "support",
    titre: t("titre"),
    messages: (sonFil?.messages ?? []).map((m) => ({ id: m.id, texte: m.texte, deMoi: !m.duSupport, auteur: m.duSupport ? t("titre") : "", quand: formaterDateHeure(langue, m.createdAt), fichiers: [] })),
  };
}

export async function GET() {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  return NextResponse.json(await fil(acces), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const acces = await utilisateurCourant();
  const t = await getTranslations("support.erreurs");
  if (!acces || acces.isDemo) return NextResponse.json({ error: t("acces") }, { status: 403 });

  const corps = await request.json().catch(() => null);
  const message = lireMessageSupport(corps?.texte);
  if ("erreur" in message) return NextResponse.json({ error: t(message.erreur) }, { status: 400 });
  await ecrireAuSupport(acces, message.texte);
  return NextResponse.json({ id: "support" });
}
