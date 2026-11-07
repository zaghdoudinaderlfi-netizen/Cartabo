// Devoirs du studio : un cours publié donné à une classe, copies des élèves.
// Vérifie sur une base de développement (deux établissements jetables) que :
//  - l'enseignant ne donne son cours qu'à SES classes de la matière ;
//  - un élève ne voit que les devoirs de SA classe, jamais la copie d'un autre,
//    et pas les bonnes réponses avant correction ;
//  - seul l'enseignant du cours corrige, et la note automatique est préremplie.
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("studio : devoirs, copies et correction", () => {
  let s: typeof import("../lib/studio/cours");
  let d: typeof import("../lib/studio/devoirs");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-devoirs-a-${suffixe}`;
  const B = `test-devoirs-b-${suffixe}`;
  const ids = { prof: "", collegue: "", e1: "", e2: "", autreClasse: "", eB: "", classe: "", classe2: "", matiere: "", cours: "" };
  const traduire = async () => (cle: string) => cle;

  const compte = async (etablissementId: string, nom: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT", classeId?: string) =>
    (await prisma.user.create({ data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;

  beforeAll(async () => {
    s = await import("../lib/studio/cours");
    d = await import("../lib/studio/devoirs");
    prisma = (await import("../lib/prisma")).prisma;
    for (const id of [A, B]) await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: A, libelle: "test", dateDebut: new Date(Date.now() - 60 * 864e5), dateFin: new Date(Date.now() + 200 * 864e5), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: A, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    ids.classe = (await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } })).id;
    ids.classe2 = (await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 2" } })).id;
    ids.matiere = (await prisma.matiere.create({ data: { etablissementId: A, code: "SNT", nom: "SNT", nomAr: "SNT" } })).id;
    ids.prof = await compte(A, "prof", "ENSEIGNANT");
    ids.collegue = await compte(A, "collegue", "ENSEIGNANT");
    ids.e1 = await compte(A, "e1", "ELEVE", ids.classe);
    ids.e2 = await compte(A, "e2", "ELEVE", ids.classe);
    ids.autreClasse = await compte(A, "e3", "ELEVE", ids.classe2);
    ids.eB = await compte(B, "eb", "ELEVE");
    await prisma.enseignement.create({ data: { classeId: ids.classe, matiereId: ids.matiere, enseignantId: ids.prof } });
    const cree = await s.creerCours(A, ids.prof, { matiereId: ids.matiere, niveauId: null, titre: "Réseaux", langue: "FR", modele: null }, traduire);
    if (!cree.ok) throw new Error("création");
    ids.cours = cree.valeur.id;
    const cours = await prisma.cours.findUniqueOrThrow({ where: { id: ids.cours }, select: { updatedAt: true } });
    const contenu = [{ id: "q", type: "qcm", version: 1, props: { question: "?", choix: [{ id: "a", texte: "HTTP", correct: true }, { id: "b", texte: "FTP", correct: false }], melanger: false, explication: "Parce que." } }];
    await s.enregistrerCours(A, ids.prof, { coursId: ids.cours, titre: "Réseaux", titreAr: null, langue: "FR", contenu, base: cours.updatedAt.toISOString() });
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  const donner = (classeIds: string[], enseignant = ids.prof) =>
    d.donnerCours(A, enseignant, { coursId: ids.cours, classeIds, mode: "devoir", correction: "apres_correction", ouvertLe: new Date(Date.now() - 60_000).toISOString(), dateLimite: null, dureeMinutes: null });

  it("un cours non publié, une classe où il n'enseigne pas, ou le cours d'un autre : refusé", async () => {
    expect(await donner([ids.classe])).toEqual({ ok: false, erreur: "nonPublie" });
    await s.publierCours(A, ids.prof, ids.cours);
    expect(await donner([ids.classe2])).toEqual({ ok: false, erreur: "classe" });
    expect(await donner([ids.classe], ids.collegue)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await donner([ids.classe])).toEqual({ ok: true, nombre: 1 });
  });

  it("l'élève de la classe voit le devoir sans les bonnes réponses ; les autres ne le voient pas", async () => {
    const devoir = (await d.devoirsDeLEnseignant(A, ids.prof))![0];
    const vu = await d.devoirPourEleve(A, ids.e1, devoir.id, true);
    expect(vu).not.toBeNull();
    expect(JSON.stringify(vu!.contenu)).not.toContain('"correct":true');
    expect(JSON.stringify(vu!.contenu)).not.toContain("Parce que.");
    expect(await d.devoirPourEleve(A, ids.autreClasse, devoir.id, true)).toBeNull();
    expect(await d.devoirPourEleve(B, ids.eB, devoir.id, true)).toBeNull();
    expect(await d.devoirsDeLEleve(A, ids.autreClasse)).toEqual([]);
  });

  it("réponses, rendu, note préremplie ; un élève ne touche jamais la copie d'un autre", async () => {
    const devoir = (await d.devoirsDeLEnseignant(A, ids.prof))![0];
    expect(await d.enregistrerReponses(A, ids.e1, devoir.id, { q: { choisis: ["a"] } })).toEqual({ ok: true });
    // e2 n'a pas ouvert le devoir : pas de copie, rien à modifier ; il ne voit pas les réponses de e1.
    expect(await d.enregistrerReponses(A, ids.e2, devoir.id, { q: { choisis: ["b"] } })).toEqual({ ok: false, erreur: "introuvable" });
    const vuParE2 = await d.devoirPourEleve(A, ids.e2, devoir.id, true);
    expect(vuParE2!.copie?.reponses).toEqual({});
    expect(await d.rendreCopie(A, ids.e1, devoir.id)).toEqual({ ok: true });
    expect(await d.rendreCopie(A, ids.e1, devoir.id)).toEqual({ ok: false, erreur: "dejaRendu" });
    expect(await d.enregistrerReponses(A, ids.e1, devoir.id, { q: { choisis: ["b"] } })).toEqual({ ok: false, erreur: "dejaRendu" });
    const copie = await prisma.copieEleve.findUniqueOrThrow({ where: { devoirId_eleveId: { devoirId: devoir.id, eleveId: ids.e1 } } });
    expect(copie).toMatchObject({ statut: "RENDUE", note: 1, noteMax: 1 });
    // Rendue mais pas encore corrigée : la note préremplie ne se montre ni à l'élève ni à ses parents.
    expect((await d.devoirsDeLEleve(A, ids.e1))[0].copie).toMatchObject({ statut: "RENDUE", note: null, commentaire: "" });
  });

  it("seul l'enseignant du cours corrige ; l'élève voit alors la correction", async () => {
    const devoir = (await d.devoirsDeLEnseignant(A, ids.prof))![0];
    const copie = await prisma.copieEleve.findUniqueOrThrow({ where: { devoirId_eleveId: { devoirId: devoir.id, eleveId: ids.e1 } }, select: { id: true } });
    expect(await d.copiePourCorrection(A, ids.collegue, devoir.id, ids.e1)).toBeNull();
    expect(await d.corrigerCopie(A, ids.collegue, { copieId: copie.id, note: 0, noteMax: 1, commentaire: "", rendre: true })).toEqual({ ok: false, erreur: "introuvable" });
    expect(await d.corrigerCopie(A, ids.prof, { copieId: copie.id, note: 1, noteMax: 1, commentaire: "Bien.", rendre: true })).toEqual({ ok: true });
    const vu = await d.devoirPourEleve(A, ids.e1, devoir.id, true);
    expect(vu!.correctionVisible).toBe(true);
    expect(vu!.copie).toMatchObject({ statut: "CORRIGEE", note: 1, commentaire: "Bien." });
    expect(JSON.stringify(vu!.contenu)).toContain('"correct":true');
  });

  it("parents : seulement les travaux de LEURS enfants, la note et le commentaire une fois corrigé", async () => {
    const parent = await compte(A, "parent-e1", "PARENT");
    const autreParent = await compte(A, "parent-e3", "PARENT");
    const parentB = await compte(B, "parent-b", "PARENT");
    await prisma.lienParentEleve.create({ data: { parentId: parent, eleveId: ids.e1 } });
    await prisma.lienParentEleve.create({ data: { parentId: autreParent, eleveId: ids.autreClasse } });

    const vus = await d.devoirsDesEnfants(A, parent);
    expect(vus.map((x) => x.eleve.id)).toEqual([ids.e1]);
    expect(vus[0].devoirs[0].copie).toMatchObject({ statut: "CORRIGEE", note: 1, noteMax: 1, commentaire: "Bien." });
    // L'enfant d'une autre classe n'a pas ce devoir ; un parent sans lien ou d'une autre école ne voit rien.
    expect((await d.devoirsDesEnfants(A, autreParent))[0].devoirs).toEqual([]);
    expect(await d.devoirsDesEnfants(B, parent)).toEqual([]);
    expect(await d.devoirsDesEnfants(A, parentB)).toEqual([]);
  });
});
