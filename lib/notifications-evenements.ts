import "server-only";
import { getTranslations } from "next-intl/server";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { prisma } from "./prisma";
import { notify } from "./notifications";
import { nomCompletLocalise } from "./utilisateurs";

// Événements de la vie scolaire qui préviennent des comptes : devoir donné,
// rappel de la veille, cours publié, bulletin disponible. Chaque texte est
// écrit dans la langue du destinataire. Une notification qui échoue ne doit
// jamais faire échouer l'action qui l'a déclenchée : tout est attrapé ici.

type Langue = "fr" | "ar";
const langueDe = (compte: { langue: string }): Langue => (compte.langue === "AR" ? "ar" : "fr");

/** Élèves actifs de classes, rangés par langue. */
async function elevesParLangue(etablissementId: string, classeIds: string[]) {
  const eleves = await prisma.user.findMany({
    where: { etablissementId, classeId: { in: classeIds }, role: "ELEVE", statut: "ACTIF" },
    select: { id: true, langue: true },
  });
  return (["fr", "ar"] as const).map((langue) => ({ langue, ids: eleves.filter((e) => langueDe(e) === langue).map((e) => e.id) })).filter((g) => g.ids.length > 0);
}

const journal = (quoi: string) => (e: unknown) => console.error(`Notification non envoyée (${quoi}) :`, e instanceof Error ? e.message : e);

/** Un devoir vient d'être donné à une classe : ses élèves sont prévenus. */
export async function notifierDevoir(etablissementId: string, { classeId, matiereId, pourLe, description }: { classeId: string; matiereId: string; pourLe: Date; description: string }) {
  try {
    const [matiere, groupes] = await Promise.all([
      prisma.matiere.findFirst({ where: { id: matiereId, etablissementId }, select: { nom: true, nomAr: true } }),
      elevesParLangue(etablissementId, [classeId]),
    ]);
    if (!matiere) return;
    for (const { langue, ids } of groupes) {
      const t = await getTranslations({ locale: langue, namespace: "notif.devoir" });
      const nom = nomLocalise(langue, matiere);
      await notify(ids, {
        type: "DEVOIR",
        titre: t("titre", { matiere: nom }),
        titreGroupe: (nombre) => t("groupe", { nombre, matiere: nom }),
        corps: t("corps", { date: formaterDate(langue, pourLe), description }),
        lien: `/eleve/cahier?matiere=${matiereId}`,
      });
    }
  } catch (e) {
    journal("devoir")(e);
  }
}

/**
 * Rappel de la veille : les devoirs à rendre demain, pas encore rappelés.
 * Appelé une fois par jour par la tâche planifiée. Renvoie le nombre de devoirs rappelés.
 */
export async function rappelerDevoirsDeDemain(maintenant = new Date()): Promise<number> {
  const demain = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate() + 1));
  const travaux = await prisma.travailAFaire.findMany({
    where: { pourLe: demain, rappelLe: null },
    select: { id: true, etablissementId: true, description: true, seance: { select: { classeId: true, matiereId: true, matiere: { select: { nom: true, nomAr: true } } } } },
  });
  for (const travail of travaux) {
    try {
      for (const { langue, ids } of await elevesParLangue(travail.etablissementId, [travail.seance.classeId])) {
        const t = await getTranslations({ locale: langue, namespace: "notif.devoir" });
        await notify(ids, {
          type: "DEVOIR",
          titre: t("rappel", { matiere: nomLocalise(langue, travail.seance.matiere) }),
          corps: travail.description,
          lien: `/eleve/cahier?matiere=${travail.seance.matiereId}&rappel=1`,
        });
      }
      await prisma.travailAFaire.update({ where: { id: travail.id }, data: { rappelLe: new Date() } });
    } catch (e) {
      journal("rappel de devoir")(e);
    }
  }
  return travaux.length;
}

