"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { autoriserEcriture, etablissementDe, type Acces as AccesCourant } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import {
  changerStatut,
  creerCompte,
  creerParentDe,
  delierParent,
  importerEleves,
  creerParentsManquants,
  lierParent,
  modifierCompte,
  reinitialiserMotDePasse,
  supprimerCompte,
  type Acces,
  type Resultat,
} from "@/lib/comptes";
import {
  analyserImport,
  decouperTexte,
  estRoleEtablissement,
  nettoyerEmail,
  type ErreurComptes,
} from "@/lib/comptes-regles";
import { nettoyerNom } from "@/lib/structure-regles";

// Actions de la direction sur les comptes de son établissement. Chacune
// repasse par la garde (rôle DIRECTION, compte non démo) ; l'établissement
// vient du compte connecté, jamais du formulaire.

type Refus = { erreur: ErreurComptes; ligne?: number };
type Travail = (etablissementId: string, acces: AccesCourant) => Promise<Resultat<unknown> | Refus>;

async function executer(succes: "enregistre" | "cree" | "supprime" | "reinitialise", travail: Travail): Promise<EtatAction> {
  const t = await getTranslations("comptes");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const resultat = await travail(etablissementDe(acces), acces);
  if ("erreur" in resultat) {
    const ligne = "ligne" in resultat && resultat.ligne ? ` ${t("erreurs.ligne", { n: resultat.ligne })}` : "";
    return { ok: false, message: t(`erreurs.${resultat.erreur}`) + ligne };
  }

  revalidatePath("/direction", "layout");
  const valeur = resultat.valeur;
  const remis = Array.isArray(valeur) ? (valeur as Acces[]) : valeur ? [valeur as Acces] : undefined;
  return { ok: true, message: t(`succes.${succes}`), acces: remis };
}

function texte(formData: FormData, champ: string): string | null {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur.trim() ? valeur.trim() : null;
}

type Identite = { nom: string; prenom: string | null; nomAr: string | null; prenomAr: string | null; email: string | null };

/** Nom obligatoire ; prénom et noms arabes facultatifs. */
function lireIdentite(formData: FormData): Identite | Refus {
  const nom = nettoyerNom(formData.get("nom"));
  if ("erreur" in nom) return { erreur: nom.erreur as ErreurComptes };
  // Les erreurs de nom de lib/structure-regles.ts existent aussi dans « comptes.erreurs ».
  const facultatifs: Record<"prenom" | "nomAr" | "prenomAr", string | null> = { prenom: null, nomAr: null, prenomAr: null };
  for (const champ of ["prenom", "nomAr", "prenomAr"] as const) {
    if (!texte(formData, champ)) continue;
    const valeur = nettoyerNom(formData.get(champ));
    if ("erreur" in valeur) return { erreur: valeur.erreur as ErreurComptes };
    facultatifs[champ] = valeur.nom;
  }
  const email = nettoyerEmail(formData.get("email"));
  if (email === undefined) return { erreur: "emailInvalide" };
  return { nom: nom.nom, ...facultatifs, email };
}

// ─── Création et import ───

export async function creerCompteAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const role = formData.get("role");
    if (!estRoleEtablissement(role)) return { erreur: "roleInvalide" };
    const identite = lireIdentite(formData);
    if ("erreur" in identite) return identite;
    return creerCompte(etablissementId, { role, ...identite, classeId: texte(formData, "classeId") });
  });
}

const TAILLE_MAX_FICHIER = 1024 * 1024;

