"use server";

import { reglerCalculatrice } from "@/lib/amenagements";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import {
  ajouterEnseignement,
  ajouterMatieresCourantes,
  creerAnneeScolaire,
  creerClasse,
  creerMatiere,
  definirAnneeCourante,
  definirNiveauxOuverts,
  definirSectionsOuvertes,
  enregistrerProgramme,
  modifierEtablissement,
  modifierPeriode,
  renommerClasse,
  renommerMatiere,
  retirerEnseignement,
  supprimerAnneeScolaire,
  supprimerClasse,
  supprimerMatiere,
  type Resultat,
} from "@/lib/structure";
import {
  nettoyerCode,
  nettoyerNom,
  parserCoefficient,
  parserDate,
  type ErreurStructure,
} from "@/lib/structure-regles";

// Actions de l'espace direction sur la structure de l'établissement. Chacune
// repasse par la garde (rôle DIRECTION, compte non démo) et ne transmet à
// lib/structure.ts que l'établissement du compte, jamais celui du formulaire.

type Succes = "enregistre" | "cree" | "supprime";

/** Garde, exécution, message traduit et rafraîchissement des pages direction. */
async function executer(
  succes: Succes,
  travail: (etablissementId: string) => Promise<Resultat | ErreurStructure>
): Promise<EtatAction> {
  const t = await getTranslations("structure");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const resultat = await travail(etablissementDe(acces));
  const erreur = typeof resultat === "string" ? resultat : resultat.ok ? null : resultat.erreur;
  if (erreur) return { ok: false, message: t(`erreurs.${erreur}`) };

  revalidatePath("/direction", "layout");
  return { ok: true, message: t(`succes.${succes}`) };
}

function texte(formData: FormData, champ: string): string | null {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
}

// ─── Établissement ───

export async function modifierEtablissementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const nom = nettoyerNom(formData.get("nom"));
    const ville = nettoyerNom(formData.get("ville"));
    if ("erreur" in nom) return nom.erreur;
    if ("erreur" in ville) return ville.erreur;
    const nomAr = texte(formData, "nomAr") ? nettoyerNom(formData.get("nomAr")) : null;
    if (nomAr && "erreur" in nomAr) return nomAr.erreur;
    return modifierEtablissement(etablissementId, { nom: nom.nom, nomAr: nomAr?.nom ?? null, ville: ville.nom });
  });
}

// ─── Années et périodes ───

export async function creerAnneeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const dateDebut = parserDate(formData.get("dateDebut"));
    const dateFin = parserDate(formData.get("dateFin"));
    if (!dateDebut || !dateFin) return "dateInvalide";
    return creerAnneeScolaire(etablissementId, { dateDebut, dateFin });
  });
}

export async function definirAnneeCouranteAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? definirAnneeCourante(etablissementId, id) : "formulaire";
  });
}

export async function supprimerAnneeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("supprime", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? supprimerAnneeScolaire(etablissementId, id) : "formulaire";
  });
}

export async function modifierPeriodeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const id = texte(formData, "id");
    const dateDebut = parserDate(formData.get("dateDebut"));
    const dateFin = parserDate(formData.get("dateFin"));
    if (!id) return "formulaire";
    if (!dateDebut || !dateFin) return "dateInvalide";
    return modifierPeriode(etablissementId, id, { dateDebut, dateFin });
  });
}

// ─── Niveaux et sections ───

function codesCoches(formData: FormData): string[] {
  return formData.getAll("codes").filter((c): c is string => typeof c === "string");
}

export async function definirNiveauxAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", (etablissementId) => definirNiveauxOuverts(etablissementId, codesCoches(formData)));
}

export async function definirSectionsAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", (etablissementId) => definirSectionsOuvertes(etablissementId, codesCoches(formData)));
}

// ─── Classes et enseignements ───

export async function creerClasseAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const anneeScolaireId = texte(formData, "anneeScolaireId");
    const niveauId = texte(formData, "niveauId");
    const nom = nettoyerNom(formData.get("nom"));
    if (!anneeScolaireId || !niveauId) return "formulaire";
    if ("erreur" in nom) return nom.erreur;
    return creerClasse(etablissementId, {
      anneeScolaireId,
      niveauId,
      sectionId: texte(formData, "sectionId"),
      nom: nom.nom,
    });
  });
}

export async function renommerClasseAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const id = texte(formData, "id");
    const nom = nettoyerNom(formData.get("nom"));
    if (!id) return "formulaire";
    if ("erreur" in nom) return nom.erreur;
    return renommerClasse(etablissementId, id, nom.nom);
  });
}

export async function supprimerClasseAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("supprime", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? supprimerClasse(etablissementId, id) : "formulaire";
  });
}

export async function ajouterEnseignementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const classeId = texte(formData, "classeId");
    const matiereId = texte(formData, "matiereId");
    const enseignantId = texte(formData, "enseignantId");
    if (!classeId || !matiereId || !enseignantId) return "formulaire";
    return ajouterEnseignement(etablissementId, { classeId, matiereId, enseignantId });
  });
}

export async function retirerEnseignementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("supprime", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? retirerEnseignement(etablissementId, id) : "formulaire";
  });
}

// ─── Matières et coefficients ───

export async function creerMatiereAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const code = nettoyerCode(formData.get("code"));
    const nom = nettoyerNom(formData.get("nom"));
    const nomAr = nettoyerNom(formData.get("nomAr"));
    if (!code) return "codeInvalide";
    if ("erreur" in nom) return nom.erreur;
    if ("erreur" in nomAr) return nomAr.erreur;
    return creerMatiere(etablissementId, { code, nom: nom.nom, nomAr: nomAr.nom });
  });
}

export async function renommerMatiereAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const id = texte(formData, "id");
    const nom = nettoyerNom(formData.get("nom"));
    const nomAr = nettoyerNom(formData.get("nomAr"));
    if (!id) return "formulaire";
    if ("erreur" in nom) return nom.erreur;
    if ("erreur" in nomAr) return nomAr.erreur;
    return renommerMatiere(etablissementId, id, { nom: nom.nom, nomAr: nomAr.nom });
  });
}

export async function ajouterMatieresCourantesAction(_p: EtatAction, _formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    await ajouterMatieresCourantes(etablissementId);
    return { ok: true };
  });
}

export async function supprimerMatiereAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("supprime", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? supprimerMatiere(etablissementId, id) : "formulaire";
  });
}

/** Champs « coef-<matiereId> » : un coefficient par matière, vide = hors programme. */
export async function enregistrerProgrammeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const niveauId = texte(formData, "niveauId");
    if (!niveauId) return "formulaire";

    const lignes: { matiereId: string; coefficient: number | null }[] = [];
    for (const [champ, valeur] of formData.entries()) {
      if (!champ.startsWith("coef-")) continue;
      const coefficient = parserCoefficient(valeur);
      if (coefficient === undefined) return "coefficientInvalide";
      lignes.push({ matiereId: champ.slice("coef-".length), coefficient });
    }
    return enregistrerProgramme(etablissementId, { niveauId, sectionId: texte(formData, "sectionId") }, lignes);
  });
}

/** Autorise ou retire la calculatrice des « Outils d'aide » pour une matière. */
export async function reglerCalculatriceAction(formData: FormData): Promise<void> {
  const acces = await autoriserEcriture("DIRECTION");
  const id = formData.get("id");
  if (!acces || typeof id !== "string" || !id) return;
  await reglerCalculatrice(etablissementDe(acces), id, formData.get("autorisee") === "1");
  revalidatePath("/direction", "layout");
  revalidatePath("/eleve", "layout");
}
