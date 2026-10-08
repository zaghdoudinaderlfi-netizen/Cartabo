"use server";

import { revalidatePath } from "next/cache";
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
  const user = await utilisateurConnecte();
  if (!user) return "Connecte-toi pour utiliser le pense-bête.";

  const t = typeof texte === "string" ? texte.trim() : "";
  if (!t) return "Écris ton rappel.";
  if (t.length > TEXTE_MAX) return `${TEXTE_MAX} caractères maximum.`;
  const d = typeof date === "string" && date ? date : null;
  if (d && !estDateValide(d)) return "Date invalide.";
  const h = d && typeof heure === "string" && heure ? heure : null;
  if (h && !estHeureValide(h)) return "Heure invalide.";

  const nombre = await prisma.penseBete.count({ where: { userId: user.id } });
  if (nombre >= RAPPELS_MAX) return `${RAPPELS_MAX} rappels maximum : coche ceux qui sont faits.`;

  await prisma.penseBete.create({
    data: { userId: user.id, texte: t, date: d ? new Date(`${d}T00:00:00Z`) : null, heure: h },
  });
  rafraichir();
}

export async function supprimerRappelAction(id: string): Promise<string | undefined> {
  const user = await utilisateurConnecte();
  if (!user) return "Connecte-toi pour utiliser le pense-bête.";
  if (typeof id !== "string") return "Rappel introuvable.";
  await prisma.penseBete.deleteMany({ where: { id, userId: user.id } });
  rafraichir();
}

// Agenda Google affiché sur le tableau de bord prof (lien d'intégration
// public ou privé, collé une fois). Chaîne vide = retirer l'agenda.
export async function enregistrerAgendaGoogleAction(saisie: string): Promise<string | undefined> {
  const user = await utilisateurConnecte();
  if (!user || user.role === "ELEVE" || user.role === "PARENT") {
    return "Accès refusé.";
  }
  const brut = typeof saisie === "string" ? saisie.trim() : "";
  let lien: string | null = null;
  if (brut) {
    lien = normaliserLienAgendaGoogle(brut);
    if (!lien) {
      return "Ce n'est pas un lien d'intégration Google Agenda (il commence par https://calendar.google.com/calendar/embed).";
    }
  }
  await prisma.user.update({ where: { id: user.id }, data: { googleAgendaEmbed: lien } });
  rafraichir();
}
