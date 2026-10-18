import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { utilisateurCourant } from "@/lib/acces";
import { contexteDePageEnseignant } from "@/lib/cours-html/bibliotheque";
import { adresseDePageEnseignant } from "@/lib/cours-html/catalogue-regles";
import { fournisseurDuTuteur } from "@/lib/cours-html/tuteur";
import { ENTETES_PAGE_ENSEIGNANT, preparerPage } from "@/lib/cours-html/servir";
import { texteDuStockage } from "@/lib/cours-stockage";
import { SORTES_MEDIA } from "@/lib/studio/medias";

// Page HTML envoyée par un enseignant (bloc « Page HTML » avec les outils de
// Cartabo), niveau B : lue dans le stockage privé, préparée comme une page de
// la bibliothèque (corrigé retiré, outils d'aide, relais du travail de
// l'élève), servie en document isolé (CSP « sandbox », sans connexion réseau)
// et affichée dans une iframe sans allow-same-origin. Tout refus répond 404.

const schemaRequete = z.object({
  bloc: z.string().regex(/^[\w-]{1,64}$/),
  langue: z.enum(["fr", "ar"]).default("fr"),
  devoir: z.string().regex(/^[\w-]{1,64}$/).optional(),
  cours: z.string().regex(/^[\w-]{1,64}$/).optional(),
  impression: z.literal("1").optional(),
});

const introuvable = (message = "Page introuvable.", status = 404) => new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" } });

export async function GET(requete: NextRequest, { params }: { params: Promise<{ bloc: string }> }) {
  const acces = await utilisateurCourant();
  if (!acces) return introuvable();
  const q = requete.nextUrl.searchParams;
  const lecture = schemaRequete.safeParse({
    bloc: (await params).bloc,
    langue: q.get("langue") ?? undefined,
    devoir: q.get("devoir") ?? undefined,
    cours: q.get("cours") ?? undefined,
    impression: q.get("impression") ?? undefined,
  });
  if (!lecture.success || (!lecture.data.devoir && !lecture.data.cours)) return introuvable();
  const d = lecture.data;
  const contexte = await contexteDePageEnseignant(acces, d);
  if (!contexte) return introuvable();

  let html: string | null;
  try {
    html = await texteDuStockage(contexte.chemin, SORTES_MEDIA.html.tailleMax);
  } catch (e) {
    console.error("[page-html] lecture du stockage :", e instanceof Error ? e.message : e);
    return introuvable("Page momentanément indisponible.", 503);
  }
  if (html === null) return introuvable();
  const { chemin: _chemin, ...outils } = contexte;
  const corps = preparerPage(html, {
    ...outils,
    langue: d.langue,
    pageEnseignant: true,
    impression: !!d.impression,
    tuteur: fournisseurDuTuteur() !== null,
    hrefImpression: adresseDePageEnseignant(d.bloc, d.langue, { devoir: d.devoir, cours: d.cours, impression: true }),
  });
  return new NextResponse(corps, { headers: ENTETES_PAGE_ENSEIGNANT });
}
