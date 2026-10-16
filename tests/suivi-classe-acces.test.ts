// Suivi de la classe : formule, isolement entre établissements ET périmètre de
// l'enseignant, vérifiés sur une base de développement avec deux établissements
// jetables (supprimés à la fin). Sans DATABASE_URL (ou en production), ces
// tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("suivi de la classe : formule, isolement et périmètre", () => {
  let s: typeof import("../lib/suivi-classe");
  let cours: typeof import("../lib/cours");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-suivi-a-${suffixe}`;
  const B = `test-suivi-b-${suffixe}`;
  const jour = new Date();
  const dans = (jours: number) => new Date(jour.getTime() + jours * 24 * 3600 * 1000);

  // A : T1 enseigne M1 aux classes 1 et 2 ; T2 enseigne M2 à la classe 1. e1 et e2 en classe 1, e3 en classe 2.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", e3: "", lecon: "" };
  const b = { classe: "", m: "", t: "", e: "" };

  async function compte(etablissementId: string, role: "ENSEIGNANT" | "ELEVE", nom: string, classeId: string | null = null) {
    return (await prisma.user.create({ data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;
  }

  async function structure(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    return {
      classe: async (nom: string) => (await prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } })).id,
      matiere: async (code: string) => (await prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } })).id,
    };
  }

  async function quiz(etablissementId: string, enseignantId: string, matiereId: string, classeIds: string[], publie = true) {
    return (await prisma.quiz.create({ data: { etablissementId, enseignantId, matiereId, titre: "Q", publie, classes: { create: classeIds.map((classeId) => ({ classeId })) } } })).id;
  }

  beforeAll(async () => {
    s = await import("../lib/suivi-classe");
    cours = await import("../lib/cours");
    prisma = (await import("../lib/prisma")).prisma;

    const sa = await structure(A);
    a.classe1 = await sa.classe("7 B 1");
    a.classe2 = await sa.classe("7 B 2");
    a.m1 = await sa.matiere("M1");
    a.m2 = await sa.matiere("M2");
    a.t1 = await compte(A, "ENSEIGNANT", "t1-a");
    a.t2 = await compte(A, "ENSEIGNANT", "t2-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe1);
    a.e2 = await compte(A, "ELEVE", "e2-a", a.classe1);
    a.e3 = await compte(A, "ELEVE", "e3-a", a.classe2);
    await prisma.enseignement.createMany({
      data: [
        { classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 },
      ],
    });

    // T1 : un quiz publié en classe 1, un brouillon, un quiz de la classe 2 ; T2 : un quiz de M2 en classe 1.
    const q1 = await quiz(A, a.t1, a.m1, [a.classe1]);
    await quiz(A, a.t1, a.m1, [a.classe1], false);
    const q2 = await quiz(A, a.t1, a.m1, [a.classe2]);
    const qT2 = await quiz(A, a.t2, a.m2, [a.classe1]);
    await prisma.tentativeQuiz.createMany({
      data: [
        { etablissementId: A, quizId: q1, eleveId: a.e1, score: 3, total: 4 },
        { etablissementId: A, quizId: q2, eleveId: a.e3, score: 1, total: 4 },
        { etablissementId: A, quizId: qT2, eleveId: a.e2, score: 4, total: 4 },
      ],
    });

    // Un chapitre de T1 proposé à la classe 1 : une leçon publiée, lue par e1, et un brouillon.
    const chapitre = await prisma.chapitre.create({ data: { etablissementId: A, enseignantId: a.t1, matiereId: a.m1, titre: "C", ordre: 1, classes: { create: [{ classeId: a.classe1 }] } } });
    const lue = await prisma.lecon.create({ data: { etablissementId: A, chapitreId: chapitre.id, titre: "L", publiee: true, ordre: 1 } });
    await prisma.lecon.create({ data: { etablissementId: A, chapitreId: chapitre.id, titre: "Brouillon", publiee: false, ordre: 2 } });
    a.lecon = lue.id;

    const sb = await structure(B);
    b.classe = await sb.classe("7 B 1");
    b.m = await sb.matiere("M1");
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("l'enseignant voit ses classes de la matière, ses quiz publiés et les élèves de la classe", async () => {
    const suivi = await s.lireSuiviDeLaClasse(A, a.t1, a.m1, a.classe1);
    expect(suivi?.classes.map((c) => c.id).sort()).toEqual([a.classe1, a.classe2].sort());
    expect(suivi?.totaux.quiz).toBe(1);
    expect(suivi?.eleves.map((e) => e.id).sort()).toEqual([a.e1, a.e2].sort());
    expect(suivi?.eleves.find((e) => e.id === a.e1)?.suivi.quiz).toEqual({ faits: 1, total: 1, moyenne: 75 });
    // Le quiz de T2 fait par e2 ne compte pas chez T1.
    expect(suivi?.eleves.find((e) => e.id === a.e2)?.suivi.quiz.faits).toBe(0);
    // Classe 2 demandée : ses élèves et son quiz.
    const classe2 = await s.lireSuiviDeLaClasse(A, a.t1, a.m1, a.classe2);
    expect(classe2?.eleves.map((e) => e.id)).toEqual([a.e3]);
    expect(classe2?.eleves[0].suivi.quiz.moyenne).toBe(25);
  });

  it("une leçon ouverte par l'élève compte dans le suivi, une seule fois par élève", async () => {
    await cours.noterLecture(A, a.e1, a.lecon);
    await cours.noterLecture(A, a.e1, a.lecon);
    expect(await prisma.lectureLecon.findUniqueOrThrow({ where: { leconId_eleveId: { leconId: a.lecon, eleveId: a.e1 } } })).toMatchObject({ nombre: 2, etablissementId: A });
    const suivi = await s.lireSuiviDeLaClasse(A, a.t1, a.m1, a.classe1);
    expect(suivi?.totaux.lecons).toBe(1);
    expect(suivi?.eleves.find((e) => e.id === a.e1)?.suivi.lecons).toEqual({ lues: 1, total: 1 });
    expect(suivi?.eleves.find((e) => e.id === a.e2)?.suivi.lecons).toEqual({ lues: 0, total: 1 });
    // La classe 2 n'a pas ce chapitre.
    expect((await s.lireSuiviDeLaClasse(A, a.t1, a.m1, a.classe2))?.totaux.lecons).toBe(0);
  });

  it("hors de son périmètre, rien : autre matière, autre établissement, classe d'un autre", async () => {
    expect(await s.lireSuiviDeLaClasse(A, a.t1, a.m2)).toBeNull();
    expect(await s.lireSuiviDeLaClasse(A, b.t, b.m)).toBeNull();
    expect(await s.lireSuiviDeLaClasse(B, a.t1, a.m1)).toBeNull();
    // Une classe d'un autre établissement demandée : on retombe sur une de ses classes.
    expect((await s.lireSuiviDeLaClasse(A, a.t1, a.m1, b.classe))?.classe.id).not.toBe(b.classe);
  });

  it("hors formule « gestion + outils avancés » : rien", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await s.lireSuiviDeLaClasse(A, a.t1, a.m1)).toBeNull();
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
  });
});
