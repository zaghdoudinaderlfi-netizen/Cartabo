"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import { AvatarPhotoError, televerserPhotoAvatar, supprimerPhotoAvatar } from "@/lib/avatar-photo";
import { prisma } from "@/lib/prisma";
import { AUCUN, AVATAR_CATEGORIES, estStyleAvatar, type AvatarOptions } from "@/lib/avatar";
import { parserDateNaissance } from "@/lib/utilisateurs";
import { CHAMPS_CONFORT_LECTURE, type PrefsConfortLecture } from "@/lib/confort-lecture";

export async function modifierProfilAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const t = await getTranslations("profil.erreurs");
  const acces = await autoriserEcriture();
  if (!acces) return t("acces");

  const nom = formData.get("nom");
  const prenom = formData.get("prenom");

  if (typeof nom !== "string" || typeof prenom !== "string") {
    return t("formulaire");
  }

  if (!nom.trim()) {
    return t("nomObligatoire");
  }

  await prisma.user.update({
    where: { id: acces.id },
    data: { nom: nom.trim(), prenom: prenom.trim() || null },
  });

  revalidatePath("/profil");
  return "ok";
}

export async function modifierDateNaissanceAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const t = await getTranslations("profil.erreurs");
  const acces = await autoriserEcriture();
  if (!acces) return t("acces");

  const dateNaissance = formData.get("dateNaissance");
  if (typeof dateNaissance !== "string" || !dateNaissance) {
    return t("naissanceInvalide");
  }

  const resultat = parserDateNaissance(dateNaissance);
  if ("erreur" in resultat) return t(resultat.erreur);

  await prisma.user.update({
    where: { id: acces.id },
    data: { dateNaissance: resultat.date },
  });

  revalidatePath("/profil");
  return "ok";
}

export async function changerMdpAction(
  _prev: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const t = await getTranslations("motDePasse.erreurs");
  const acces = await autoriserEcriture();
  if (!acces) return t("acces");

  const ancien = formData.get("ancien");
  const nouveau = formData.get("nouveau");
  const confirmation = formData.get("confirmation");

  if (
    (ancien !== null && typeof ancien !== "string") ||
    typeof nouveau !== "string" ||
    typeof confirmation !== "string"
  ) return t("formulaire");

  if (nouveau.length < 8) return t("tropCourt");
  if (nouveau !== confirmation) return t("different");

  const user = await prisma.user.findUnique({
    where: { id: acces.id },
    select: { motDePasse: true, doitChangerMdp: true },
  });
  if (!user) return t("acces");

  // Juste après une réinitialisation par le prof, l'élève vient de
  // s'authentifier avec ce mot de passe temporaire à l'instant — le
  // redemander ici n'apporte rien et double la friction (voir
  // components/profil/changer-mdp-form.tsx, qui masque alors ce champ).
  // `doitChangerMdp` est relu en base, jamais fait confiance côté client.
  if (!user.doitChangerMdp) {
    // Même souci que la connexion (auth.ts) : `ancien` est souvent le code
    // temporaire donné par le prof, retapé ici sur un clavier qui peut
    // ajouter un espace de fin — sans trim, une saisie valide échouait par
    // intermittence.
    if (typeof ancien !== "string") return t("formulaire");
    const valide = await bcrypt.compare(ancien.trim(), user.motDePasse);
    if (!valide) return t("actuelIncorrect");
  }

  const hash = await bcrypt.hash(nouveau, 12);
  await prisma.user.update({
    where: { id: acces.id },
    data: { motDePasse: hash, doitChangerMdp: false },
  });

  return "ok";
}

export async function modifierEmailAction(
  _prev: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  const t = await getTranslations("profil.erreurs");
  const acces = await autoriserEcriture();
  if (!acces) return t("acces");

  const email = formData.get("email");
  if (typeof email !== "string") return t("formulaire");

  const emailNettoye = email.trim().toLowerCase();
  if (emailNettoye && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNettoye)) {
    return t("emailInvalide");
  }

  if (emailNettoye) {
    const existant = await prisma.user.findFirst({
      where: { email: emailNettoye, NOT: { id: acces.id } },
    });
    if (existant) return t("emailUtilise");
  }

  await prisma.user.update({
    where: { id: acces.id },
    data: { email: emailNettoye || undefined },
  });

  revalidatePath("/profil");
  return "ok";
}