/** Tableau de cellules lu depuis un fichier .csv ou .xlsx (première feuille). */
async function lireFichier(fichier: File): Promise<string[][] | null> {
  if (fichier.size > TAILLE_MAX_FICHIER) return null;
  try {
    if (/\.xlsx$/i.test(fichier.name)) {
      const classeur = new ExcelJS.Workbook();
      await classeur.xlsx.load(await fichier.arrayBuffer());
      const feuille = classeur.worksheets[0];
      if (!feuille) return null;
      const lignes: string[][] = [];
      feuille.eachRow({ includeEmpty: true }, (ligne) => {
        const cellules: string[] = [];
        // `text` : la valeur affichée, sans formule ni mise en forme.
        ligne.eachCell({ includeEmpty: true }, (cellule, colonne) => {
          cellules[colonne - 1] = cellule.text ?? "";
        });
        lignes.push(Array.from(cellules, (c) => c ?? ""));
      });
      return lignes;
    }
    if (/\.(csv|txt)$/i.test(fichier.name)) {
      const { data } = Papa.parse<string[]>(await fichier.text(), { skipEmptyLines: false });
      return data;
    }
  } catch {
    return null;
  }
  return null;
}

export async function importerElevesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const classeId = texte(formData, "classeId");
    if (!classeId) return { erreur: "formulaire" };

    const fichier = formData.get("fichier");
    const colle = texte(formData, "texte");
    let tableau: string[][] | null;
    if (fichier instanceof File && fichier.size > 0) tableau = await lireFichier(fichier);
    else if (colle) tableau = decouperTexte(colle);
    else return { erreur: "importVide" };
    if (!tableau) return { erreur: "importFichier" };

    const analyse = analyserImport(tableau);
    if (!analyse.ok) return analyse;
    return importerEleves(etablissementId, classeId, analyse.lignes);
  });
}

// ─── Un compte ───

export async function modifierCompteAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const id = texte(formData, "id");
    if (!id) return { erreur: "formulaire" };
    const identite = lireIdentite(formData);
    if ("erreur" in identite) return identite;
    return modifierCompte(etablissementId, id, { ...identite, classeId: texte(formData, "classeId") });
  });
}

export async function changerStatutAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId, acces) => {
    const id = texte(formData, "id");
    const statut = formData.get("statut");
    if (!id || (statut !== "ACTIF" && statut !== "SUSPENDU")) return { erreur: "formulaire" };
    return changerStatut(etablissementId, acces.id, id, statut);
  });
}

export async function reinitialiserMdpAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("reinitialise", async (etablissementId, acces) => {
    const id = texte(formData, "id");
    return id ? reinitialiserMotDePasse(etablissementId, acces.id, id) : { erreur: "formulaire" };
  });
}

export async function supprimerCompteAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const etat = await executer("supprime", async (etablissementId, acces) => {
    const id = texte(formData, "id");
    return id ? supprimerCompte(etablissementId, acces.id, id) : { erreur: "formulaire" };
  });
  // La fiche du compte n'existe plus : retour à la liste.
  if (etat?.ok) redirect(`/direction/comptes?role=${texte(formData, "role") ?? "ELEVE"}`);
  return etat;
}

// ─── Parents et enfants ───

export async function lierParentAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const parentId = texte(formData, "parentId");
    const eleveId = texte(formData, "eleveId");
    if (!parentId || !eleveId) return { erreur: "formulaire" };
    return lierParent(etablissementId, { parentId, eleveId, lien: texte(formData, "lien")?.slice(0, 40) ?? null });
  });
}

export async function delierParentAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("supprime", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? delierParent(etablissementId, id) : { erreur: "formulaire" };
  });
}

export async function creerParentAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const eleveId = texte(formData, "eleveId");
    if (!eleveId) return { erreur: "formulaire" };
    const identite = lireIdentite(formData);
    if ("erreur" in identite) return identite;
    return creerParentDe(etablissementId, eleveId, identite, texte(formData, "lien")?.slice(0, 40) ?? null);
  });
}

/** Un compte parent pour chaque élève de la classe qui n'en a pas. */
export async function creerParentsManquantsAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const classeId = texte(formData, "classeId");
    if (!classeId) return { erreur: "formulaire" };
    return creerParentsManquants(etablissementId, classeId);
  });
}
