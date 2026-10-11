import { NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { utilisateurCourant } from "@/lib/acces";
import { listerConnectes, listerDiscussions } from "@/lib/messagerie";
import { aLaMessagerie, formaterQuand } from "@/lib/messagerie-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";

/** Onglet de discussion : les discussions récentes du compte et les personnes connectées qu'il peut voir. */
export async function GET() {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  if (!aLaMessagerie(acces.role)) return NextResponse.json({ discussions: [], connectes: [] });

  const [langue, discussions, connectes] = await Promise.all([getLocale(), listerDiscussions(acces), listerConnectes(acces)]);
  return NextResponse.json(
    {
      discussions: discussions.slice(0, 20).map((d) => ({
        id: d.id,
        titre: d.autres.map((u) => nomCompletLocalise(langue, u)).join(", ") || d.objet,
        objet: d.objet,
        apercu: d.apercu,
        nonLus: d.nonLus,
        quand: formaterQuand(langue, d.dernierMessageLe),
      })),
      connectes: connectes.map((u) => ({ id: u.id, nom: nomCompletLocalise(langue, u), role: u.role, classe: u.classe?.nom ?? null })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
