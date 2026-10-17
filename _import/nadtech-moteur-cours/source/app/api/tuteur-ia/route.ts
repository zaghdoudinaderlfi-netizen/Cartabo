import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { limiterFrequence, compteurActuel } from "@/lib/limite-acces";
import { demanderIndiceTuteur, TuteurIndisponibleError } from "@/lib/tuteur-ia";

// Marge de sécurité côté application sous le palier gratuit Google, même si
// beaucoup d'élèves sont actifs le même jour (voir ÉTAPE 0).
const LIMITE_QUOTIDIENNE = 8;
// Le compte démo (bouton "Voir la démo", sans connexion) n'est PAS bloqué
// ici comme le sont les autres routes qui écrivent en base (voir
// reponseDemoBloquee) : répondre à une question ne corrompt aucune donnée de
// démo visible par d'autres visiteurs, contrairement à un dépôt ou une
// progression. Le plafond est juste partagé par TOUS les visiteurs de la
// démo à la fois (un seul compte), donc plus haut que celui d'un élève réel.
const LIMITE_QUOTIDIENNE_DEMO = 30;
const UN_JOUR_MS = 24 * 60 * 60 * 1000;

const TAILLE_MAX_QUESTION = 500;
const TAILLE_MAX_ENONCE = 4000;
const TAILLE_MAX_CODE = 6000;

// Clé datée : la fenêtre glissante de limiterFrequence n'a pas besoin de
// tomber pile à minuit, la clé elle-même change de jour à l'autre.
function cleLimiteTuteur(eleveId: string): string {
  const jour = new Date().toISOString().slice(0, 10);
  return `tuteur-ia:${eleveId}:${jour}`;
}

async function questionsRestantes(eleveId: string, limite: number): Promise<number> {
  const compteur = await compteurActuel(cleLimiteTuteur(eleveId));
  return Math.max(0, limite - compteur);
}

/** Affiché à l'ouverture du widget, avant toute question posée. */
export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "ELEVE") {
    return NextResponse.json({ error: "Connecte-toi pour utiliser le tuteur." }, { status: 401 });
  }
  const limite = session.user.isDemo ? LIMITE_QUOTIDIENNE_DEMO : LIMITE_QUOTIDIENNE;
  return NextResponse.json({ restantes: await questionsRestantes(session.user.id, limite) });
}

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "ELEVE") {
    return NextResponse.json({ error: "Connecte-toi pour utiliser le tuteur." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Corps de requête invalide." }, { status: 400 });
  }

  const { coursId, exerciceId, enonce, code, question } = body as Record<string, unknown>;
  if (
    typeof coursId !== "string" ||
    typeof exerciceId !== "string" ||
    typeof enonce !== "string" ||
    typeof code !== "string" ||
    typeof question !== "string"
  ) {
    return NextResponse.json({ error: "Champs manquants ou invalides." }, { status: 400 });
  }
  if (!question.trim()) {
    return NextResponse.json({ error: "Écris ta question." }, { status: 400 });
  }
  if (question.length > TAILLE_MAX_QUESTION) {
    return NextResponse.json({ error: "Question trop longue." }, { status: 400 });
  }

  const limite = session.user.isDemo ? LIMITE_QUOTIDIENNE_DEMO : LIMITE_QUOTIDIENNE;
  const cle = cleLimiteTuteur(session.user.id);
  const autorise = await limiterFrequence(cle, limite, UN_JOUR_MS);
  const restantes = await questionsRestantes(session.user.id, limite);

  if (!autorise) {
    return NextResponse.json(
      { error: "Tu as atteint ta limite de questions pour aujourd'hui, reviens demain 🙂", restantes: 0 },
      { status: 429 }
    );
  }

  // Aménagement PAP (donnée sensible, voir prisma/schema.prisma) : relu en
  // base à chaque question, jamais fait confiance à une valeur venant du
  // client.
  const eleve = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { pasDeSignalementOrthographe: true },
  });

  try {
    const reponseTexte = await demanderIndiceTuteur({
      enonce: enonce.slice(0, TAILLE_MAX_ENONCE),
      code: code.slice(0, TAILLE_MAX_CODE),
      question: question.trim(),
      pasDeSignalementOrthographe: eleve?.pasDeSignalementOrthographe ?? false,
    });
    return NextResponse.json({ reponse: reponseTexte, restantes });
  } catch (error) {
    if (!(error instanceof TuteurIndisponibleError)) {
      console.error("Erreur inattendue du tuteur IA", error);
    }
    return NextResponse.json(
      { error: "Le tuteur est temporairement indisponible, réessaie plus tard.", restantes },
      { status: 503 }
    );
  }
}
