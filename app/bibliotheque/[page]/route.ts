import { readFile } from "fs/promises";
import path from "path";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { utilisateurCourant } from "@/lib/acces";
import { contexteDePage } from "@/lib/cours-html/bibliotheque";
import { DOSSIER_PAGES } from "@/lib/cours-html/catalogue";
import { adresseDePage, MOTIF_ID_PAGE } from "@/lib/cours-html/catalogue-regles";
import { fournisseurDuTuteur } from "@/lib/cours-html/tuteur";
import { ENTETES_PAGE, preparerPage } from "@/lib/cours-html/servir";

// Page de la bibliothèque officielle (cours HTML de Nadtech), servie comme un
// document isolé : en-tête CSP « sandbox » (origine opaque, sans accès à la
// session ni à Cartabo) et affichée dans une iframe sans allow-same-origin.
// Accès : voir contexteDePage (lib/cours-html/bibliotheque.ts). Tout refus
// répond 404, sans dire si la page existe.

const schemaRequete = z.object({
  page: z.string().regex(MOTIF_ID_PAGE),
  langue: z.enum(["fr", "ar"]).default("fr"),
  devoir: z.string().regex(/^[\w-]{1,64}$/).optional(),
  cours: z.string().regex(/^[\w-]{1,64}$/).optional(),
  impression: z.literal("1").optional(),
});

const introuvable = () => new NextResponse("Page introuvable.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" } });

const fichiers = new Map<string, Promise<string>>();
function lireFichier(fichier: string): Promise<string> {
  let lecture = fichiers.get(fichier);
  if (!lecture) {
    lecture = readFile(path.join(DOSSIER_PAGES, fichier), "utf-8");
    fichiers.set(fichier, lecture);
    lecture.catch(() => fichiers.delete(fichier));
  }
  return lecture;
}

export async function GET(requete: NextRequest, { params }: { params: Promise<{ page: string }> }) {
  const acces = await utilisateurCourant();
  if (!acces) return introuvable();
  const q = requete.nextUrl.searchParams;
  const lecture = schemaRequete.safeParse({
    page: (await params).page,
    langue: q.get("langue") ?? undefined,
    devoir: q.get("devoir") ?? undefined,
    cours: q.get("cours") ?? undefined,
    impression: q.get("impression") ?? undefined,
  });
  if (!lecture.success) return introuvable();
  const d = lecture.data;
  const contexte = await contexteDePage(acces, d);
  if (!contexte) return introuvable();

  const html = await lireFichier(contexte.fichier);
  const corps = preparerPage(html, {
    ...contexte,
    impression: !!d.impression,
    tuteur: fournisseurDuTuteur() !== null,
    hrefImpression: adresseDePage(d.page, contexte.langue, { devoir: d.devoir, cours: d.cours, impression: true }),
  });
  return new NextResponse(corps, { headers: ENTETES_PAGE });
}
