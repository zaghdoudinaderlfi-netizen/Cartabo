import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import {
  injecterBasculeThemeCours,
  injecterBoutonAccueil,
  injecterCalculatrice,
  injecterDictee,
  injecterWidgetAccessibilite,
  injecterWidgetLectureVoixHaute,
} from "@/lib/cours-interactif";

// Guide du stage de 3ème : pages publiques (hors /eleve et /prof, donc
// ouvertes sans connexion — voir auth.config.ts), servies avec les outils
// d'aide injectés depuis contenu/stage/. Les PDF sont des fichiers statiques de
// public/stage/pdf/.
const PAGES: Record<string, string> = {
  "": "nadtech-techno-guide-stage-3eme.html",
  rapport: "nadtech-techno-guide-redaction-rapport-stage.html",
  oral: "nadtech-techno-guide-oral-stage.html",
};

const DOSSIER = path.join(process.cwd(), "contenu", "stage");

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page?: string[] }> }
) {
  const { page = [] } = await params;
  const fichier = page.length <= 1 ? PAGES[page[0] ?? ""] : undefined;

  if (!fichier) {
    return new NextResponse("Page introuvable.", { status: 404 });
  }

  let html = await readFile(path.join(DOSSIER, fichier), "utf-8");

  // Mêmes outils d'aide que les cours (voir /cours/[fichier]) : accessibilité
  // et aménagements PAP, interrupteur jour/nuit, lecture à voix haute,
  // calculatrice + clavier, dictée vocale des zones de texte. Aucun ne
  // dépend d'un compte.
  html = injecterWidgetAccessibilite(html);
  html = injecterBasculeThemeCours(html);
  // "/" renvoie un visiteur connecté vers son tableau de bord.
  html = injecterBoutonAccueil(html, "/");
  html = injecterWidgetLectureVoixHaute(html);
  html = injecterCalculatrice(html);
  html = injecterDictee(html);

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
