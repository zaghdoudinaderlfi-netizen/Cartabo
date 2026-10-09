import { NextResponse } from "next/server";
import { getLocale } from "next-intl/server";
import { etablissementDe, utilisateurCourant } from "@/lib/acces";
import { construireModele, estTypeModele } from "@/lib/modeles-import";

/**
 * Modèle Excel d'un import (professeurs, élèves, parents). Réservé à la
 * direction : les feuilles de référence listent les classes, les matières et
 * les élèves de SON établissement.
 */
export async function GET(_requete: Request, { params }: { params: Promise<{ type: string }> }) {
  const acces = await utilisateurCourant();
  if (!acces || acces.role !== "DIRECTION") return NextResponse.json({ error: "Accès refusé." }, { status: 403 });

  const { type } = await params;
  if (!estTypeModele(type)) return NextResponse.json({ error: "Modèle inconnu." }, { status: 404 });

  const langue = (await getLocale()) === "ar" ? "ar" : "fr";
  const contenu = await construireModele(etablissementDe(acces), type, langue);
  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="cartabo-modele-${type}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
