// Cahier de textes : isolement entre établissements ET périmètre de chaque
// rôle, vérifiés sur la base de développement avec deux établissements
// jetables (supprimés à la fin). Sans DATABASE_URL (ou en production), ces
// tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aujourdHui } from "../lib/absences-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("cahier de textes : isolement et périmètre des rôles", () => {
  let c: typeof import("../lib/cahier");
  let s: typeof import("../lib/structure");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-cahier-a-${suffixe}`;
  const B = `test-cahier-b-${suffixe}`;
  const JOUR_MS = 24 * 3600 * 1000;
  const jour = aujourdHui();
  const dans = (jours: number) => new Date(jour.getTime() + jours * JOUR_MS);

  // A : T1 enseigne M1 à la classe 1 ; T2 enseigne M2 à la classe 1 et M1 à
  // la classe 2. e1 est en classe 1 (parent P1), e3 en classe 2, e4 sans classe.
  const a = { classe1: "", classe2: "", m1: "", m2: "", m3: "", t1: "", t2: "", e1: "", e3: "", e4: "", p1: "", seanceT1: "", seanceT2: "" };
  const b = { classe: "", m: "", t: "", e: "", p: "", seance: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const OK = { ok: true };

  async function compte(etablissementId: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null) {
    const u = await prisma.user.create({
      data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId },
    });
    return u.id;
  }

  async function structure(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({
      data: { etablissementId, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    const matiere = (code: string) => prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } });
    return { classe, matiere };
  }

  const saisie = (classeId: string, matiereId: string, contenu: string, travail: { description: string; pourLe: Date; exercice?: { type: "lecon" | "quiz" | "fiche"; id: string } } | null = null, date = jour) => ({
    classeId,
    matiereId,
    date,
    contenu,
    travail,
  });

  beforeAll(async () => {
    c = await import("../lib/cahier");
    s = await import("../lib/structure");
    prisma = (await import("../lib/prisma")).prisma;

    const sa = await structure(A);
    a.classe1 = (await sa.classe("7 B 1")).id;
    a.classe2 = (await sa.classe("7 B 2")).id;
    a.m1 = (await sa.matiere("M1")).id;
    a.m2 = (await sa.matiere("M2")).id;
    a.m3 = (await sa.matiere("M3")).id;
    a.t1 = await compte(A, "ENSEIGNANT", "t1-a");
    a.t2 = await compte(A, "ENSEIGNANT", "t2-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe1);
    a.e3 = await compte(A, "ELEVE", "e3-a", a.classe2);
    a.e4 = await compte(A, "ELEVE", "e4-a");
    a.p1 = await compte(A, "PARENT", "p1-a");
    await prisma.enseignement.createMany({
      data: [
        { classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 },
        { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t2 },
      ],
    });
    await prisma.lienParentEleve.create({ data: { parentId: a.p1, eleveId: a.e1 } });

    const sb = await structure(B);
    b.classe = (await sb.classe("7 B 1")).id;
    b.m = (await sb.matiere("M1")).id;
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    b.p = await compte(B, "PARENT", "p-b");
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
    await prisma.lienParentEleve.create({ data: { parentId: b.p, eleveId: b.e } });

    // Classe 1 de A : une séance de T1 (avec un travail pour dans 3 jours) et une de T2. Une séance en B.
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m1, "Fractions", { description: "Exercice 5", pourLe: dans(3) }))).toEqual(OK);
    expect(await c.enregistrerSeance(A, a.t2, saisie(a.classe1, a.m2, "Lecture"))).toEqual(OK);
    expect(await c.enregistrerSeance(B, b.t, saisie(b.classe, b.m, "Séance de B", { description: "Travail de B", pourLe: dans(2) }))).toEqual(OK);
    a.seanceT1 = (await prisma.seance.findFirstOrThrow({ where: { classeId: a.classe1, matiereId: a.m1 } })).id;
    a.seanceT2 = (await prisma.seance.findFirstOrThrow({ where: { classeId: a.classe1, matiereId: a.m2 } })).id;
    b.seance = (await prisma.seance.findFirstOrThrow({ where: { etablissementId: B } })).id;
  }, 120_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant n'ouvre que le cahier des classes où il enseigne, pour ses matières", async () => {
    const cahier = await c.lireCahierDeLEnseignant(A, a.t1, a.classe1);
    expect(cahier?.matieres.map((m) => m.id)).toEqual([a.m1]);
    // La séance de T2 dans la même classe n'apparaît pas dans le cahier de T1.
    expect(cahier?.seances.map((x) => x.id)).toEqual([a.seanceT1]);
    expect(cahier?.travaux).toHaveLength(1);
    expect(await c.lireCahierDeLEnseignant(A, a.t1, a.classe2)).toBeNull();
    expect(await c.lireCahierDeLEnseignant(A, a.t1, b.classe)).toBeNull();
    expect(await c.lireCahierDeLEnseignant(B, a.t1, b.classe)).toBeNull();
  });

  it("un enseignant n'écrit que pour une classe et une matière qu'il enseigne", async () => {
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe2, a.m1, "X"))).toEqual(introuvable);
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m2, "X"))).toEqual(introuvable);
    expect(await c.enregistrerSeance(A, a.t1, saisie(b.classe, b.m, "X"))).toEqual(introuvable);
    expect(await prisma.seance.count({ where: { contenu: "X", etablissementId: { in: [A, B] } } })).toBe(0);
  });

  it("un enseignant ne modifie ni ne supprime la séance d'un autre cours ou d'une autre école", async () => {
    // T1 vise la séance de T2 (même classe, autre matière), puis celle de B.
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m1, "Détourné"), a.seanceT2)).toEqual(introuvable);
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m1, "Détourné"), b.seance)).toEqual(introuvable);
    expect(await c.supprimerSeance(A, a.t1, a.seanceT2)).toEqual(introuvable);
    expect(await c.supprimerSeance(A, a.t1, b.seance)).toEqual(introuvable);
    expect(await c.supprimerSeance(B, a.t1, b.seance)).toEqual(introuvable);
    expect(await prisma.seance.findUniqueOrThrow({ where: { id: a.seanceT2 } })).toMatchObject({ contenu: "Lecture" });
    expect(await prisma.seance.findUniqueOrThrow({ where: { id: b.seance } })).toMatchObject({ contenu: "Séance de B" });
  });

  it("modifier une séance remplace son travail à faire ; les dates sont contrôlées", async () => {
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m1, "Fractions (suite)", { description: "Exercice 6", pourLe: dans(5) }), a.seanceT1)).toEqual(OK);
    const seance = await prisma.seance.findUniqueOrThrow({ where: { id: a.seanceT1 }, include: { travaux: true } });
    expect(seance.contenu).toBe("Fractions (suite)");
    expect(seance.travaux.map((x) => x.description)).toEqual(["Exercice 6"]);

    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m1, ""))).toEqual({ ok: false, erreur: "contenuObligatoire" });
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m1, "Y", null, dans(-90)))).toEqual({ ok: false, erreur: "dateHorsAnnee" });
    expect(await c.enregistrerSeance(A, a.t1, saisie(a.classe1, a.m1, "Y", { description: "z", pourLe: dans(-1) }))).toEqual({
      ok: false,
      erreur: "echeanceAvantSeance",
    });
  });

  it("un élève lit le cahier de sa classe, toutes matières, et rien d'autre", async () => {
    const cahier = await c.lireCahierDeLEleve(A, a.e1);
    expect(cahier?.seances.map((x) => x.id).sort()).toEqual([a.seanceT1, a.seanceT2].sort());
    expect(cahier?.travaux.map((x) => x.description)).toEqual(["Exercice 6"]);
    // Élève de la classe 2 : aucune séance de la classe 1.
    expect((await c.lireCahierDeLEleve(A, a.e3))?.seances).toEqual([]);
    expect(await c.lireCahierDeLEleve(A, a.e4)).toBeNull();
    // L'élève de B demandé au nom de A.
    expect(await c.lireCahierDeLEleve(A, b.e)).toBeNull();
  });

  it("un parent ne lit que le cahier de la classe d'un élève qui lui est lié", async () => {
    expect((await c.lireCahierDeLEnfant(A, a.p1, a.e1))?.seances).toHaveLength(2);
    for (const autre of [a.e3, a.e4, b.e]) expect(await c.lireCahierDeLEnfant(A, a.p1, autre)).toBeNull();
    expect(await c.lireCahierDeLEnfant(A, b.p, b.e)).toBeNull();
  });

  it("la direction de A lit ses classes, pas celles de B", async () => {
    expect((await c.lireCahierDeLaClasse(A, a.classe1))?.seances).toHaveLength(2);
    expect(await c.lireCahierDeLaClasse(A, b.classe)).toBeNull();
  });

  it("un travail dont la date est passée sort de la liste « à faire »", async () => {
    await prisma.travailAFaire.updateMany({ where: { seanceId: a.seanceT1 }, data: { pourLe: dans(-1) } });
    expect((await c.lireCahierDeLEleve(A, a.e1))?.travaux).toEqual([]);
    // Il reste lisible dans sa séance.
    expect((await c.lireCahierDeLEleve(A, a.e1))?.seances.find((x) => x.id === a.seanceT1)?.travaux).toHaveLength(1);
  });

  it("une matière qui a des séances ne se supprime pas ; l'enseignant supprime sa séance", async () => {
    expect(await s.supprimerMatiere(A, a.m1)).toEqual({ ok: false, erreur: "matiereAvecSeances" });
    expect(await s.supprimerMatiere(A, a.m3)).toEqual(OK);
    expect(await c.supprimerSeance(A, a.t1, a.seanceT1)).toEqual(OK);
    expect(await prisma.travailAFaire.count({ where: { seanceId: a.seanceT1 } })).toBe(0);
    expect(await prisma.seance.count({ where: { etablissementId: A } })).toBe(1);
  });

  it("un exercice joint au travail : seulement le sien, publié, de la matière, proposé à la classe, en formule avancée", async () => {
    const quiz = (enseignantId: string, matiereId: string, classeId: string, publie = true) =>
      prisma.quiz.create({ data: { etablissementId: A, enseignantId, matiereId, titre: "Q", publie, classes: { create: [{ classeId }] } } }).then((q) => q.id);
    const sien = await quiz(a.t1, a.m1, a.classe1);
    const brouillon = await quiz(a.t1, a.m1, a.classe1, false);
    const autreClasse = await quiz(a.t2, a.m1, a.classe2);
    const collegue = await quiz(a.t2, a.m2, a.classe1);
    const avec = (id: string) => saisie(a.classe1, a.m1, "Quiz", { description: "Faire le quiz", pourLe: dans(2), exercice: { type: "quiz", id } });
    const refuse = { ok: false, erreur: "exerciceIntrouvable" };

    // Formule « gestion » : aucun exercice ne se joint.
    expect(await c.enregistrerSeance(A, a.t1, avec(sien))).toEqual(refuse);
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    for (const id of [brouillon, autreClasse, collegue, "inexistant"]) expect(await c.enregistrerSeance(A, a.t1, avec(id))).toEqual(refuse);
    expect(await c.enregistrerSeance(A, a.t1, avec(sien))).toEqual(OK);

    const travail = await prisma.travailAFaire.findFirstOrThrow({ where: { quizId: sien } });
    expect(travail).toMatchObject({ leconId: null, ficheId: null, description: "Faire le quiz" });
    // L'élève le voit dans son cahier, avec le quiz ; l'enseignant le retrouve dans sa liste d'exercices.
    const cahier = await c.lireCahierDeLEleve(A, a.e1);
    expect(cahier?.travaux.find((x) => x.id === travail.id)?.quiz).toMatchObject({ id: sien, publie: true });
    expect((await c.lireCahierDeLEnseignant(A, a.t1, a.classe1))?.exercices.map((x) => x.id)).toEqual([sien]);
    // Quiz supprimé : le travail reste, sans exercice.
    await prisma.quiz.delete({ where: { id: sien } });
    expect(await prisma.travailAFaire.findUniqueOrThrow({ where: { id: travail.id } })).toMatchObject({ quizId: null });
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
  });
});
