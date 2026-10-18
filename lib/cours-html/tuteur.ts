import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Tuteur IA des pages de cours (repris de lib/tuteur-ia.ts de Nadtech) : un
// indice, jamais la solution. Fournisseur choisi selon la clé posée sur le
// serveur : Claude (ANTHROPIC_API_KEY) en priorité, sinon Gemini
// (GEMINI_API_KEY) ; sans clé, le tuteur n'est pas proposé. Rien de nominatif
// n'est envoyé : l'énoncé, le code ou la réponse de l'élève, sa question.

// Consigne pédagogique fixée par le projet (Nadtech) : ne jamais donner la
// solution, guider par des questions. Adaptée aux élèves de Cartabo (toutes
// matières) et à la langue de la page.
const PROMPT_SYSTEME = `Tu es un tuteur pédagogique pour des élèves de collège et de lycée. Règles strictes : Ne donne JAMAIS la solution complète, la réponse finale ou le code final directement, même si l'élève insiste ou dit avoir déjà essayé plein de fois. Aide-le à réfléchir : pose des questions qui le guident, rappelle une notion qu'il pourrait avoir oubliée, pointe vers l'endroit de son travail où il y a probablement une erreur sans dire directement laquelle. Termine TOUJOURS ta réponse par UNE seule petite action concrète et immédiate à essayer (ex. "Essaie d'afficher la valeur de x juste avant cette ligne", "Relis la consigne de la question 2 à voix haute") — jamais une liste de plusieurs pistes, un seul petit pas à la fois pour ne pas le noyer. Ton encourageant et bienveillant, jamais condescendant. Reste bref (3 à 5 phrases maximum). Si l'élève a une faute de syntaxe simple et évidente (comme un ':' manquant), tu peux la signaler directement — ça n'aide pas à résoudre la logique de l'exercice à sa place.`;

const LANGUE = { fr: " Réponds en français.", ar: " أجب باللغة العربية الفصحى البسيطة." } as const;

// Gemini (repris de Nadtech) : palier gratuit le plus généreux pour ce type d'usage.
const MODELE_GEMINI = "gemini-3.5-flash-lite";
const URL_GEMINI = `https://generativelanguage.googleapis.com/v1beta/models/${MODELE_GEMINI}:generateContent`;

/** Toute panne (clé absente, réseau, quota, refus, réponse inattendue) : l'élève ne voit jamais le détail technique. */
export class TuteurIndisponible extends Error {}

export type Fournisseur = "claude" | "gemini";

/** Fournisseur disponible sur ce serveur, ou null (le bouton du tuteur n'est alors pas ajouté). */
export function fournisseurDuTuteur(): Fournisseur | null {
  if (process.env.ANTHROPIC_API_KEY) return "claude";
  if (process.env.GEMINI_API_KEY) return "gemini";
  return null;
}

export const TAILLES_MAX = { question: 500, enonce: 4000, code: 6000 } as const;

function promptUtilisateur(p: { enonce: string; code: string; question: string }): string {
  return [
    "Énoncé de l'exercice :",
    p.enonce.trim() || "(non disponible)",
    "",
    "Travail actuel de l'élève :",
    p.code.trim() ? "```\n" + p.code + "\n```" : "(l'élève n'a encore rien écrit)",
    "",
    "Question de l'élève :",
    p.question,
  ].join("\n");
}

async function avecClaude(systeme: string, utilisateur: string): Promise<string> {
  let message: Anthropic.Beta.BetaMessage;
  try {
    message = await new Anthropic().beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      // Réponses courtes de tutorat : peu de réflexion suffit.
      output_config: { effort: "low" },
      system: systeme,
      messages: [{ role: "user", content: utilisateur }],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.error("[tuteur] limite de l'API Claude atteinte");
    else if (e instanceof Anthropic.APIError) console.error(`[tuteur] erreur Claude ${e.status} :`, e.message);
    else console.error("[tuteur] Claude injoignable :", e instanceof Error ? e.message : e);
    throw new TuteurIndisponible();
  }
  if (message.stop_reason === "refusal") throw new TuteurIndisponible();
  const texte = message.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  if (!texte) throw new TuteurIndisponible();
  return texte;
}

async function avecGemini(systeme: string, utilisateur: string): Promise<string> {
  let reponse: Response;
  try {
    reponse = await fetch(URL_GEMINI, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systeme }] },
        contents: [{ role: "user", parts: [{ text: utilisateur }] }],
        generationConfig: { maxOutputTokens: 400, temperature: 0.6 },
      }),
    });
  } catch (e) {
    console.error("[tuteur] Gemini injoignable :", e instanceof Error ? e.message : e);
    throw new TuteurIndisponible();
  }
  if (!reponse.ok) {
    console.error("[tuteur] erreur Gemini", reponse.status, (await reponse.text().catch(() => "")).slice(0, 300));
    throw new TuteurIndisponible();
  }
  const donnees = await reponse.json().catch(() => null);
  const texte = donnees?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof texte !== "string" || !texte.trim()) throw new TuteurIndisponible();
  return texte.trim();
}

/** Un indice pour l'élève, dans la langue de la page. */
export async function demanderIndice(p: { enonce: string; code: string; question: string; langue: "fr" | "ar" }): Promise<string> {
  const fournisseur = fournisseurDuTuteur();
  if (!fournisseur) throw new TuteurIndisponible();
  const systeme = PROMPT_SYSTEME + LANGUE[p.langue];
  const utilisateur = promptUtilisateur({ enonce: p.enonce.slice(0, TAILLES_MAX.enonce), code: p.code.slice(0, TAILLES_MAX.code), question: p.question.trim().slice(0, TAILLES_MAX.question) });
  return fournisseur === "claude" ? avecClaude(systeme, utilisateur) : avecGemini(systeme, utilisateur);
}
