import { NextRequest, NextResponse } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { utilisateurCourant } from "@/lib/acces";
import { destinataireJoignable, discussionADeux, lireDiscussion, ouvrirDiscussion, repondre } from "@/lib/messagerie";
import { formaterDateHeure, lireTexte } from "@/lib/messagerie-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";

// Fil d'une discussion pour l'onglet de discussion. Toutes les règles sont
// celles de lib/messagerie.ts : on ne lit que ses discussions, on n'écrit
// qu'aux personnes permises.

/** `?id=` : une discussion du compte (l'ouvrir la marque lue). `?avec=` : la discussion à deux avec cette personne, vide si elle n'existe pas encore. */
export async function GET(request: NextRequest) {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const langue = await getLocale();
  let id = params.get("id");
  const avec = params.get("avec");
  if (!id && avec) {
    const personne = await destinataireJoignable(acces, avec);
    if (!personne) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
    id = await discussionADeux(acces, avec);
    if (!id) return NextResponse.json({ id: null, titre: nomCompletLocalise(langue, personne), messages: [] });
  }
  const discussion = id ? await lireDiscussion(acces, id) : null;
  // Inconnue, ou d'un autre : même réponse, pour ne rien révéler.
  if (!discussion) return NextResponse.json({ error: "Introuvable." }, { status: 404 });

  const noms = new Map(discussion.participants.map((u) => [u.id, nomCompletLocalise(langue, u)]));
  return NextResponse.json(
    {
      id: discussion.id,
      titre: discussion.participants.filter((u) => u.id !== acces.id).map((u) => noms.get(u.id)).join(", ") || discussion.objet,
      messages: discussion.messages.map((m) => ({
        id: m.id,
        texte: m.texte,
        deMoi: m.auteurId === acces.id,
        auteur: (m.auteurId && noms.get(m.auteurId)) || "",
        quand: formaterDateHeure(langue, m.createdAt),
        fichiers: m.fichiers.map((f) => ({ id: f.id, nom: f.nom })),
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** Écrit dans une discussion (`discussionId`), ou commence la discussion à deux avec une personne (`avec`). */
export async function POST(request: NextRequest) {
  const acces = await utilisateurCourant();
  const t = await getTranslations("messagerie.erreurs");
  if (!acces || acces.isDemo) return NextResponse.json({ error: t("acces") }, { status: 403 });

  const corps = await request.json().catch(() => null);
  const texte = lireTexte(corps?.texte);
  if (!texte.ok) return NextResponse.json({ error: t(texte.erreur) }, { status: 400 });

  if (typeof corps?.discussionId === "string" && corps.discussionId) {
    const resultat = await repondre(acces, corps.discussionId, texte.texte);
    return resultat.ok ? NextResponse.json({ id: corps.discussionId }) : NextResponse.json({ error: t(resultat.erreur) }, { status: 400 });
  }
  if (typeof corps?.avec === "string" && corps.avec) {
    // Une discussion à deux existe peut-être déjà (ouverte ailleurs entre-temps) : on y répond plutôt que d'en créer une seconde.
    const existante = await discussionADeux(acces, corps.avec);
    if (existante) {
      const resultat = await repondre(acces, existante, texte.texte);
      return resultat.ok ? NextResponse.json({ id: existante }) : NextResponse.json({ error: t(resultat.erreur) }, { status: 400 });
    }
    const resultat = await ouvrirDiscussion(acces, { objet: "", texte: texte.texte, destinataireIds: [corps.avec] });
    return resultat.ok ? NextResponse.json({ id: resultat.valeur.id }) : NextResponse.json({ error: t(resultat.erreur) }, { status: 400 });
  }
  return NextResponse.json({ error: t("formulaire") }, { status: 400 });
}
