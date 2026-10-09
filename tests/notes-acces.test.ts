// Notes : isolement entre établissements ET périmètre de chaque rôle, vérifiés
// sur la base de développement avec deux établissements jetables (supprimés à
// la fin). Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aujourdHui } from "../lib/absences-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("notes : isolement et périmètre des rôles", () => {
  let n: typeof import("../lib/notes");
  let s: typeof import("../lib/structure");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-notes-a-${suffixe}`;
  const B = `test-notes-b-${suffixe}`;
  const JOUR_MS = 24 * 3600 * 1000;
  const jour = aujourdHui();
  const dans = (jours: number) => new Date(jour.getTime() + jours * JOUR_MS);

  // A : T1 enseigne M1 à la classe 1 ; T2 enseigne M2 à la classe 1 et M1 à
  // la classe 2. e1 et e2 sont en classe 1 (P1 parent de e1), e3 en classe 2.
  // Deux trimestres : le premier contient aujourd'hui, le second commence dans 40 jours.
  const a = { classe1: "", classe2: "", m1: "", m2: "", m3: "", t1: "", t2: "", e1: "", e2: "", e3: "", p1: "", p2: "", periode1: "", evalT1: "", evalT2: "" };
  const b = { classe: "", m: "", t: "", e: "", p: "", evaluation: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const OK = { ok: true, valeur: undefined };
  const note = (eleveId: string, valeur: number) => ({ eleveId, valeur, absent: false });

  async function compte(etablissementId: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null) {
    const u = await prisma.user.create({
      data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId },
    });
    return u.id;
  }

  async function structure(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({
      data: {
        etablissementId,
        libelle: "test",
        dateDebut: dans(-60),
        dateFin: dans(200),
        courante: true,
        periodes: {
          create: [
            { nom: "T1", ordre: 1, dateDebut: dans(-60), dateFin: dans(30) },
            { nom: "T2", ordre: 2, dateDebut: dans(40), dateFin: dans(120) },
          ],
        },
      },
      include: { periodes: true },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    const matiere = (code: string) => prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } });
    return { classe, matiere, periode1: annee.periodes.find((p) => p.ordre === 1)!.id };
  }

  const evaluation = (classeId: string, matiereId: string, titre: string, date = jour, bareme = 20) => ({ classeId, matiereId, titre, date, bareme });

  beforeAll(async () => {
    n = await import("../lib/notes");
    s = await import("../lib/structure");
    prisma = (await import("../lib/prisma")).prisma;

    const sa = await structure(A);
    a.periode1 = sa.periode1;
    a.classe1 = (await sa.classe("7 B 1")).id;
    a.classe2 = (await sa.classe("7 B 2")).id;
    a.m1 = (await sa.matiere("M1")).id;
    a.m2 = (await sa.matiere("M2")).id;
    a.m3 = (await sa.matiere("M3")).id;
    a.t1 = await compte(A, "ENSEIGNANT", "t1-a");
    a.t2 = await compte(A, "ENSEIGNANT", "t2-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe1);
    a.e2 = await compte(A, "ELEVE", "e2-a", a.classe1);
    a.e3 = await compte(A, "ELEVE", "e3-a", a.classe2);
    a.p1 = await compte(A, "PARENT", "p1-a");
    a.p2 = await compte(A, "PARENT", "p2-a");
    await prisma.enseignement.createMany({
      data: [
        { classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 },
        { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t2 },
      ],
    });
    await prisma.lienParentEleve.createMany({
      data: [
        { parentId: a.p1, eleveId: a.e1 },
        { parentId: a.p2, eleveId: a.e3 },
      ],
    });

    const sb = await structure(B);
    b.classe = (await sb.classe("7 B 1")).id;
    b.m = (await sb.matiere("M1")).id;
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    b.p = await compte(B, "PARENT", "p-b");
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
    await prisma.lienParentEleve.create({ data: { parentId: b.p, eleveId: b.e } });

    const [r1, r2, r3] = [
      await n.creerEvaluation(A, a.t1, evaluation(a.classe1, a.m1, "Contrôle 1")),
      await n.creerEvaluation(A, a.t2, evaluation(a.classe1, a.m2, "Dictée")),
      await n.creerEvaluation(B, b.t, evaluation(b.classe, b.m, "Contrôle de B")),
    ];
    if (!r1.ok || !r2.ok || !r3.ok) throw new Error("Préparation des évaluations impossible.");
    a.evalT1 = r1.valeur.id;
    a.evalT2 = r2.valeur.id;
    b.evaluation = r3.valeur.id;
    expect(await n.enregistrerNotes(A, a.t1, a.evalT1, [note(a.e1, 14), note(a.e2, 9.5)])).toMatchObject({ ok: true, valeur: { nouveaux: [a.e1, a.e2] } });
    expect(await n.enregistrerNotes(B, b.t, b.evaluation, [note(b.e, 17)])).toMatchObject({ ok: true });
  }, 120_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant ne voit que les évaluations de ses classes et de ses matières", async () => {
    const liste = await n.listerEvaluationsDeLEnseignant(A, a.t1, a.classe1);
    expect(liste?.evaluations.map((e) => e.id)).toEqual([a.evalT1]);
    expect(liste?.evaluations[0].periode.id).toBe(a.periode1);
    expect(liste?.nbEleves).toBe(2);
    expect(await n.listerEvaluationsDeLEnseignant(A, a.t1, a.classe2)).toBeNull();
    expect(await n.listerEvaluationsDeLEnseignant(A, a.t1, b.classe)).toBeNull();
    // Feuille de notes d'un autre cours de la même classe, puis d'une autre école.
    expect(await n.lireFeuilleDeNotes(A, a.t1, a.evalT2)).toBeNull();
    expect(await n.lireFeuilleDeNotes(A, a.t1, b.evaluation)).toBeNull();
    expect(await n.lireFeuilleDeNotes(B, a.t1, b.evaluation)).toBeNull();
    expect((await n.lireFeuilleDeNotes(A, a.t1, a.evalT1))?.eleves.map((e) => e.id).sort()).toEqual([a.e1, a.e2].sort());
  });

  it("un enseignant ne crée une évaluation que pour un cours qu'il donne, dans un trimestre", async () => {
    expect(await n.creerEvaluation(A, a.t1, evaluation(a.classe2, a.m1, "X"))).toEqual(introuvable);
    expect(await n.creerEvaluation(A, a.t1, evaluation(a.classe1, a.m2, "X"))).toEqual(introuvable);
    expect(await n.creerEvaluation(A, a.t1, evaluation(b.classe, b.m, "X"))).toEqual(introuvable);
    // Entre les deux trimestres : vacances.
    expect(await n.creerEvaluation(A, a.t1, evaluation(a.classe1, a.m1, "X", dans(35)))).toEqual({ ok: false, erreur: "dateHorsPeriode" });
    expect(await prisma.evaluation.count({ where: { titre: "X", etablissementId: { in: [A, B] } } })).toBe(0);
  });

  it("un enseignant ne modifie, ne note ni ne supprime l'évaluation d'un autre cours ou d'une autre école", async () => {
    for (const cible of [a.evalT2, b.evaluation]) {
      expect(await n.modifierEvaluation(A, a.t1, cible, { titre: "Détourné", date: jour, bareme: 20 })).toEqual(introuvable);
      expect(await n.enregistrerNotes(A, a.t1, cible, [note(a.e1, 1)])).toEqual(introuvable);
      expect(await n.supprimerEvaluation(A, a.t1, cible)).toEqual(introuvable);
      expect(await n.baremeDeLEvaluation(A, a.t1, cible)).toBeNull();
    }
    expect(await prisma.evaluation.findUniqueOrThrow({ where: { id: b.evaluation } })).toMatchObject({ titre: "Contrôle de B" });
    expect(await prisma.note.findMany({ where: { evaluationId: b.evaluation } })).toMatchObject([{ eleveId: b.e, valeur: 17 }]);
    expect(await prisma.note.count({ where: { evaluationId: a.evalT2 } })).toBe(0);
  });

  it("un élève d'une autre classe ou d'une autre école glissé dans la feuille refuse tout", async () => {
    for (const intrus of [a.e3, b.e]) {
      expect(await n.enregistrerNotes(A, a.t1, a.evalT1, [note(a.e1, 2), note(intrus, 20)])).toEqual({ ok: false, erreur: "eleveHorsClasse" });
    }
    expect(await n.enregistrerNotes(A, a.t1, a.evalT1, [note(a.e1, 21)])).toEqual({ ok: false, erreur: "noteAuDessusDuBareme" });
    expect((await prisma.note.findUniqueOrThrow({ where: { evaluationId_eleveId: { evaluationId: a.evalT1, eleveId: a.e1 } } })).valeur).toBe(14);
  });

  it("corriger la feuille : absent, note retirée, élève hors feuille conservé", async () => {
    // e1 devient absent ; e2 n'est pas dans la feuille (ni noté ni vidé) : sa note reste.
    const r = await n.enregistrerNotes(A, a.t1, a.evalT1, [{ eleveId: a.e1, valeur: null, absent: true }]);
    expect(r).toMatchObject({ ok: true, valeur: { nouveaux: [] } });
    const notes = await prisma.note.findMany({ where: { evaluationId: a.evalT1 }, orderBy: { eleveId: "asc" } });
    expect(notes.find((x) => x.eleveId === a.e1)).toMatchObject({ valeur: null, absent: true });
    expect(notes.find((x) => x.eleveId === a.e2)).toMatchObject({ valeur: 9.5, absent: false });
    // e2 vidé explicitement : sa note part. e1 noté pour la première fois : à prévenir.
    expect(await n.enregistrerNotes(A, a.t1, a.evalT1, [note(a.e1, 15)], [a.e2])).toMatchObject({ ok: true, valeur: { nouveaux: [a.e1] } });
    expect(await prisma.note.count({ where: { evaluationId: a.evalT1 } })).toBe(1);
  });

  it("le barème ne descend pas sous une note saisie ; changer la date change le trimestre", async () => {
    expect(await n.modifierEvaluation(A, a.t1, a.evalT1, { titre: "Contrôle 1", date: jour, bareme: 10 })).toEqual({ ok: false, erreur: "noteAuDessusDuBareme" });
    expect(await n.modifierEvaluation(A, a.t1, a.evalT1, { titre: "Contrôle 1 bis", date: dans(50), bareme: 20 })).toEqual(OK);
    const e = await prisma.evaluation.findUniqueOrThrow({ where: { id: a.evalT1 }, include: { periode: true } });
    expect(e).toMatchObject({ titre: "Contrôle 1 bis", periode: { ordre: 2 } });
    expect(await n.modifierEvaluation(A, a.t1, a.evalT1, { titre: "Contrôle 1", date: jour, bareme: 20 })).toEqual(OK);
  });

  it("un élève ne lit que ses propres notes", async () => {
    const notes = await n.listerNotesDeLEleve(A, a.e1);
    expect(notes.map((x) => [x.valeur, x.evaluation.titre])).toEqual([[15, "Contrôle 1"]]);
    expect(await n.listerNotesDeLEleve(A, a.e2)).toEqual([]);
    // L'élève de B demandé au nom de A.
    expect(await n.listerNotesDeLEleve(A, b.e)).toEqual([]);
  });

  it("un parent ne lit que les notes des élèves qui lui sont liés", async () => {
    expect(await n.listerNotesDeLEnfant(A, a.p1, a.e1)).toHaveLength(1);
    for (const autre of [a.e2, a.e3, b.e]) expect(await n.listerNotesDeLEnfant(A, a.p1, autre)).toBeNull();
    expect(await n.listerNotesDeLEnfant(A, b.p, b.e)).toBeNull();
  });

  it("seuls l'élève et ses parents liés, actifs et du même établissement, sont prévenus", async () => {
    const d = await n.destinatairesDesNotes(A, [a.e1, a.e2, b.e]);
    expect(d.map((x) => x.id).sort()).toEqual([a.e1, a.e2, a.p1].sort());
    expect(d.find((x) => x.id === a.p1)?.enfant?.id).toBe(a.e1);
  });

  it("un trimestre clôturé fige ses évaluations et ses notes", async () => {
    await prisma.periode.update({ where: { id: a.periode1 }, data: { cloturee: true } });
    const fige = { ok: false, erreur: "periodeCloturee" };
    expect(await n.creerEvaluation(A, a.t1, evaluation(a.classe1, a.m1, "Après clôture"))).toEqual(fige);
    expect(await n.modifierEvaluation(A, a.t1, a.evalT1, { titre: "Y", date: jour, bareme: 20 })).toEqual(fige);
    expect(await n.enregistrerNotes(A, a.t1, a.evalT1, [note(a.e1, 0)])).toEqual(fige);
    expect(await n.supprimerEvaluation(A, a.t1, a.evalT1)).toEqual(fige);
    expect((await n.listerNotesDeLEleve(A, a.e1))[0].valeur).toBe(15);
    await prisma.periode.update({ where: { id: a.periode1 }, data: { cloturee: false } });
  });

  it("une matière qui a des évaluations ne se supprime pas ; l'enseignant supprime la sienne", async () => {
    expect(await s.supprimerMatiere(A, a.m1)).toEqual({ ok: false, erreur: "matiereAvecEvaluations" });
    expect(await s.supprimerMatiere(A, a.m3)).toEqual({ ok: true });
    expect(await n.supprimerEvaluation(A, a.t1, a.evalT1)).toEqual(OK);
    expect(await prisma.note.count({ where: { etablissementId: A } })).toBe(0);
  });

  it("la direction lit les notes de ses classes, pas celles d'une autre école", async () => {
    const r = await n.creerEvaluation(A, a.t2, evaluation(a.classe2, a.m1, "Pour la direction"));
    if (!r.ok) throw new Error(r.erreur);
    expect(await n.enregistrerNotes(A, a.t2, r.valeur.id, [note(a.e3, 12)])).toMatchObject({ ok: true });
    const vue = await n.listerNotesDeLaClasse(A, a.classe2);
    expect(vue?.evaluations.map((e) => [e.titre, e.notes.map((x) => [x.eleve.id, x.valeur])])).toEqual([["Pour la direction", [[a.e3, 12]]]]);
    expect(await n.listerNotesDeLaClasse(A, b.classe)).toBeNull();
    expect((await n.listerNotesDeLaClasse(B, b.classe))?.evaluations).toHaveLength(1);
  });
});
