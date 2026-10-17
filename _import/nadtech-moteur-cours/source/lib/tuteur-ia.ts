// Consigne pédagogique fixée par le projet : ne jamais donner la solution,
// guider par des questions. À garder telle quelle quel que soit le modèle
// utilisé derrière (voir ÉTAPE 2 de la demande d'origine).
const PROMPT_SYSTEME = `Tu es un tuteur pédagogique pour des élèves de lycée français (Technologie, SNT, NSI). Règles strictes : Ne donne JAMAIS la solution complète ou le code final directement, même si l'élève insiste ou dit avoir déjà essayé plein de fois. Aide-le à réfléchir : pose des questions qui le guident, rappelle un concept qu'il pourrait avoir oublié, pointe vers l'endroit de son code où il y a probablement une erreur sans dire directement laquelle. Termine TOUJOURS ta réponse par UNE seule petite action concrète et immédiate à essayer (ex. "Essaie d'afficher la valeur de x juste avant cette ligne", "Relis la condition de la ligne 4 à voix haute") — jamais une liste de plusieurs pistes, un seul petit pas à la fois pour ne pas le noyer. Réponds en français, ton encourageant et bienveillant, jamais condescendant. Reste bref (3 à 5 phrases maximum). Si l'élève a une faute de syntaxe simple et évidente (comme un ':' manquant), tu peux la signaler directement — ça n'aide pas à résoudre la logique de l'exercice à sa place.`;

// Aménagement PAP "pas de signalement orthographe" (donnée sensible, voir
// prisma/schema.prisma) : ajouté au prompt système SEULEMENT pour les élèves
// concernés (jamais un comportement par défaut) — voir demanderIndiceTuteur.
const CONSIGNE_PAS_ORTHOGRAPHE = ` Ne signale et ne corrige JAMAIS les fautes d'orthographe ou de grammaire dans les messages de l'élève, même en passant — commente uniquement le fond (la logique, le code, le raisonnement).`;

// gemini-3.5-flash-lite : palier gratuit le plus généreux pour ce type
// d'usage (réponses courtes, peu de contexte). Le nom du modèle a déjà changé
// une fois (gemini-2.5-flash-lite retiré) — si un 404 "model ... no longer
// available" réapparaît, vérifier le nom courant sur aistudio.google.com.
// Basculer sur "gemini-3.5-flash" si la qualité des réponses déçoit.
const MODELE_GEMINI = "gemini-3.5-flash-lite";
const URL_GEMINI = `https://generativelanguage.googleapis.com/v1beta/models/${MODELE_GEMINI}:generateContent`;

/** Recouvre toute panne côté Gemini (clé absente, réseau, 429, réponse
 * inattendue) : la route ne renvoie jamais le détail technique à l'élève. */
export class TuteurIndisponibleError extends Error {}

function construirePromptUtilisateur(params: { enonce: string; code: string; question: string }): string {
  const { enonce, code, question } = params;
  return [
    "Énoncé de l'exercice :",
    enonce.trim() || "(non disponible)",
    "",
    "Code actuel de l'élève :",
    code.trim() ? "```\n" + code + "\n```" : "(l'élève n'a encore rien tapé)",
    "",
    "Question de l'élève :",
    question,
  ].join("\n");
}

export async function demanderIndiceTuteur(params: {
  enonce: string;
  code: string;
  question: string;
  pasDeSignalementOrthographe?: boolean;
}): Promise<string> {
  const cle = process.env.GEMINI_API_KEY;
  if (!cle) {
    console.error("GEMINI_API_KEY manquante");
    throw new TuteurIndisponibleError();
  }

  const promptSysteme = params.pasDeSignalementOrthographe
    ? PROMPT_SYSTEME + CONSIGNE_PAS_ORTHOGRAPHE
    : PROMPT_SYSTEME;

  let reponse: Response;
  try {
    reponse = await fetch(URL_GEMINI, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: promptSysteme }] },
        contents: [{ role: "user", parts: [{ text: construirePromptUtilisateur(params) }] }],
        generationConfig: { maxOutputTokens: 400, temperature: 0.6 },
      }),
    });
  } catch (error) {
    console.error("Impossible de contacter l'API Gemini", error);
    throw new TuteurIndisponibleError();
  }

  if (!reponse.ok) {
    // 429 = palier gratuit Google atteint globalement. Les autres codes sont
    // logués pour diagnostic mais renvoient le même message générique au
    // client — jamais d'erreur technique brute affichée à l'élève.
    console.error("Erreur API Gemini", reponse.status, await reponse.text().catch(() => ""));
    throw new TuteurIndisponibleError();
  }

  const donnees = await reponse.json().catch(() => null);
  const texte = donnees?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof texte !== "string" || !texte.trim()) {
    console.error("Réponse Gemini vide ou inattendue", JSON.stringify(donnees));
    throw new TuteurIndisponibleError();
  }

  return texte.trim();
}
