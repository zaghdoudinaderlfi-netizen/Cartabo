// Absences : isolement entre établissements ET périmètre de chaque rôle,
// vérifiés sur la base de développement avec deux établissements jetables
// (supprimés à la fin). Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aujourdHui } from "../lib/absences-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("absences : isolement et périmètre des rôles", () => {
  let ab: typeof import("../lib/absences");
  let s: typeof import("../lib/structure");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-absences-a-${suffixe}`;
  const B = `test-absences-b-${suffixe}`;
  const JOUR_MS = 24 * 3600 * 1000;
  const jour = aujourdHui();
  const hier = new Date(jour.getTime() - JOUR_MS);

  // A : deux classes. T1 enseigne M1 à la classe 1 ; T2 enseigne M2 à la
  // classe 1 et M1 à la classe 2. P1 est le parent de e1, P2 celui de e3.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", e3: "", p1: "", p2: "", vie: "" };
  const b = { classe: "", m: "", t: "", e: "", p: "", vie: "", absence: "" };
  const introuvable = { ok: false, erreur: "introuvable" };

  async function compte(etablissementId: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT" | "VIE_SCOLAIRE", nom: string, classeId: string | null = null) {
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
        dateDebut: new Date(jour.getTime() - 60 * JOUR_MS),
        dateFin: new Date(jour.getTime() + 200 * JOUR_MS),
        courante: true,
      },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    const matiere = (code: string) => prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } });
    return { classe, matiere };
  }

  const appelDe = (classeId: string, matiereId: string, heure: number, marques: { eleveId: string; type: "ABSENCE" | "RETARD" }[], date = jour) => ({
    classeId,
    matiereId,
    date,
    heure,
    marques,
  });

  beforeAll(async () => {
    ab = await import("../lib/absences");
    s = await import("../lib/structure");
    prisma = (await import("../lib/prisma")).prisma;

    const sa = await structure(A);
    a.classe1 = (await sa.classe("7 B 1")).id;
    a.classe2 = (await sa.classe("7 B 2")).id;
    a.m1 = (await sa.matiere("M1")).id;
    a.m2 = (await sa.matiere("M2")).id;
    a.t1 = await compte(A, "ENSEIGNANT", "t1-a");
    a.t2 = await compte(A, "ENSEIGNANT", "t2-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe1);
    a.e2 = await compte(A, "ELEVE", "e2-a", a.classe1);
    a.e3 = await compte(A, "ELEVE", "e3-a", a.classe2);
    a.p1 = await compte(A, "PARENT", "p1-a");
    a.p2 = await compte(A, "PARENT", "p2-a");
    a.vie = await compte(A, "VIE_SCOLAIRE", "vie-a");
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
    b.vie = await compte(B, "VIE_SCOLAIRE", "vie-b");
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
    await prisma.lienParentEleve.create({ data: { parentId: b.p, eleveId: b.e } });

    // Un appel dans chaque établissement : e1 absent et e2 en retard en A, l'élève de B absent.
    const enA = await ab.enregistrerAppel(A, a.t1, appelDe(a.classe1, a.m1, 8, [{ eleveId: a.e1, type: "ABSENCE" }, { eleveId: a.e2, type: "RETARD" }]));
    const enB = await ab.enregistrerAppel(B, b.t, appelDe(b.classe, b.m, 8, [{ eleveId: b.e, type: "ABSENCE" }]));
    if (!enA.ok || !enB.ok) throw new Error("Préparation des appels impossible.");
    expect(enA.valeur.nouvelles).toHaveLength(2);
    b.absence = (await prisma.absence.findFirstOrThrow({ where: { etablissementId: B } })).id;
  }, 120_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant ne voit et n'appelle que les classes où il enseigne", async () => {
    expect((await ab.listerEnseignementsDe(A, a.t1)).map((e) => e.classe.id)).toEqual([a.classe1]);
    expect(await ab.lireFeuilleAppel(A, a.t1, { classeId: a.classe1, date: jour, heure: 8 })).not.toBeNull();
    // Classe 2 : même établissement, mais T1 n'y enseigne pas.
    expect(await ab.lireFeuilleAppel(A, a.t1, { classeId: a.classe2, date: jour, heure: 9 })).toBeNull();
    expect(await ab.enregistrerAppel(A, a.t1, appelDe(a.classe2, a.m1, 9, [{ eleveId: a.e3, type: "ABSENCE" }]))).toEqual(introuvable);
    // Classe 1, mais une matière qu'il n'y enseigne pas.
    expect(await ab.enregistrerAppel(A, a.t1, appelDe(a.classe1, a.m2, 9, []))).toEqual(introuvable);
    expect(await prisma.absence.count({ where: { eleveId: a.e3 } })).toBe(0);
    expect((await ab.listerAppelsDe(A, a.t2))).toEqual([]);
  });

  it("un enseignant de A n'atteint ni la classe ni les élèves de B", async () => {
    expect(await ab.lireFeuilleAppel(A, a.t1, { classeId: b.classe, date: jour, heure: 8 })).toBeNull();
    expect(await ab.lireFeuilleAppel(B, a.t1, { classeId: b.classe, date: jour, heure: 8 })).toBeNull();
    expect(await ab.enregistrerAppel(A, a.t1, appelDe(b.classe, b.m, 9, []))).toEqual(introuvable);
    // Un élève d'une autre classe (ou d'une autre école) glissé dans la feuille : tout est refusé.
    for (const intrus of [a.e3, b.e]) {
      expect(await ab.enregistrerAppel(A, a.t1, appelDe(a.classe1, a.m1, 10, [{ eleveId: intrus, type: "ABSENCE" }]))).toEqual({
        ok: false,
        erreur: "eleveHorsClasse",
      });
    }
    expect(await prisma.appel.count({ where: { classeId: a.classe1, heure: 10 } })).toBe(0);
    expect(await prisma.absence.count({ where: { eleveId: b.e } })).toBe(1);
  });

  it("un créneau pris par un cours n'est pas écrasé par un autre, et les dates sont contrôlées", async () => {
    // T2 enseigne M2 à la classe 1 : le créneau de 8 h appartient déjà à M1.
    expect(await ab.enregistrerAppel(A, a.t2, appelDe(a.classe1, a.m2, 8, []))).toEqual({ ok: false, erreur: "creneauPris" });
    expect(await prisma.absence.count({ where: { appel: { classeId: a.classe1, heure: 8 } } })).toBe(2);

    const demain = new Date(jour.getTime() + JOUR_MS);
    const ilYA10Jours = new Date(jour.getTime() - 10 * JOUR_MS);
    expect(await ab.enregistrerAppel(A, a.t1, appelDe(a.classe1, a.m1, 8, [], demain))).toEqual({ ok: false, erreur: "dateFuture" });
    expect(await ab.enregistrerAppel(A, a.t1, appelDe(a.classe1, a.m1, 8, [], ilYA10Jours))).toEqual({ ok: false, erreur: "appelTropAncien" });
  });

  it("corriger un appel garde la justification des absences inchangées", async () => {
    const absenceE1 = await prisma.absence.findFirstOrThrow({ where: { eleveId: a.e1 } });
    expect(await ab.definirJustification(A, a.vie, absenceE1.id, { justifiee: true, motif: "certificat" })).toEqual({ ok: true, valeur: undefined });

    // T1 renvoie la feuille : e1 toujours absent, e2 finalement présent.
    const corrige = await ab.enregistrerAppel(A, a.t1, appelDe(a.classe1, a.m1, 8, [{ eleveId: a.e1, type: "ABSENCE" }]));
    expect(corrige).toMatchObject({ ok: true, valeur: { nouvelles: [] } });
    const apres = await prisma.absence.findMany({ where: { appel: { classeId: a.classe1, heure: 8 } } });
    expect(apres).toHaveLength(1);
    expect(apres[0]).toMatchObject({ id: absenceE1.id, statut: "JUSTIFIEE", motif: "certificat", justifieeParId: a.vie });
    expect(await prisma.appel.count({ where: { classeId: a.classe1 } })).toBe(1);
  });

  it("la vie scolaire de A ne voit ni ne justifie les absences de B", async () => {
    const suivi = await ab.listerAbsences(A);
    expect(suivi.length).toBeGreaterThan(0);
    expect(suivi.every((l) => [a.e1, a.e2, a.e3].includes(l.eleve.id))).toBe(true);
    // Même en filtrant explicitement sur la classe de B.
    expect(await ab.listerAbsences(A, { classeId: b.classe })).toEqual([]);
    expect((await ab.listerClassesDuSuivi(A)).map((c) => c.id).sort()).toEqual([a.classe1, a.classe2].sort());

    expect(await ab.definirJustification(A, a.vie, b.absence, { justifiee: true, motif: "x" })).toEqual(introuvable);
    expect(await prisma.absence.findUniqueOrThrow({ where: { id: b.absence } })).toMatchObject({ statut: "NON_JUSTIFIEE", motif: null });
    expect(await ab.compterAbsencesAJustifier(B)).toBe(1);
    expect(await ab.compterAbsencesAJustifier(A)).toBe(0);
  });

  it("un élève ne lit que ses propres absences", async () => {
    expect(await ab.listerAbsencesDeLEleve(A, a.e1)).toHaveLength(1);
    expect(await ab.listerAbsencesDeLEleve(A, a.e3)).toEqual([]);
    // L'élève de B demandé au nom de A : rien.
    expect(await ab.listerAbsencesDeLEleve(A, b.e)).toEqual([]);
  });

  it("un parent ne voit que les élèves qui lui sont liés", async () => {
    expect((await ab.listerEnfants(A, a.p1)).map((e) => e.id)).toEqual([a.e1]);
    expect(await ab.listerAbsencesDeLEnfant(A, a.p1, a.e1)).toHaveLength(1);
    // Autre élève de la même classe, enfant d'un autre parent, élève d'une autre école.
    for (const autre of [a.e2, a.e3, b.e]) expect(await ab.listerAbsencesDeLEnfant(A, a.p1, autre)).toBeNull();
    // Le parent de B demandé au nom de A.
    expect(await ab.listerEnfants(A, b.p)).toEqual([]);
    expect(await ab.listerAbsencesDeLEnfant(A, b.p, b.e)).toBeNull();
  });

  it("seuls les parents liés, du même établissement, sont prévenus", async () => {
    const liens = await ab.parentsAPrevenir(A, [a.e1, a.e2, b.e]);
    expect(liens.map((l) => l.parent.id)).toEqual([a.p1]);
    await prisma.user.update({ where: { id: a.p1 }, data: { statut: "SUSPENDU" } });
    expect(await ab.parentsAPrevenir(A, [a.e1])).toEqual([]);
  });

  it("une matière qui a des appels ne se supprime pas", async () => {
    expect(await s.supprimerMatiere(A, a.m1)).toEqual({ ok: false, erreur: "matiereAvecAppels" });
    expect(await s.supprimerMatiere(A, a.m2)).toEqual({ ok: true });
    expect(await prisma.appel.count({ where: { etablissementId: A } })).toBe(1);
  });

  it("un appel d'hier se corrige encore", async () => {
    const r = await ab.enregistrerAppel(A, a.t2, appelDe(a.classe2, a.m1, 14, [{ eleveId: a.e3, type: "RETARD" }], hier));
    expect(r).toMatchObject({ ok: true, valeur: { nouvelles: [{ eleveId: a.e3, type: "RETARD" }] } });
    expect(await ab.listerAbsencesDeLEleve(A, a.e3)).toHaveLength(1);
  });

  it("la vie scolaire signale une absence dans son établissement seulement ; l'enseignant reprend le créneau", async () => {
    // Élève de B signalé au nom de A : introuvable, rien n'est créé.
    expect(await ab.signalerAbsence(A, { eleveId: b.e, date: jour, heure: 16, type: "ABSENCE" })).toEqual(introuvable);
    expect(await prisma.appel.count({ where: { heure: 16, etablissementId: { in: [A, B] } } })).toBe(0);
    expect((await ab.listerElevesDuSuivi(A, b.classe))).toEqual([]);

    const demain = new Date(jour.getTime() + JOUR_MS);
    expect(await ab.signalerAbsence(A, { eleveId: a.e2, date: demain, heure: 16, type: "ABSENCE" })).toEqual({ ok: false, erreur: "dateFuture" });
    // Pas de délai de sept jours pour la vie scolaire.
    const ilYA20Jours = new Date(jour.getTime() - 20 * JOUR_MS);
    expect(await ab.signalerAbsence(A, { eleveId: a.e2, date: ilYA20Jours, heure: 16, type: "RETARD" })).toEqual({ ok: true, valeur: { nouvelle: true } });

    expect(await ab.signalerAbsence(A, { eleveId: a.e2, date: jour, heure: 16, type: "ABSENCE" })).toEqual({ ok: true, valeur: { nouvelle: true } });
    // Signalée deux fois : une seule ligne, dont le type est mis à jour.
    expect(await ab.signalerAbsence(A, { eleveId: a.e2, date: jour, heure: 16, type: "RETARD" })).toEqual({ ok: true, valeur: { nouvelle: false } });
    const creneau = await prisma.appel.findFirstOrThrow({ where: { classeId: a.classe1, date: jour, heure: 16 }, include: { absences: true } });
    expect(creneau).toMatchObject({ matiereId: null, enseignantId: null, absences: [{ eleveId: a.e2, type: "RETARD" }] });
    expect((await ab.listerAbsencesDeLEleve(A, a.e2)).find((l) => l.appel.heure === 16 && l.appel.date.getTime() === jour.getTime())?.appel.matiere).toBeNull();

    // T1 fait l'appel de ce créneau : il le reprend avec sa matière, l'absence signalée est conservée.
    const feuille = await ab.lireFeuilleAppel(A, a.t1, { classeId: a.classe1, date: jour, heure: 16 });
    expect(feuille?.appel?.absences).toMatchObject([{ eleveId: a.e2, type: "RETARD" }]);
    const repris = await ab.enregistrerAppel(A, a.t1, appelDe(a.classe1, a.m1, 16, [{ eleveId: a.e2, type: "RETARD" }, { eleveId: a.e1, type: "ABSENCE" }]));
    expect(repris).toMatchObject({ ok: true, valeur: { nouvelles: [{ eleveId: a.e1, type: "ABSENCE" }] } });
    expect(await prisma.appel.findUniqueOrThrow({ where: { id: creneau.id } })).toMatchObject({ matiereId: a.m1, enseignantId: a.t1 });
  });

  it("les remarques de l'appel : un élève lit les siennes, un parent celles de ses enfants, la vie scolaire celles de son établissement", async () => {
    const feuille = {
      ...appelDe(a.classe1, a.m1, 11, []),
      remarques: [
        { eleveId: a.e1, type: "PUNITION" as const, texte: "" },
        { eleveId: a.e2, type: "OBSERVATION" as const, texte: "Sans cahier" },
      ],
    };
    const premier = await ab.enregistrerAppel(A, a.t1, feuille);
    expect(premier).toMatchObject({ ok: true, valeur: { remarquesNouvelles: [{ eleveId: a.e1, type: "PUNITION" }] } });
    // La même feuille renvoyée ne prévient plus personne.
    expect(await ab.enregistrerAppel(A, a.t1, feuille)).toMatchObject({ ok: true, valeur: { remarquesNouvelles: [] } });
    const enB = await ab.enregistrerAppel(B, b.t, { ...appelDe(b.classe, b.m, 11, []), remarques: [{ eleveId: b.e, type: "EXCLUSION", texte: "" }] });
    expect(enB).toMatchObject({ ok: true });

    expect((await ab.listerRemarquesDeLEleve(A, a.e1)).map((r) => r.type)).toEqual(["PUNITION"]);
    expect(await ab.listerRemarquesDeLEleve(A, a.e3)).toEqual([]);
    expect(await ab.listerRemarquesDeLEleve(A, b.e)).toEqual([]);

    expect(await ab.listerRemarquesDeLEnfant(A, a.p1, a.e1)).toHaveLength(1);
    for (const autre of [a.e2, a.e3, b.e]) expect(await ab.listerRemarquesDeLEnfant(A, a.p1, autre)).toBeNull();
    expect(await ab.listerRemarquesDeLEnfant(A, b.p, b.e)).toBeNull();

    const suivi = await ab.listerRemarques(A);
    expect(suivi.map((r) => r.eleve.id).sort()).toEqual([a.e1, a.e2].sort());
    expect(await ab.listerRemarques(A, { classeId: b.classe })).toEqual([]);
    expect((await ab.listerRemarques(A, { type: "OBSERVATION" })).map((r) => r.texte)).toEqual(["Sans cahier"]);

    // Réglage de la direction : par défaut punition, exclusion, encouragement ; propre à chaque établissement.
    expect(await ab.remarquesNotifieesDe(A)).toEqual(["PUNITION", "EXCLUSION", "ENCOURAGEMENT"]);
    await ab.definirRemarquesNotifiees(A, ["OBSERVATION"]);
    const regle = await ab.enregistrerAppel(A, a.t1, { ...appelDe(a.classe1, a.m1, 12, []), remarques: [{ eleveId: a.e1, type: "PUNITION", texte: "" }, { eleveId: a.e1, type: "OBSERVATION", texte: "Oubli" }] });
    expect(regle).toMatchObject({ ok: true, valeur: { remarquesNouvelles: [{ eleveId: a.e1, type: "OBSERVATION" }] } });
    expect(await ab.remarquesNotifieesDe(B)).toEqual(["PUNITION", "EXCLUSION", "ENCOURAGEMENT"]);
  });
});
