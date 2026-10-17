import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { utilisateurCourant } from "@/lib/acces";
import { rendusDuDevoir } from "@/lib/studio/devoirs";
import { versCsv } from "@/lib/studio/statistiques";
import { slugifier } from "@/lib/fichiers";

/** Export CSV des rendus d'un devoir du studio : seulement par l'enseignant du cours. */
export async function GET(_requete: Request, { params }: { params: Promise<{ devoir: string }> }) {
  const acces = await utilisateurCourant();
  if (!acces) return NextResponse.json({ error: "Non connecté." }, { status: 401 });
  if (acces.role !== "ENSEIGNANT" || !acces.etablissementId) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const donnees = await rendusDuDevoir(acces.etablissementId, acces.id, (await params).devoir);
  if (!donnees) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  const t = await getTranslations("studio.tableau.csv");
  const csv = versCsv(
    donnees.contenu,
    donnees.pourStats,
    { eleve: t("eleve"), statut: t("statut"), renduLe: t("renduLe"), note: t("note"), sur: t("sur"), question: (n) => t("question", { n }), statuts: { aucune: t("statuts.aucune"), EN_COURS: t("statuts.EN_COURS"), RENDUE: t("statuts.RENDUE"), CORRIGEE: t("statuts.CORRIGEE") } },
    (d) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Tunis" }).format(d)
  );
  const nom = `${slugifier(donnees.devoir.version.titre) || "devoir"}-${slugifier(donnees.devoir.classe.nom) || "classe"}.csv`;
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nom}"`, "Cache-Control": "no-store" } });
}
