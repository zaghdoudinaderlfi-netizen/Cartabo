"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import { genererMdpTemporaire, parserDateNaissance } from "@/lib/utilisateurs";

// ── Vérification du rôle PROF ─────────────────────────────────────────────────

export async function verifierProf() {
  const session = await auth();
  if (session?.user?.role !== "PROF") throw new Error("Accès refusé.");
  return session.user;
}

// PROF : tous les élèves. COLLEGUE : uniquement ceux de ses classes.
async function verifierAcces() {
  const acces = await accesProfOuCollegue();
  if (!acces) throw new Error("Accès refusé.");
  return acces;
}

// ── Réinitialisation du mot de passe par l'admin ──────────────────────────────

/**
 * Réinitialise le mot de passe d'un élève et renvoie le mot de passe temporaire
 * EN CLAIR (affiché une seule fois à l'écran, jamais stocké en clair).
 */
export async function reinitMdpEleveAction(eleveId: string): Promise<{
  ok: boolean;
  mdpTemp?: string;
  erreur?: string;
}> {
  // PROF : tout élève. COLLEGUE : uniquement un élève de ses classes.
  const acces = await accesProfOuCollegue();
  if (!acces) return { ok: false, erreur: "Accès refusé." };

  const eleve = await prisma.user.findUnique({
    where: { id: eleveId, role: "ELEVE" },
    select: { id: true, classeId: true },
  });
  if (!eleve || !peutAccederClasse(acces, eleve.classeId)) {
    return { ok: false, erreur: "Élève introuvable." };
  }

  const mdpTemp = genererMdpTemporaire();
  const hash = await bcrypt.hash(mdpTemp, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: eleveId },
      data: { motDePasse: hash, doitChangerMdp: true },
    }),
    // Invalider tous les tokens de réinitialisation existants
    prisma.tokenReinitMdp.updateMany({
      where: { userId: eleveId, utilise: false },
      data: { utilise: true },
    }),
  ]);

  revalidatePath("/prof/admin");
  return { ok: true, mdpTemp };
}

// ── Modification du profil d'un élève ─────────────────────────────────────────

export async function modifierEleveAction(
  _prev: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  let acces;
  try {
    acces = await verifierAcces();
  } catch {
    return "Accès refusé.";
  }

  const eleveId = formData.get("eleveId");
  const nom = formData.get("nom");
  const prenom = formData.get("prenom");
  const classeId = formData.get("classeId");
  const email = formData.get("email");
  const dateNaissance = formData.get("dateNaissance");
  const tempsMajoreMultiplicateur = formData.get("tempsMajoreMultiplicateur");
  const consignesDecoupees = formData.get("consignesDecoupees") === "on";
  const pasDeSignalementOrthographe = formData.get("pasDeSignalementOrthographe") === "on";

  if (
    typeof eleveId !== "string" ||
    typeof nom !== "string" ||
    typeof prenom !== "string" ||
    typeof classeId !== "string" ||
    typeof email !== "string" ||
    (dateNaissance !== null && typeof dateNaissance !== "string") ||
    typeof tempsMajoreMultiplicateur !== "string"
  ) return "Formulaire invalide.";

  // Aménagements PAP — voir la section dédiée du schéma (prisma/schema.prisma)
  // et de app/prof/admin/admin-client.tsx : donnée sensible, jamais exposée à
  // l'élève. Multiplicateurs limités à une liste fermée, pas de valeur libre.
  const MULTIPLICATEURS_AUTORISES = [1, 1.25, 1.5, 1.75, 2];
  const multiplicateur = parseFloat(tempsMajoreMultiplicateur);
  if (!MULTIPLICATEURS_AUTORISES.includes(multiplicateur)) {
    return "Multiplicateur de temps majoré invalide.";
  }

  if (!nom.trim()) return "Le nom est obligatoire.";

  // Champ absent (élève sans email, voir le formulaire) : on ne touche pas à
  // la date de naissance. Présent mais vide : le prof a effacé le champ,
  // volontaire. Présent et rempli : on la (re)valide comme à l'inscription.
  let nouvelleDateNaissance: Date | null | undefined;
  if (typeof dateNaissance === "string") {
    if (dateNaissance.trim() === "") {
      nouvelleDateNaissance = null;
    } else {
      const resultatDate = parserDateNaissance(dateNaissance);
      if ("erreur" in resultatDate) return resultatDate.erreur;
      nouvelleDateNaissance = resultatDate.date;
    }
  }

  const eleve = await prisma.user.findUnique({
    where: { id: eleveId, role: "ELEVE" },
    select: { id: true, classeId: true },
  });
  if (!eleve || !peutAccederClasse(acces, eleve.classeId)) return "Élève introuvable.";

  const emailNettoye = email.trim().toLowerCase();
  if (emailNettoye && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNettoye)) {
    return "Adresse email invalide.";
  }

  if (emailNettoye) {
    const doublonEmail = await prisma.user.findFirst({
      where: { email: emailNettoye, NOT: { id: eleveId } },
    });
    if (doublonEmail) return "Cette adresse email est déjà utilisée.";
  }

  const nouvelleClasseId = classeId.trim() || null;
  if (nouvelleClasseId) {
    const classe = await prisma.classe.findUnique({ where: { id: nouvelleClasseId } });
    if (!classe || !peutAccederClasse(acces, nouvelleClasseId)) return "Classe introuvable.";
  } else if (acces.classeIds !== null) {
    return "Un élève doit rester dans une de tes classes.";
  }

  await prisma.user.update({
    where: { id: eleveId },
    data: {
      nom: nom.trim(),
      prenom: prenom.trim() || null,
      classeId: nouvelleClasseId,
      ...(emailNettoye ? { email: emailNettoye } : {}),
      ...(nouvelleDateNaissance !== undefined ? { dateNaissance: nouvelleDateNaissance } : {}),
      tempsMajoreMultiplicateur: multiplicateur,
      consignesDecoupees,
      pasDeSignalementOrthographe,
    },
  });

  revalidatePath("/prof/admin");
  return "ok";
}

