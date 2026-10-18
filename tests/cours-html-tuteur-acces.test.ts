// Tuteur IA des pages outillées, sur une base de développement (un
// établissement jetable). Vérifie que le tuteur n'est proposé que sur une page
// d'un devoir de la classe de l'élève, que sa limite de questions par jour
// tient, et qu'il ne répond rien sans fournisseur d'IA configuré.
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";
const sansCleIA = !process.env.ANTHROPIC_API_KEY && !process.env.GEMINI_API_KEY;

describe.skipIf(!baseDisponible || !sansCleIA)("tuteur IA : accès et limite du jour", () => {
  let t: typeof import("../lib/cours-html/tuteur-serveur");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-tuteur-a-${suffixe}`;
  const ids = { e1: "", e2: "", devoir: "" };

  beforeAll(async () => {
    t = await import("../lib/cours-html/tuteur-serveur");
    prisma = (await import("../lib/prisma")).prisma;
    await prisma.etablissement.create({ data: { id: A, nom: A, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: A, libelle: "test", dateDebut: new Date(Date.now() - 60 * 864e5), dateFin: new Date(Date.now() + 200 * 864e5), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: A, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const [c1, c2] = [await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } }), await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 2" } })];
    const eleve = async (nom: string, classeId: string) => (await prisma.user.create({ data: { etablissementId: A, role: "ELEVE", nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;
    ids.e1 = await eleve("e1", c1.id);
    ids.e2 = await eleve("e2", c2.id);
    const prof = (await prisma.user.create({ data: { etablissementId: A, role: "ENSEIGNANT", nom: "prof", prenom: "Test", motDePasse: "inutilisable", identifiant: `prof-${suffixe}` } })).id;
    const matiere = (await prisma.matiere.create({ data: { etablissementId: A, code: "NSI", nom: "NSI", nomAr: "NSI" } })).id;
    const contenu = [{ id: "b1", type: "bibliotheque", version: 1, props: { page: "p", languePage: "auto", hauteur: 720 } }, { id: "t1", type: "texte", version: 1, props: { doc: { type: "doc" } } }];
    const cours = await prisma.cours.create({ data: { etablissementId: A, enseignantId: prof, matiereId: matiere, titre: "x", statut: "PUBLIE", contenu } });
    const version = await prisma.versionCours.create({ data: { coursId: cours.id, numero: 1, titre: "x", contenu } });
    ids.devoir = (await prisma.devoirCours.create({ data: { etablissementId: A, coursId: cours.id, versionId: version.id, classeId: c1.id, ouvertLe: new Date(Date.now() - 3600_000) } })).id;
  }, 60_000);

  afterAll(async () => {
    await prisma.limiteAcces.deleteMany({ where: { cle: { startsWith: `tuteur-ia:${ids.e1}` } } });
    await prisma.user.deleteMany({ where: { etablissementId: A } });
    await prisma.classe.deleteMany({ where: { etablissementId: A } });
    await prisma.etablissement.deleteMany({ where: { id: A } });
    await prisma.$disconnect();
  }, 60_000);

  it("seulement sur une page outillée d'un devoir de la classe de l'élève", async () => {
    expect(await t.pageDuDevoirDeLEleve(A, ids.e1, ids.devoir, "b1")).toBe(true);
    expect(await t.pageDuDevoirDeLEleve(A, ids.e1, ids.devoir, "t1")).toBe(false);
    expect(await t.pageDuDevoirDeLEleve(A, ids.e2, ids.devoir, "b1")).toBe(false);
    expect(await t.pageDuDevoirDeLEleve("autre", ids.e1, ids.devoir, "b1")).toBe(false);
  });

  it("assistant du lecteur : tout bloc (ou tout le cours) d'un devoir de la classe de l'élève", async () => {
    expect(await t.blocDuDevoirDeLEleve(A, ids.e1, ids.devoir, "t1")).toBe(true);
    expect(await t.blocDuDevoirDeLEleve(A, ids.e1, ids.devoir, null)).toBe(true);
    expect(await t.blocDuDevoirDeLEleve(A, ids.e1, ids.devoir, "inconnu")).toBe(false);
    expect(await t.blocDuDevoirDeLEleve(A, ids.e2, ids.devoir, null)).toBe(false);
    expect(await t.blocDuDevoirDeLEleve("autre", ids.e1, ids.devoir, null)).toBe(false);
  });

  it("question vide ou trop longue : refusée sans compter ; sans fournisseur : indisponible ; puis la limite du jour", async () => {
    const base = { eleveId: ids.e1, demo: false, enonce: "", code: "", langue: "fr" as const };
    expect(await t.indiceDuTuteur({ ...base, question: "  " })).toEqual({ status: 400, corps: { erreur: "vide" } });
    expect((await t.indiceDuTuteur({ ...base, question: "x".repeat(501) })).corps.erreur).toBe("longue");
    expect(await t.questionsRestantes(ids.e1, false)).toBe(t.LIMITE_QUOTIDIENNE);
    for (let i = 0; i < t.LIMITE_QUOTIDIENNE; i++) expect((await t.indiceDuTuteur({ ...base, question: "Pourquoi ?" })).status).toBe(503);
    expect(await t.indiceDuTuteur({ ...base, question: "Encore ?" })).toEqual({ status: 429, corps: { erreur: "limite", restantes: 0 } });
    expect(await t.questionsRestantes(ids.e1, false)).toBe(0);
  });
});
