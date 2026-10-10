// Suivi de l'oral : qui écrit une grille, qui évalue, qui lit la note. Vérifié
// sur la base de développement avec deux établissements jetables.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("suivi de l'oral : périmètre de chaque rôle", () => {
  let o: typeof import("../lib/oral");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-oral-a-${suffixe}`;
  const B = `test-oral-b-${suffixe}`;
  const dans = (jours: number) => new Date(Date.now() + jours * 24 * 3600 * 1000);
  // A : T1 enseigne M1 aux classes 1 et 2, T2 enseigne M2 à la classe 1. e1 et e1bis en classe 1, e2 en classe 2.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e1bis: "", e2: "", suspendu: "", p1: "", p2: "", tous: "", classe2Seule: "" };
  const b = { classe: "", m: "", t: "", e: "", grille: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const CRITERES = [{ id: "fond", nom: "Contenu", poids: 3 }, { id: "voix", nom: "Voix", poids: 1 }];
  const saisie = (matiereId: string, titre: string, classeIds: string[] = [], id: string | null = null, criteres = CRITERES) => ({ id, matiereId, titre, consigne: "", criteres, classeIds });

  async function ecole(id: string, formule: "GESTION" | "GESTION_AVANCEE" = "GESTION_AVANCEE") {
    await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: id, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: id, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    return {
      classe: async (nom: string) => (await prisma.classe.create({ data: { etablissementId: id, anneeScolaireId: annee.id, niveauId: niveau.id, nom } })).id,
      matiere: async (code: string) => (await prisma.matiere.create({ data: { etablissementId: id, code, nom: code, nomAr: code } })).id,
      compte: async (r: "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null, statut: "ACTIF" | "SUSPENDU" = "ACTIF") => (await prisma.user.create({ data: { etablissementId: id, role: r, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${id}`, classeId, statut } })).id,
    };
  }
  async function creer(etablissementId: string, enseignantId: string, s: ReturnType<typeof saisie>) {
    const r = await o.enregistrerGrille(etablissementId, enseignantId, s);
    if (!r.ok) throw new Error(r.erreur);
    return r.grilleId;
  }
  const titresPour = async (etablissementId: string, eleveId: string) => (await o.orauxDeLEleve(etablissementId, eleveId)).map((x) => x.grille.titre).sort();

  beforeAll(async () => {
    o = await import("../lib/oral");
    prisma = (await import("../lib/prisma")).prisma;
    const ea = await ecole(A);
    a.classe1 = await ea.classe("7 B 1");
    a.classe2 = await ea.classe("7 B 2");
    a.m1 = await ea.matiere("M1");
    a.m2 = await ea.matiere("M2");
    a.t1 = await ea.compte("ENSEIGNANT", "t1");
    a.t2 = await ea.compte("ENSEIGNANT", "t2");
    a.e1 = await ea.compte("ELEVE", "e1", a.classe1);
    a.e1bis = await ea.compte("ELEVE", "e1bis", a.classe1);
    a.e2 = await ea.compte("ELEVE", "e2", a.classe2);
    a.suspendu = await ea.compte("ELEVE", "e3", a.classe1, "SUSPENDU");
    a.p1 = await ea.compte("PARENT", "p1");
    a.p2 = await ea.compte("PARENT", "p2");
    await prisma.enseignement.createMany({ data: [{ classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 }, { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 }, { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 }] });
    await prisma.lienParentEleve.createMany({ data: [{ parentId: a.p1, eleveId: a.e1 }, { parentId: a.p2, eleveId: a.e2 }] });
    const eb = await ecole(B);
    b.classe = await eb.classe("7 B 1");
    b.m = await eb.matiere("M1");
    b.t = await eb.compte("ENSEIGNANT", "t");
    b.e = await eb.compte("ELEVE", "e", b.classe);
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant écrit une grille pour ses classes de la matière ; jamais pour un autre ni une autre école", async () => {
    a.tous = await creer(A, a.t1, saisie(a.m1, "Pour tous"));
    a.classe2Seule = await creer(A, a.t1, saisie(a.m1, "Pour la classe 2", [a.classe2]));
    b.grille = await creer(B, b.t, saisie(b.m, "École B"));
    expect(await o.enregistrerGrille(A, a.t1, saisie(a.m2, "Matière d'un collègue"))).toEqual(introuvable);
    expect(await o.enregistrerGrille(A, a.t2, saisie(a.m2, "Classe où il n'enseigne pas", [a.classe2]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await o.enregistrerGrille(A, a.t1, saisie(a.m1, "Classe d'une autre école", [b.classe]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await o.enregistrerGrille(B, a.t1, saisie(a.m1, "Au nom d'une autre école"))).toEqual(introuvable);
    expect(await o.enregistrerGrille(A, a.t2, saisie(a.m2, "Détournée", [], a.tous))).toEqual(introuvable);
    expect(await prisma.grilleOral.count({ where: { etablissementId: { in: [A, B] } } })).toBe(3);
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [B, a.t1]] as const) {
      expect(await o.evaluationsDeLaGrille(etablissementId, intrus, a.tous)).toBeNull();
      expect(await o.evaluationDeLEleve(etablissementId, intrus, a.tous, a.e1)).toBeNull();
      expect(await o.enregistrerEvaluation(etablissementId, intrus, a.tous, a.e1, { fond: 4, voix: 4 }, "", true)).toEqual(introuvable);
      expect(await o.supprimerGrille(etablissementId, intrus, a.tous)).toEqual(introuvable);
    }
    expect(await o.grillesDeLEnseignant(A, a.t2, a.m1)).toBeNull();
    expect((await o.grillesDeLEnseignant(A, a.t1, a.m1))?.grilles.map((g) => [g.titre, g.criteres, g.classeIds.length]).sort()).toEqual([["Pour la classe 2", 2, 1], ["Pour tous", 2, 2]]);
  });

  it("il n'évalue que les élèves actifs des classes de la grille ; la note est calculée par le serveur", async () => {
    const vue = await o.evaluationsDeLaGrille(A, a.t1, a.tous);
    expect(vue?.grille.figee).toBe(false);
    expect(vue?.classes.map((cl) => [cl.id, cl.eleves.map((e) => e.eleve.id)])).toEqual([[a.classe1, [a.e1, a.e1bis]], [a.classe2, [a.e2]]]);
    // Élève d'une classe hors de la grille, d'une autre école, suspendu ; un compte qui n'est pas un élève.
    for (const [grilleId, eleveId] of [[a.classe2Seule, a.e1], [a.tous, b.e], [a.tous, a.suspendu], [a.tous, a.p1]] as const) {
      expect(await o.evaluationDeLEleve(A, a.t1, grilleId, eleveId)).toBeNull();
      expect(await o.enregistrerEvaluation(A, a.t1, grilleId, eleveId, { fond: 4, voix: 4 }, "", true)).toEqual(introuvable);
    }
    expect(await o.enregistrerEvaluation(A, a.t1, a.tous, a.e1, { fond: "4" }, "", true)).toEqual({ ok: false, erreur: "incomplete" });
    // Brouillon incomplet : enregistré, sans note. Une valeur hors grille ou hors niveaux est écartée.
    expect(await o.enregistrerEvaluation(A, a.t1, a.tous, a.e1, { fond: "2", voix: "9", intrus: "4", note: "20" }, "À finir", false)).toEqual({ ok: true, note: null });
    expect(await o.evaluationDeLEleve(A, a.t1, a.tous, a.e1)).toMatchObject({ niveaux: { fond: 2 }, note: null, publieeLe: null, existe: true, commentaire: "À finir", suivantId: a.e1bis });
    expect((await o.evaluationDeLEleve(A, a.t1, a.tous, a.e1bis))?.suivantId).toBeNull();
    expect(await o.enregistrerEvaluation(A, a.t1, a.tous, a.e1, { fond: "2", voix: "3" }, "Bon exposé.", true)).toEqual({ ok: true, note: 11.25 });
    expect(await o.enregistrerEvaluation(A, a.t1, a.tous, a.e1, { fond: "2" }, "", false)).toEqual({ ok: false, erreur: "dejaPubliee" });
    // Correction d'une note publiée : la date de publication ne bouge pas.
    const avant = (await o.evaluationDeLEleve(A, a.t1, a.tous, a.e1))!.publieeLe;
    expect(await o.enregistrerEvaluation(A, a.t1, a.tous, a.e1, { fond: "4", voix: "4" }, "Bon exposé.", true)).toEqual({ ok: true, note: 20 });
    expect((await o.evaluationDeLEleve(A, a.t1, a.tous, a.e1))!.publieeLe).toEqual(avant);
    expect(await o.enregistrerEvaluation(A, a.t1, a.tous, a.e1bis, { fond: "1" }, "", false)).toEqual({ ok: true, note: null });
    expect(await o.enregistrerEvaluation(A, a.t1, a.classe2Seule, a.e2, { fond: "0", voix: "4" }, "", true)).toEqual({ ok: true, note: 5 });
    expect((await o.evaluationsDeLaGrille(A, a.t1, a.tous))?.classes[0].eleves.map((e) => [e.eleve.id, e.evaluation?.note ?? null, !!e.evaluation?.publieeLe])).toEqual([[a.e1, 20, true], [a.e1bis, null, false]]);
    expect((await o.grillesDeLEnseignant(A, a.t1, a.m1))?.grilles.map((g) => [g.titre, g.publiees, g.brouillons]).sort()).toEqual([["Pour la classe 2", 1, 0], ["Pour tous", 1, 1]]);
  });

  it("les critères ne changent plus dès qu'un élève est évalué ; le titre et les classes, si", async () => {
    expect((await o.evaluationsDeLaGrille(A, a.t1, a.tous))?.grille.figee).toBe(true);
    expect(await o.enregistrerGrille(A, a.t1, saisie(a.m1, "Pour tous", [], a.tous, [{ id: "fond", nom: "Contenu", poids: 1 }, CRITERES[1]]))).toEqual({ ok: false, erreur: "criteresFiges" });
    expect(await o.enregistrerGrille(A, a.t1, saisie(a.m1, "Pour tous", [], a.tous, [CRITERES[0]]))).toEqual({ ok: false, erreur: "criteresFiges" });
    expect(await o.enregistrerGrille(A, a.t1, saisie(a.m1, "Exposé", [], a.tous))).toEqual({ ok: true, grilleId: a.tous });
    expect(await o.enregistrerGrille(A, a.t1, saisie(a.m1, "Pour tous", [], a.tous))).toEqual({ ok: true, grilleId: a.tous });
  });

  it("l'élève ne lit que ses oraux publiés, le parent ceux de ses enfants", async () => {
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
    expect(await titresPour(A, a.e1bis)).toEqual([]); // brouillon
    expect(await titresPour(A, a.e2)).toEqual(["Pour la classe 2"]);
    expect(await titresPour(B, a.e1)).toEqual([]);
    expect(await titresPour(A, a.p1)).toEqual([]);
    expect((await o.orauxDeLEleve(A, a.e1))[0]).toMatchObject({ note: 20, commentaire: "Bon exposé.", niveaux: { fond: 4, voix: 4 }, grille: { criteres: CRITERES, enseignant: { nom: "t1" } } });
    const lu = (parentId: string, etablissementId = A) => o.orauxDesEnfants(etablissementId, parentId).then((l) => l.map((x) => [x.eleve.id, x.oraux.map((y) => y.note)]));
    expect(await lu(a.p1)).toEqual([[a.e1, [20]]]);
    expect(await lu(a.p2)).toEqual([[a.e2, [5]]]);
    expect(await lu(a.p1, B)).toEqual([]);
    expect(await lu(a.e1)).toEqual([]);
  });

  it("hors formule avancée, rien n'est lu ni écrit ; rien n'est effacé", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await o.grillesDeLEnseignant(A, a.t1, a.m1)).toBeNull();
    expect(await o.evaluationsDeLaGrille(A, a.t1, a.tous)).toBeNull();
    expect(await o.evaluationDeLEleve(A, a.t1, a.tous, a.e1)).toBeNull();
    const formule = { ok: false, erreur: "formule" };
    expect(await o.enregistrerGrille(A, a.t1, saisie(a.m1, "Hors formule"))).toEqual(formule);
    expect(await o.enregistrerEvaluation(A, a.t1, a.tous, a.e1, { fond: 0, voix: 0 }, "", true)).toEqual(formule);
    expect(await o.retirerEvaluation(A, a.t1, a.tous, a.e1)).toEqual(formule);
    expect(await o.supprimerGrille(A, a.t1, a.tous)).toEqual(formule);
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await o.orauxDesEnfants(A, a.p1)).toEqual([]);
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
  });

  it("retirer une évaluation, supprimer une grille : seulement les siennes", async () => {
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t]] as const) expect(await o.retirerEvaluation(etablissementId, intrus, a.tous, a.e1)).toEqual(introuvable);
    expect(await o.retirerEvaluation(A, a.t1, a.tous, a.e2)).toEqual(introuvable); // jamais évalué sur cette grille
    expect(await o.retirerEvaluation(A, a.t1, a.tous, a.e1)).toEqual({ ok: true });
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await o.supprimerGrille(A, a.t1, a.classe2Seule)).toEqual({ ok: true });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect(await prisma.evaluationOrale.count({ where: { etablissementId: A } })).toBe(1); // le brouillon de e1bis
    expect(await prisma.grilleOral.count({ where: { etablissementId: B } })).toBe(1);
  });
});
