import "server-only";
import { randomUUID } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { supabaseAdmin } from "../supabase";
import { outilsAvancesOuverts } from "../tableau-de-bord";
import { BUCKET_COURS, adresseDEnvoi, retirerDuStockage } from "../cours-stockage";
import { creerCours, matieresEtNiveaux } from "./cours";
import { extensionDuNom } from "./medias";
import { FORMATS_IMPORT, IMPORTS_PAR_JOUR, JSON_SCHEMA_SORTIE, TAILLE_MAX_IMPORT, TEXTE_MAX_IMPORT, consignesIa, schemaSortieIa, versCours, type FormatImport } from "./import-ia-regles";

// Conversion d'un cours (PDF, Word, photo) en cours interactif du studio, par
// Claude (API d'Anthropic, clé ANTHROPIC_API_KEY côté serveur seulement).
//  - Le fichier ne passe pas par l'application : l'enseignant le dépose par une
//    adresse signée dans imports/<établissement>/<enseignant>/<jour>/ ; le
//    serveur le relit dans le stockage pour l'envoyer à l'API.
//  - Limite : IMPORTS_PAR_JOUR fichiers déposés par enseignant et par jour
//    (comptés dans ce dossier du jour).
//  - Le cours créé est un brouillon : l'enseignant relit tout avant de publier.

export type ErreurImport = "formule" | "introuvable" | "indisponible" | "quota" | "format" | "taille" | "stockage" | "ia" | "refus" | "vide" | "trop" | "coursMax";
type Refus = { ok: false; erreur: ErreurImport };
const refus = (erreur: ErreurImport): Refus => ({ ok: false, erreur });

const MODELE = "claude-opus-5-5";

/** La conversion est-elle possible (clé de l'API renseignée sur le serveur) ? */
export const iaDisponible = () => !!process.env.ANTHROPIC_API_KEY;

/** Jour de Tunis (AAAA-MM-JJ) : le dossier où compter les conversions du jour. */
const jour = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(new Date());
const dossierDuJour = (etablissementId: string, enseignantId: string) => `imports/${etablissementId}/${enseignantId}/${jour()}`;

async function dejaFaitsAujourdhui(etablissementId: string, enseignantId: string): Promise<number> {
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).list(dossierDuJour(etablissementId, enseignantId), { limit: 100 });
  if (error) throw error;
  return (data ?? []).length;
}

/** Conversions encore permises aujourd'hui à cet enseignant (0 si le stockage ne répond pas). */
export async function conversionsRestantesAujourdhui(etablissementId: string, enseignantId: string): Promise<number> {
  try {
    return Math.max(0, IMPORTS_PAR_JOUR - (await dejaFaitsAujourdhui(etablissementId, enseignantId)));
  } catch {
    return 0;
  }
}

async function peutImporter(etablissementId: string, enseignantId: string, matiereId: string): Promise<true | Refus> {
  if (!iaDisponible()) return refus("indisponible");
  if (!(await outilsAvancesOuverts(etablissementId))) return refus("formule");
  const { matieres } = await matieresEtNiveaux(etablissementId, enseignantId);
  if (!matieres.some((m) => m.id === matiereId)) return refus("introuvable");
  return true;
}

/** Adresse d'envoi signée pour le fichier à convertir. */
export async function preparerImport(etablissementId: string, enseignantId: string, matiereId: string, nom: string, taille: number): Promise<{ ok: true; adresse: string; chemin: string; type: string } | Refus> {
  const droit = await peutImporter(etablissementId, enseignantId, matiereId);
  if (droit !== true) return droit;
  const extension = extensionDuNom(nom) as FormatImport;
  if (!(extension in FORMATS_IMPORT)) return refus("format");
  if (taille > TAILLE_MAX_IMPORT) return refus("taille");
  try {
    if ((await dejaFaitsAujourdhui(etablissementId, enseignantId)) >= IMPORTS_PAR_JOUR) return refus("quota");
    const chemin = `${dossierDuJour(etablissementId, enseignantId)}/${randomUUID()}.${extension}`;
    return { ok: true, adresse: await adresseDEnvoi(chemin), chemin, type: FORMATS_IMPORT[extension] };
  } catch (e) {
    console.error("[studio] import IA :", e instanceof Error ? e.message : e);
    return refus("stockage");
  }
}

