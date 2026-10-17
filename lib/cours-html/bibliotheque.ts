import "server-only";
import { prisma } from "@/lib/prisma";
import type { Acces } from "@/lib/acces";
import { exigerAdminPlateforme } from "@/lib/acces-compte";
import { calculatriceDeLaMatiere } from "@/lib/amenagements";
import { outilsAvancesOuverts } from "@/lib/tableau-de-bord";
import { correctionVisible } from "@/lib/studio/devoirs-regles";
import { lireContenu, lirePreferencesLecture, lireReglagesDevoir, type ContenuCours } from "@/lib/studio/types";
import { catalogue, pageDuCatalogue } from "./catalogue";
import { fichiersDeLaPage, type LanguePage, type PageCatalogue } from "./catalogue-regles";
import { collageAutorise } from "./cours-interactif";

// Bibliothèque officielle : quels établissements voient quelles pages, et
// contexte d'une page demandée (droit de la voir, corrigé, outils de l'élève).

/** Pages ouvertes à un établissement (celles qui existent encore dans le code). */
export async function pagesDeLEtablissement(etablissementId: string): Promise<PageCatalogue[]> {
  const acces = await prisma.accesBibliotheque.findMany({ where: { etablissementId }, select: { page: true } });
  const ouvertes = new Set(acces.map((a) => a.page));
  return (await catalogue()).filter((p) => ouvertes.has(p.id));
}

/** Pour l'écran de la plateforme : chaque page et les établissements qui la voient. */
export async function accesParPage(acteurId: string): Promise<Map<string, Set<string>>> {
  await exigerAdminPlateforme(acteurId);
  const lignes = await prisma.accesBibliotheque.findMany({ select: { page: true, etablissementId: true } });
  const parPage = new Map<string, Set<string>>();
  for (const l of lignes) {
    const ens = parPage.get(l.page) ?? new Set<string>();
    ens.add(l.etablissementId);
    parPage.set(l.page, ens);
  }
  return parPage;
}

/** Ouvre ou ferme des pages à des établissements (administrateur de la plateforme). */
export async function reglerAcces(acteurId: string, pages: string[], etablissementIds: string[], ouvert: boolean): Promise<number> {
  await exigerAdminPlateforme(acteurId);
  const connues = new Set((await catalogue()).map((p) => p.id));
  const valides = pages.filter((p) => connues.has(p));
  const etablissements = (await prisma.etablissement.findMany({ where: { id: { in: etablissementIds } }, select: { id: true } })).map((e) => e.id);
  if (!valides.length || !etablissements.length) return 0;
  if (!ouvert) {
    return (await prisma.accesBibliotheque.deleteMany({ where: { page: { in: valides }, etablissementId: { in: etablissements } } })).count;
  }
  const data = valides.flatMap((page) => etablissements.map((etablissementId) => ({ page, etablissementId })));
  return (await prisma.accesBibliotheque.createMany({ data, skipDuplicates: true })).count;
}

/** Le contenu contient-il un bloc qui affiche cette page ? */
export function contenuAfficheLaPage(contenu: ContenuCours, page: string): boolean {
  return contenu.some((b) => b.type === "bibliotheque" && (b.props as { page?: unknown }).page === page);
}

export type DemandePage = { page: string; langue: LanguePage; devoir?: string; cours?: string };

export type ContextePage = {
  fichier: string;
  langue: LanguePage;
  estProf: boolean;
  corrigeAutorise: boolean;
  collageLibre: boolean;
  calculatrice: boolean;
  confort: { confortPoliceAdaptee: boolean; confortInterlignage: boolean; confortFondTeinte: boolean; confortAnimationsReduites: boolean } | null;
  consignesDecoupees: boolean;
};

const PROF = { estProf: true, corrigeAutorise: true, collageLibre: true, calculatrice: true, confort: null, consignesDecoupees: false } as const;

