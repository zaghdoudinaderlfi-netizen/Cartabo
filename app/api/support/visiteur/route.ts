import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { limiterFrequence } from "@/lib/limite-acces";
import { formaterDateHeure } from "@/lib/messagerie-regles";
import { lireFilVisiteur, poursuivreEnVisiteur } from "@/lib/support";
import { COOKIE_SUPPORT_VISITEUR, estJetonVisiteur, lireMessageSupport } from "@/lib/support-regles";

// Fil du visiteur de l'accueil, pour la bulle de contact : aucune connexion,
// le jeton du cookie désigne un seul fil. Le premier message passe par
// l'action du formulaire (app/support-visiteur-actions.ts), qui pose le cookie.
const MAX_MESSAGES_PAR_FIL = 30;
const FENETRE_MS = 60 * 60 * 1000;

async function filDuCookie(marquerLu: boolean) {
  const jeton = (await cookies()).get(COOKIE_SUPPORT_VISITEUR)?.value;
  return estJetonVisiteur(jeton) ? lireFilVisiteur(jeton, marquerLu) : null;
}

/** `?lu=1` quand la discussion est à l'écran : les réponses sont alors marquées lues. */
export async function GET(request: NextRequest) {
  const fil = await filDuCookie(request.nextUrl.searchParams.get("lu") === "1");
  const langue = fil ? await getLocale() : "";
  return NextResponse.json(
    {
      fil: fil !== null,
      nonLus: fil?.nonLusCompte ?? 0,
      messages: (fil?.messages ?? []).map((m) => ({ id: m.id, texte: m.texte, deMoi: !m.duSupport, quand: formaterDateHeure(langue, m.createdAt) })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const t = await getTranslations("support.erreurs");
  const fil = await filDuCookie(false);
  if (!fil) return NextResponse.json({ error: t("introuvable") }, { status: 404 });

  const corps = await request.json().catch(() => null);
  const message = lireMessageSupport(corps?.texte);
  if ("erreur" in message) return NextResponse.json({ error: t(message.erreur) }, { status: 400 });
  if (!(await limiterFrequence(`support:fil:${fil.id}`, MAX_MESSAGES_PAR_FIL, FENETRE_MS))) return NextResponse.json({ error: t("tropDeMessages") }, { status: 429 });

  await poursuivreEnVisiteur(fil, message.texte);
  return NextResponse.json({ ok: true });
}
