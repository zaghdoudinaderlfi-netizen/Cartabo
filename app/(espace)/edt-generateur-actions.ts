"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { appliquerEdt, copierVolumesAuNiveau, effacerCoursGeneres, enregistrerCadreEdt, enregistrerIndisponibilites, enregistrerVolumes, lireCadreEdt } from "@/lib/edt-generation";
import { heuresOuvertes, lireCadre, lireGraine, lireMode, lireVolume } from "@/lib/edt-generateur";

// Générateur d'emploi du temps : seule la direction le règle et l'applique.
// L'établissement vient du compte connecté, jamais du formulaire.

function partout() {
  for (const espace of ["/direction", "/enseignant", "/eleve", "/parent", "/vie-scolaire"]) revalidatePath(espace, "layout");
}

export async function enregistrerCadreAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("edt.generateur");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const cadre = lireCadre({ jours: formData.getAll("jours"), debut: formData.get("debut"), fin: formData.get("fin"), pauseDebut: formData.get("pauseDebut"), pauseFin: formData.get("pauseFin"), apresMidisLibres: formData.getAll("apresMidisLibres"), maxParJour: formData.get("maxParJour") });
  if (!cadre.ok) return { ok: false, message: t(`erreurs.${cadre.erreur}`) };
  const { ok: _ok, ...valeurs } = cadre;
  await enregistrerCadreEdt(etablissementDe(acces), valeurs);
  revalidatePath("/direction/emploi-du-temps", "layout");
  return { ok: true, message: t("cadre.enregistre") };
}

export async function enregistrerVolumesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("edt.generateur");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const classeId = formData.get("classeId");
  if (typeof classeId !== "string" || !classeId) return { ok: false, message: t("erreurs.formulaire") };
  const volumes: { id: string; heures: number; seance: number }[] = [];
  for (const [cle, valeur] of formData.entries()) {
    if (!cle.startsWith("heures:")) continue;
    const id = cle.slice("heures:".length);
    const volume = lireVolume(valeur, formData.get(`seance:${id}`));
    if (!volume) return { ok: false, message: t("erreurs.volumeInvalide") };
    volumes.push({ id, ...volume });
  }
  await enregistrerVolumes(etablissementDe(acces), classeId, volumes);
  revalidatePath("/direction/emploi-du-temps", "layout");
  return { ok: true, message: t("heures.enregistre") };
}

export async function copierVolumesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("edt.generateur");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const classeId = formData.get("classeId");
  if (typeof classeId !== "string" || !classeId) return { ok: false, message: t("erreurs.formulaire") };
  const n = await copierVolumesAuNiveau(etablissementDe(acces), classeId);
  revalidatePath("/direction/emploi-du-temps", "layout");
  return { ok: true, message: t("heures.copie", { n }) };
}

export async function enregistrerIndisponibilitesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("edt.generateur");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const enseignantId = formData.get("enseignantId");
  if (typeof enseignantId !== "string" || !enseignantId) return { ok: false, message: t("erreurs.formulaire") };
  // Seules les heures ouvertes du cadre se cochent : le reste est écarté.
  const etablissementId = etablissementDe(acces);
  const cadre = await lireCadreEdt(etablissementId);
  const cases = formData
    .getAll("case")
    .map((v) => (typeof v === "string" ? /^([1-6])-(\d{1,2})$/.exec(v) : null))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ jour: Number(m[1]), heure: Number(m[2]) }))
    .filter((c) => heuresOuvertes(cadre, c.jour).includes(c.heure));
  if (!(await enregistrerIndisponibilites(etablissementId, enseignantId, cases))) return { ok: false, message: t("erreurs.formulaire") };
  revalidatePath("/direction/emploi-du-temps", "layout");
  return { ok: true, message: t("enseignants.enregistre") };
}

/** Écrit dans l'emploi du temps la proposition affichée (même graine, même mode). */
export async function appliquerEdtAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("edt.generateur");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const resultat = await appliquerEdt(etablissementDe(acces), { graine: lireGraine(formData.get("graine")), mode: lireMode(formData.get("mode")) });
  partout();
  return { ok: true, message: t("proposition.applique", { n: resultat.places }) };
}

export async function effacerCoursGeneresAction(_p: EtatAction, _formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("edt.generateur");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const n = await effacerCoursGeneres(etablissementDe(acces));
  partout();
  return { ok: true, message: t("proposition.efface", { n }) };
}