/**
 * Contexte d'une page demandée, ou null (la route répond alors 404) :
 *  - administrateur de la plateforme : toute page, en aperçu ;
 *  - sinon la page doit être ouverte à l'établissement du compte, et affichée
 *    par un devoir (élève de la classe, enseignant du cours, direction) ou par
 *    un cours du studio (enseignant qui peut le lire, direction).
 */
export async function contexteDePage(acces: Acces, d: DemandePage): Promise<ContextePage | null> {
  const page = await pageDuCatalogue(d.page);
  const choix = page && fichiersDeLaPage(page, d.langue);
  if (!choix) return null;
  const base = { fichier: choix.fichier, langue: choix.langue };
  if (acces.role === "SUPER_ADMIN") return { ...base, ...PROF };

  const etablissementId = acces.etablissementId;
  if (!etablissementId) return null;
  const ouverte = await prisma.accesBibliotheque.findUnique({ where: { page_etablissementId: { page: d.page, etablissementId } }, select: { page: true } });
  if (!ouverte || !(await outilsAvancesOuverts(etablissementId))) return null;

  if (d.devoir) {
    const devoir = await prisma.devoirCours.findFirst({
      where: { id: d.devoir, etablissementId },
      select: { id: true, classeId: true, ouvertLe: true, reglages: true, version: { select: { contenu: true } }, cours: { select: { enseignantId: true, matiereId: true, coEditeurs: { select: { enseignantId: true } } } } },
    });
    if (!devoir || !contenuAfficheLaPage(lireContenu(devoir.version.contenu), d.page)) return null;
    if (acces.role === "DIRECTION") return { ...base, ...PROF };
    if (acces.role === "ENSEIGNANT") {
      const sonCours = devoir.cours.enseignantId === acces.id || devoir.cours.coEditeurs.some((c) => c.enseignantId === acces.id);
      return sonCours ? { ...base, ...PROF } : null;
    }
    if (acces.role !== "ELEVE" || devoir.ouvertLe > new Date()) return null;
    const eleve = await prisma.user.findFirst({
      where: { id: acces.id, etablissementId, classeId: devoir.classeId },
      select: { confortPoliceAdaptee: true, confortInterlignage: true, confortFondTeinte: true, confortAnimationsReduites: true, preferencesLecture: true, amenagements: { select: { type: true } } },
    });
    if (!eleve) return null;
    const reglages = lireReglagesDevoir(devoir.reglages);
    const copie = await prisma.copieEleve.findUnique({ where: { devoirId_eleveId: { devoirId: devoir.id, eleveId: acces.id } }, select: { statut: true } });
    const corrigeAutorise = reglages.corrigeVisible === true || (reglages.mode === "devoir" && correctionVisible(reglages.correction, copie?.statut ?? "EN_COURS"));
    const { amenagements, preferencesLecture, ...confort } = eleve;
    return {
      ...base,
      estProf: false,
      corrigeAutorise,
      collageLibre: collageAutorise({ collageAutorise: reglages.collageAutorise === true, correctionVisible: corrigeAutorise }),
      calculatrice: amenagements.some((a) => a.type === "CALCULATRICE") || (await calculatriceDeLaMatiere(etablissementId, devoir.cours.matiereId)),
      confort,
      consignesDecoupees: preferencesLecture != null && lirePreferencesLecture(preferencesLecture).pasAPas,
    };
  }

  if (d.cours && (acces.role === "ENSEIGNANT" || acces.role === "DIRECTION")) {
    const lisible = acces.role === "DIRECTION" ? {} : { OR: [{ enseignantId: acces.id }, { coEditeurs: { some: { enseignantId: acces.id } } }, { partage: "ETABLISSEMENT" as const }] };
    const cours = await prisma.cours.findFirst({ where: { id: d.cours, etablissementId, statut: { not: "ARCHIVE" }, ...lisible }, select: { contenu: true } });
    return cours && contenuAfficheLaPage(lireContenu(cours.contenu), d.page) ? { ...base, ...PROF } : null;
  }
  return null;
}