/** Une leçon vient d'être publiée : les élèves des classes du chapitre sont prévenus. */
export async function notifierCours(etablissementId: string, leconId: string) {
  try {
    const lecon = await prisma.lecon.findFirst({
      where: { id: leconId, etablissementId, publiee: true },
      select: { titre: true, chapitre: { select: { matiereId: true, matiere: { select: { nom: true, nomAr: true } }, classes: { select: { classeId: true } } } } },
    });
    if (!lecon) return;
    for (const { langue, ids } of await elevesParLangue(etablissementId, lecon.chapitre.classes.map((c) => c.classeId))) {
      const t = await getTranslations({ locale: langue, namespace: "notif.cours" });
      const matiere = nomLocalise(langue, lecon.chapitre.matiere);
      await notify(ids, {
        type: "COURS",
        titre: t("titre", { matiere }),
        titreGroupe: (nombre) => t("groupe", { nombre, matiere }),
        corps: lecon.titre,
        // Un seul lien par matière : plusieurs leçons publiées d'affilée se regroupent.
        lien: `/eleve/cours?matiere=${lecon.chapitre.matiereId}`,
      });
    }
  } catch (e) {
    journal("cours")(e);
  }
}

/** Un trimestre vient d'être clôturé : ses bulletins sont publiés, les élèves et leurs parents sont prévenus. */
export async function notifierBulletins(etablissementId: string, periodeId: string) {
  try {
    const periode = await prisma.periode.findFirst({
      where: { id: periodeId, cloturee: true, anneeScolaire: { etablissementId } },
      select: { nom: true, nomAr: true, anneeScolaireId: true },
    });
    if (!periode) return;
    const eleves = await prisma.user.findMany({
      where: { etablissementId, role: "ELEVE", statut: "ACTIF", classe: { anneeScolaireId: periode.anneeScolaireId } },
      select: { id: true, langue: true, nom: true, prenom: true, nomAr: true, prenomAr: true, parents: { where: { parent: { etablissementId, role: "PARENT", statut: "ACTIF" } }, select: { parent: { select: { id: true, langue: true } } } } },
    });
    for (const eleve of eleves) {
      const pour = async (compte: { id: string; langue: string }, parent: boolean) => {
        const langue = langueDe(compte);
        const t = await getTranslations({ locale: langue, namespace: "notif.bulletin" });
        await notify([compte.id], {
          type: "BULLETIN",
          priorite: "IMPORTANTE",
          titre: parent ? t("parent", { eleve: nomCompletLocalise(langue, eleve) }) : t("eleve"),
          corps: t("corps", { periode: nomLocalise(langue, periode) }),
          lien: parent ? `/parent/bulletins?enfant=${eleve.id}` : "/eleve/bulletins",
        });
      };
      await pour(eleve, false);
      for (const { parent } of eleve.parents) await pour(parent, true);
    }
  } catch (e) {
    journal("bulletins")(e);
  }
}

/** Un prof vient d'ouvrir un cours en direct : les élèves de la classe sont prévenus (push urgent), avec le lien pour rejoindre. */
export async function notifierCoursEnDirect(etablissementId: string, coursId: string): Promise<number> {
  try {
    const cours = await prisma.coursEnDirect.findFirst({
      where: { id: coursId, etablissementId },
      select: { enseignement: { select: { classeId: true, matiere: { select: { nom: true, nomAr: true } }, enseignant: { select: { nom: true, prenom: true, nomAr: true, prenomAr: true } } } } },
    });
    if (!cours) return 0;
    const { classeId, matiere, enseignant } = cours.enseignement;
    const groupes = await elevesParLangue(etablissementId, [classeId]);
    for (const { langue, ids } of groupes) {
      const t = await getTranslations({ locale: langue, namespace: "notif.direct" });
      await notify(ids, {
        type: "COURS",
        priorite: "URGENTE",
        titre: t("titre", { matiere: nomLocalise(langue, matiere) }),
        corps: t("corps", { nom: nomCompletLocalise(langue, enseignant) }),
        lien: `/eleve/direct/${coursId}`,
        tag: `direct:${coursId}`,
      });
    }
    return groupes.reduce((n, g) => n + g.ids.length, 0);
  } catch (e) {
    journal("cours en direct")(e);
    return 0;
  }
}
