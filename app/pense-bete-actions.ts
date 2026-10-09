"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import { prisma } from "@/lib/prisma";
import {
  RAPPELS_MAX,
  TEXTE_MAX,
  estDateValide,
  estHeureValide,
  normaliserLienAgendaGoogle,
} from "@/lib/pense-bete-constants";

// Actions du pense-bête, communes à tous les tableaux de bord : chacun ne lit
// et ne modifie que ses propres rappels.

async function utilisateurConnecte() {
  return autoriserEcriture();
}

function rafraichir() {
  revalidatePath("/", "layout");
}

export async function ajouterRappelAction(
  texte: string,
  date: string,
  heure: string
): Promise<string | undefined> {
  const te = await getTranslations("penseBete.erreurs");
  const user = await utilisateurConnecte();
  if (!user) return te("connexion");

  const rappel = typeof texte === "string" ? texte.trim() : "";
  if (!rappel) return te("vide");
  if (rappel.length > TEXTE_MAX) return te("tropLong", { max: TEXTE_MAX });
  const d = typeof date === "string" && date ? date : null;
  if (d && !estDateValide(d)) return te("date");
  const h = d && typeof heure === "string" && heure ? heure : null;
  if (h && !estHeureValide(h)) return te("heure");

  const nombre = await prisma.penseBete.count({ where: { userId: user.id } });
  if (nombre >= RAPPELS_MAX) return te("trop", { max: RAPPELS_MAX });

  await prisma.penseBete.create({
    data: { userId: user.id, texte: rappel, date: d ? new Date(`${d}T00:00:00Z`) : null, heure: h },
  });
  rafraichir();
}

export async function supprimerRappelAction(id: string): Promise<string | undefined> {
  const te = await getTranslations("penseBete.erreurs");
  const user = await utilisateurConnecte();
  if (!user) return te("connexion");
  if (typeof id !== "string") return te("introuvable");
  await prisma.penseBete.deleteMany({ where: { id, userId: user.id } });
  rafraichir();
}

// Agenda Google affiché sur le tableau de bord prof (lien d'intégration
// public ou privé, collé une fois). Chaîne vide = retirer l'agenda.
export async function enregistrerAgendaGoogleAction(saisie: string): Promise<string | undefined> {
  const te = await getTranslations("penseBete.erreurs");
  const user = await utilisateurConnecte();
  if (!user || user.role === "ELEVE" || user.role === "PARENT") {
    return te("acces");
  }
  const brut = typeof saisie === "string" ? saisie.trim() : "";
  let lien: string | null = null;
  if (brut) {
    lien = normaliserLienAgendaGoogle(brut);
    if (!lien) {
      return te("agenda");
    }
  }
  await prisma.user.update({ where: { id: user.id }, data: { googleAgendaEmbed: lien } });
  rafraichir();
}