/** Le contenu du fichier déposé, prêt pour l'API. */
async function contenuDuFichier(chemin: string): Promise<Anthropic.Beta.BetaContentBlockParam | null> {
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).download(chemin);
  if (error || !data || data.size > TAILLE_MAX_IMPORT) return null;
  const extension = extensionDuNom(chemin) as FormatImport;
  if (extension === "txt") {
    const texte = (await data.text()).slice(0, TEXTE_MAX_IMPORT);
    return texte.trim() ? { type: "text", text: `Texte du document de l'enseignant :\n\n${texte}` } : null;
  }
  const base64 = Buffer.from(await data.arrayBuffer()).toString("base64");
  if (extension === "pdf") return { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } };
  const media = FORMATS_IMPORT[extension];
  if (media === "image/jpeg" || media === "image/png" || media === "image/webp") return { type: "image", source: { type: "base64", media_type: media, data: base64 } };
  return null;
}

/**
 * Convertit le fichier déposé en cours du studio (brouillon) : Claude lit le
 * document et rend des blocs, validés un à un ; le cours s'ouvre ensuite dans
 * le studio pour être relu.
 */
export async function convertirEnCours(etablissementId: string, enseignantId: string, d: { matiereId: string; niveauId: string | null; langue: "FR" | "AR"; chemin: string }): Promise<{ ok: true; id: string; ecartes: number } | Refus> {
  const droit = await peutImporter(etablissementId, enseignantId, d.matiereId);
  if (droit !== true) return droit;
  // Seulement un fichier de SON dossier d'import (aujourd'hui ou un jour précédent).
  if (!new RegExp(`^imports/${etablissementId}/${enseignantId}/\\d{4}-\\d{2}-\\d{2}/[\\w-]+\\.(${Object.keys(FORMATS_IMPORT).join("|")})$`).test(d.chemin)) return refus("introuvable");

  let fichier: Anthropic.Beta.BetaContentBlockParam | null;
  try {
    fichier = await contenuDuFichier(d.chemin);
  } catch (e) {
    console.error("[studio] import IA, lecture :", e instanceof Error ? e.message : e);
    return refus("stockage");
  }
  if (!fichier) {
    // Rien à lire : le fichier ne compte pas dans la limite du jour.
    await retirerDuStockage([d.chemin]);
    return refus("vide");
  }

  let message: Anthropic.Beta.BetaMessage;
  try {
    const client = new Anthropic();
    message = await client.beta.messages
      .stream({
        model: MODELE,
        max_tokens: 64000,
        betas: ["server-side-fallback-2026-07-01"],
        // Si le modèle décline la demande, l'API la rejoue sur son modèle de repli.
        fallbacks: "default",
        output_config: { effort: "medium", format: { type: "json_schema", schema: JSON_SCHEMA_SORTIE } },
        system: consignesIa(d.langue),
        messages: [{ role: "user", content: [fichier, { type: "text", text: "Convertis ce cours en blocs Cartabo." }] }],
      })
      .finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.error("[studio] import IA : limite de l'API atteinte");
    else if (e instanceof Anthropic.APIError) console.error(`[studio] import IA : erreur ${e.status} :`, e.message);
    else console.error("[studio] import IA :", e instanceof Error ? e.message : e);
    return refus("ia");
  }
  if (message.stop_reason === "refusal") return refus("refus");
  // Réponse coupée (document très long) : le JSON est incomplet.
  if (message.stop_reason === "max_tokens") return refus("trop");

  const texte = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let sortie;
  try {
    sortie = schemaSortieIa.parse(JSON.parse(texte));
  } catch {
    return refus("ia");
  }
  const { titre, contenu, ecartes } = versCours(sortie);
  if (contenu.length === 0) return refus("vide");

  const cree = await creerCours(etablissementId, enseignantId, { matiereId: d.matiereId, niveauId: d.niveauId, titre: titre || "Cours", langue: d.langue, modele: null }, async () => (cle: string) => cle);
  if (!cree.ok) return refus(cree.erreur === "trop" ? "coursMax" : "introuvable");
  await prisma.cours.update({ where: { id: cree.valeur.id }, data: { contenu: contenu as Prisma.InputJsonValue } });
  return { ok: true, id: cree.valeur.id, ecartes };
}