// ── Déplacement d'un élève entre classes (glisser-déposer) ────────────────────

export async function deplacerEleveAction(
  eleveId: string,
  nouvelleClasseId: string | null,
): Promise<{ ok: boolean; erreur?: string; classeNom?: string }> {
  let acces;
  try {
    acces = await verifierAcces();
  } catch {
    return { ok: false, erreur: "Accès refusé." };
  }

  const eleve = await prisma.user.findUnique({
    where: { id: eleveId, role: "ELEVE" },
    select: { id: true, classeId: true },
  });
  if (!eleve || !peutAccederClasse(acces, eleve.classeId)) return { ok: false, erreur: "Élève introuvable." };

  if (!nouvelleClasseId && acces.classeIds !== null) {
    return { ok: false, erreur: "Un élève doit rester dans une de tes classes." };
  }
  let classeNom: string | undefined;
  if (nouvelleClasseId) {
    const classe = await prisma.classe.findUnique({
      where: { id: nouvelleClasseId },
      select: { nom: true },
    });
    if (!classe || !peutAccederClasse(acces, nouvelleClasseId)) {
      return { ok: false, erreur: "Classe introuvable." };
    }
    classeNom = classe.nom;
  }

  await prisma.user.update({
    where: { id: eleveId },
    data: { classeId: nouvelleClasseId },
  });

  revalidatePath("/prof/admin");
  return { ok: true, classeNom };
}

// ── Suppression d'un élève ─────────────────────────────────────────────────────

export async function supprimerEleveAction(eleveId: string): Promise<{
  ok: boolean;
  erreur?: string;
}> {
  let acces;
  try {
    acces = await verifierAcces();
  } catch {
    return { ok: false, erreur: "Accès refusé." };
  }

  const eleve = await prisma.user.findUnique({
    where: { id: eleveId, role: "ELEVE" },
    select: { id: true, classeId: true },
  });
  if (!eleve || !peutAccederClasse(acces, eleve.classeId)) return { ok: false, erreur: "Élève introuvable." };

  // Tout le reste (soumissions, tentatives de quiz, comptes-rendus,
  // notifications, suivi oral...) est en ON DELETE CASCADE sur User.id.
  await prisma.user.delete({ where: { id: eleveId } });

  revalidatePath("/prof/admin");
  revalidatePath("/prof/classes");
  return { ok: true };
}

// ── Suppression d'une classe (et de ses élèves) ────────────────────────────────

export async function supprimerClasseAction(classeId: string): Promise<{
  ok: boolean;
  erreur?: string;
}> {
  try {
    await verifierProf();
  } catch {
    return { ok: false, erreur: "Accès refusé." };
  }

  const classe = await prisma.classe.findUnique({
    where: { id: classeId },
    select: { id: true },
  });
  if (!classe) return { ok: false, erreur: "Classe introuvable." };

  // La contrainte User.classeId est ON DELETE SET NULL : supprimer la classe
  // seule ne ferait que détacher les élèves. On les supprime explicitement
  // d'abord (demande produit : "supprimer la classe supprime ses élèves"),
  // puis la classe — dans une transaction pour rester cohérent en cas d'échec.
  await prisma.$transaction([
    prisma.user.deleteMany({ where: { classeId, role: "ELEVE" } }),
    prisma.classe.delete({ where: { id: classeId } }),
  ]);

  revalidatePath("/prof/admin");
  revalidatePath("/prof/classes");
  return { ok: true };
}