/** Sauvegarde la config d'avatar (constructeur). Renvoie "ok" ou un message d'erreur. */
export async function enregistrerAvatarAction(
  style: string,
  options: Record<string, string>
): Promise<string> {
  const t = await getTranslations("profil.erreurs");
  const acces = await autoriserEcriture();
  // L'avatar dessiné est réservé aux élèves.
  if (!acces || acces.role !== "ELEVE") return t("acces");

  if (!estStyleAvatar(style)) {
    return t("avatarInvalide");
  }

  // On ne garde que les options connues, avec une valeur autorisée pour
  // chaque partie (anti-falsification du formulaire).
  const optionsValidees: AvatarOptions = {};
  for (const categorie of AVATAR_CATEGORIES[style]) {
    for (const control of categorie.controls) {
      const valeur = options[control.optionKey];
      const valide = control.choices.some((c) => c.value === valeur);
      optionsValidees[control.optionKey] = valide
        ? valeur
        : control.probabilityKey
          ? AUCUN
          : control.choices.find((c) => c.value !== AUCUN)?.value ?? control.choices[0].value;
    }
  }

  await prisma.user.update({
    where: { id: acces.id },
    data: { avatarStyle: style, avatarOptions: optionsValidees },
  });

  revalidatePath("/", "layout");
  return "ok";
}

/**
 * Bascule un seul réglage de confort de lecture (un appel par toggle, voir
 * confort-lecture-form.tsx) — même principe que basculerCorrectionVisibleAction
 * (app/prof/cours/actions.ts) : mise à jour optimiste côté client, un champ à
 * la fois plutôt qu'un formulaire complet à soumettre.
 */
export async function modifierConfortLectureAction(formData: FormData): Promise<void> {
  const acces = await autoriserEcriture();
  if (!acces) return;

  const champ = formData.get("champ");
  const valeur = formData.get("valeur") === "true";
  if (
    typeof champ !== "string" ||
    !CHAMPS_CONFORT_LECTURE.includes(champ as keyof PrefsConfortLecture)
  ) return;

  await prisma.user.update({
    where: { id: acces.id },
    data: { [champ]: valeur },
  });

  revalidatePath("/profil");
}

// Photo de profil réelle : réservée aux adultes. Les élèves n'ont que
// l'avatar dessiné (enregistrerAvatarAction ci-dessus).
export async function modifierPhotoAvatarAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const t = await getTranslations("profil.erreurs");
  const acces = await autoriserEcriture("SUPER_ADMIN", "DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "PARENT");
  if (!acces) return t("acces");

  const utilisateur = await prisma.user.findUnique({
    where: { id: acces.id },
    select: { avatarPhotoUrl: true },
  });

  // Suppression explicite : revenir à l'avatar par défaut.
  if (formData.get("supprimerPhoto") === "on") {
    await supprimerPhotoAvatar(utilisateur?.avatarPhotoUrl ?? null);
    await prisma.user.update({ where: { id: acces.id }, data: { avatarPhotoUrl: null } });
    revalidatePath("/", "layout");
    return "ok";
  }

  const fichier = formData.get("photo");
  if (!(fichier instanceof File) || fichier.size === 0) {
    return t("photoChoisir");
  }

  let avatarPhotoUrl: string;
  try {
    avatarPhotoUrl = await televerserPhotoAvatar(acces.id, fichier);
  } catch (err) {
    if (err instanceof AvatarPhotoError) return t(err.code);
    throw err;
  }

  await supprimerPhotoAvatar(utilisateur?.avatarPhotoUrl ?? null);
  await prisma.user.update({ where: { id: acces.id }, data: { avatarPhotoUrl } });

  revalidatePath("/", "layout");
  return "ok";
}
