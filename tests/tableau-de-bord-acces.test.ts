// Tableau de bord de l'enseignant et classe à distance : isolement entre
// établissements ET périmètre de chaque rôle, vérifiés sur la base de
// développement avec deux établissements jetables (supprimés à la fin). Sans
// DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aujourdHui } from "../lib/absences-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("tableau de bord enseignant et classe à distance", () => {
  let d: typeof import("../lib/tableau-de-bord");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-tableau-a-${suffixe}`;
  const B = `test-tableau-b-${suffixe}`;
  const JOUR_MS = 24 * 3600 * 1000;
  const jour = aujourdHui();
  const dans = (jours: number) => new Date(jour.getTime() + jours * JOUR_MS);

  // A : T1 enseigne M1 à la classe 1 ; T2 enseigne M2 à la classe 1 et M1 à la
  // classe 2. e1 et e2 sont en classe 1 (P1 parent de e1), e3 en classe 2.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", e3: "", p1: "", ens: { t1c1: "", t2c1: "", t2c2: "" }, evaluation: "" };
  const b = { classe: "", m: "", t: "", e: "", p: "", ens: "" };
  const LIEN = "https://meet.example.org/cartabo-test";

  async function compte(etablissementId: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null) {
    const u = await prisma.user.create({
      data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId },
    });
    return u.id;
  }

  async function structure(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({
      data: { etablissementId, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true },
    });
    const periode = await prisma.periode.create({ data: { anneeScolaireId: annee.id, nom: "T1", ordre: 1, dateDebut: dans(-60), dateFin: dans(200) } });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    const matiere = (code: string) => prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } });
    const enseignement = async (classeId: string, matiereId: string, enseignantId: string) =>
      (await prisma.enseignement.create({ data: { classeId, matiereId, enseignantId } })).id;
    return { classe, matiere, enseignement, periodeId: periode.id };
  }

  beforeAll(async () => {
    d = await import("../lib/tableau-de-bord");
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
    a.ens.t1c1 = await sa.enseignement(a.classe1, a.m1, a.t1);
    a.ens.t2c1 = await sa.enseignement(a.classe1, a.m2, a.t2);
    a.ens.t2c2 = await sa.enseignement(a.classe2, a.m1, a.t2);
    await prisma.lienParentEleve.create({ data: { parentId: a.p1, eleveId: a.e1 } });

    // T1 : appel fait aujourd'hui (cahier vide), appel d'hier avec sa séance,
    // une évaluation où un seul des deux élèves est noté, un travail à venir.
    await prisma.appel.create({ data: { etablissementId: A, classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1, date: jour, heure: 9 } });
    await prisma.appel.create({ data: { etablissementId: A, classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1, date: dans(-1), heure: 9 } });
    const seance = await prisma.seance.create({ data: { etablissementId: A, classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1, date: dans(-1), contenu: "Séance d'hier" } });
    await prisma.travailAFaire.create({ data: { etablissementId: A, seanceId: seance.id, pourLe: dans(3), description: "Exercice 4" } });
    a.evaluation = (
      await prisma.evaluation.create({
        data: { etablissementId: A, classeId: a.classe1, matiereId: a.m1, periodeId: sa.periodeId, enseignantId: a.t1, titre: "Contrôle", date: dans(-2) },
      })
    ).id;
    await prisma.note.create({ data: { etablissementId: A, evaluationId: a.evaluation, eleveId: a.e1, valeur: 12 } });

    const sb = await structure(B);
    b.classe = (await sb.classe("7 B 1")).id;
    b.m = (await sb.matiere("M1")).id;
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    b.p = await compte(B, "PARENT", "p-b");
    b.ens = await sb.enseignement(b.classe, b.m, b.t);
    await prisma.lienParentEleve.create({ data: { parentId: b.p, eleveId: b.e } });
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("l'enseignant voit ses cours du jour, son cahier à compléter, ses notes à saisir et son travail donné", async () => {
    const t1 = await d.tableauDeBordEnseignant(A, a.t1);
    expect(t1.cours.map((c) => ({ id: c.id, appelFait: c.appelFait, cahierFait: c.cahierFait }))).toEqual([{ id: a.ens.t1c1, appelFait: true, cahierFait: false }]);
    expect(t1.cahiersACompleter.map((x) => [x.classeId, x.matiereId, x.date.getTime()])).toEqual([[a.classe1, a.m1, jour.getTime()]]);
    expect(t1.notesASaisir).toMatchObject([{ id: a.evaluation, saisies: 1, attendues: 2 }]);
    expect(t1.travaux.map((x) => x.description)).toEqual(["Exercice 4"]);
    expect(t1.matieres).toHaveLength(1);
    expect(t1.matieres[0]).toMatchObject({ matiere: { id: a.m1 }, cahiersACompleter: [{ classeId: a.classe1 }], notesASaisir: [{ id: a.evaluation }], travaux: [{ description: "Exercice 4" }] });
  });

  it("un enseignant ne voit rien des cours d'un collègue, ni d'un autre établissement", async () => {
    const t2 = await d.tableauDeBordEnseignant(A, a.t2);
    expect(t2.cours.map((c) => c.id).sort()).toEqual([a.ens.t2c1, a.ens.t2c2].sort());
    // Rangé par matière : M1 (classe 2) et M2 (classe 1), jamais les cours de T1.
    expect(t2.matieres.map((g) => [g.matiere.id, g.cours.map((c) => c.id)])).toEqual([[a.m1, [a.ens.t2c2]], [a.m2, [a.ens.t2c1]]]);
    expect(t2.cahiersACompleter).toEqual([]);
    expect(t2.notesASaisir).toEqual([]);
    expect(t2.travaux).toEqual([]);
    // Appelé au nom d'un autre établissement, le même enseignant n'a plus rien.
    const ailleurs = await d.tableauDeBordEnseignant(B, a.t1);
    expect(ailleurs).toMatchObject({ cours: [], cahiersACompleter: [], notesASaisir: [], travaux: [] });
  });

  it("un enseignant ne règle le lien que de ses propres cours, dans son établissement", async () => {
    const introuvable = { ok: false, erreur: "introuvable" };
    expect(await d.reglerLienVisio(A, a.t1, a.ens.t2c1, LIEN)).toEqual(introuvable); // cours d'un collègue
    expect(await d.reglerLienVisio(A, a.t1, b.ens, LIEN)).toEqual(introuvable); // cours d'une autre école
    expect(await d.reglerLienVisio(B, a.t1, a.ens.t1c1, LIEN)).toEqual(introuvable); // son cours, mais au nom d'une autre école
    expect(await prisma.enseignement.count({ where: { lienVisio: { not: null }, id: { in: [a.ens.t1c1, a.ens.t2c1, b.ens] } } })).toBe(0);
    expect(await d.reglerLienVisio(A, a.t1, a.ens.t1c1, LIEN)).toEqual({ ok: true });
    expect((await d.tableauDeBordEnseignant(A, a.t1)).cours[0].lienVisio).toBe(LIEN);
  });

  it("l'élève ne lit que les salles de sa classe, le parent que celles des élèves qui lui sont liés", async () => {
    expect((await d.classeADistanceDeLEleve(A, a.e1)).map((s) => s.lienVisio)).toEqual([LIEN]);
    expect(await d.classeADistanceDeLEleve(A, a.e3)).toEqual([]); // autre classe
    expect(await d.classeADistanceDeLEleve(B, a.e1)).toEqual([]); // au nom d'une autre école
    expect(await d.classeADistanceDeLEleve(B, b.e)).toEqual([]); // autre école : aucun lien réglé
    expect(await d.classeADistanceDeLEleve(A, a.t1)).toEqual([]); // pas un élève

    const p1 = await d.classeADistanceDesEnfants(A, a.p1);
    expect(p1.map((g) => [g.eleve.id, g.salles.map((s) => s.lienVisio)])).toEqual([[a.e1, [LIEN]]]);
    expect((await d.classeADistanceDesEnfants(B, b.p)).flatMap((g) => g.salles)).toEqual([]);
    expect(await d.classeADistanceDesEnfants(B, a.p1)).toEqual([]); // au nom d'une autre école
  });

  it("les listes d'élèves des outils de classe : seulement les classes où il enseigne la matière, élèves actifs", async () => {
    const listes = await d.listesDeLaMatiere(A, a.t1, a.m1);
    expect(listes?.classes.map((c) => [c.id, c.eleves.map((e) => e.id).sort()])).toEqual([[a.classe1, [a.e1, a.e2].sort()]]);
    expect(await d.listesDeLaMatiere(A, a.t1, a.m2)).toBeNull(); // matière d'un collègue
    expect(await d.listesDeLaMatiere(B, a.t1, a.m1)).toBeNull(); // au nom d'une autre école
    expect(await d.listesDeLaMatiere(A, b.t, a.m1)).toBeNull(); // enseignant d'une autre école
    await prisma.user.update({ where: { id: a.e2 }, data: { statut: "SUSPENDU" } });
    expect((await d.listesDeLaMatiere(A, a.t1, a.m1))?.classes[0].eleves.map((e) => e.id)).toEqual([a.e1]);
    await prisma.user.update({ where: { id: a.e2 }, data: { statut: "ACTIF" } });
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await d.listesDeLaMatiere(A, a.t1, a.m1)).toBeNull();
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
  });

  it("sans la formule « gestion + outils avancés », aucun lien n'est lu ni enregistré", async () => {
    expect(await d.reglerLienVisio(A, a.t1, a.ens.t1c1, LIEN)).toEqual({ ok: true });
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await d.outilsAvancesOuverts(A)).toBe(false);
    expect(await d.classeADistanceDeLEleve(A, a.e1)).toEqual([]);
    expect((await d.classeADistanceDesEnfants(A, a.p1)).flatMap((g) => g.salles)).toEqual([]);
    const t1 = await d.tableauDeBordEnseignant(A, a.t1);
    expect(t1.outilsAvances).toBe(false);
    expect(t1.cours.map((c) => c.lienVisio)).toEqual([null]);
    expect(await d.reglerLienVisio(A, a.t1, a.ens.t1c1, "https://meet.example.org/autre")).toEqual({ ok: false, erreur: "formule" });
    // Le lien n'est pas effacé : il revient avec la formule.
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect((await d.classeADistanceDeLEleve(A, a.e1)).map((s) => s.lienVisio)).toEqual([LIEN]);
  });

  it("le lien d'un enseignant suspendu n'est plus proposé, et un lien retiré disparaît", async () => {
    expect(await d.reglerLienVisio(A, a.t1, a.ens.t1c1, LIEN)).toEqual({ ok: true });
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "SUSPENDU" } });
    expect(await d.classeADistanceDeLEleve(A, a.e1)).toEqual([]);
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "ACTIF" } });
    expect(await d.reglerLienVisio(A, a.t1, a.ens.t1c1, null)).toEqual({ ok: true });
    expect(await d.classeADistanceDeLEleve(A, a.e1)).toEqual([]);
  });
});
