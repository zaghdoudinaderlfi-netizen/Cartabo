import { NextResponse } from "next/server";
import { utilisateurCourant } from "@/lib/acces";
import { ligneDeJournal, schemaErreurClient } from "@/lib/erreurs-client";

// Le navigateur signale ici une page qui a planté. Rien n'est enregistré en
// base : une ligne part dans les journaux de Vercel (Logs → « erreur-client »).
// Limite simple par adresse : 30 signalements par minute.
const recents = new Map<string, number[]>();

export async function POST(requete: Request) {
  const ip = requete.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue";
  const maintenant = Date.now();
  const fenetre = (recents.get(ip) ?? []).filter((t) => maintenant - t < 60_000);
  if (fenetre.length >= 30) return new NextResponse(null, { status: 429 });
  recents.set(ip, [...fenetre, maintenant]);
  if (recents.size > 5_000) recents.clear();

  const texte = await requete.text().catch(() => "");
  if (texte.length > 20_000) return new NextResponse(null, { status: 413 });
  let corps: unknown;
  try {
    corps = JSON.parse(texte);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const lecture = schemaErreurClient.safeParse(corps);
  if (!lecture.success) return new NextResponse(null, { status: 400 });

  const compte = await utilisateurCourant().catch(() => null);
  console.error("[erreur-client]", JSON.stringify(ligneDeJournal(lecture.data, compte ? { role: compte.role, etablissementId: compte.etablissementId ?? null } : null)));
  return new NextResponse(null, { status: 204 });
}
