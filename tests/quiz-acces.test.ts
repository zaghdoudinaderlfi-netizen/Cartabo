// Quiz par matière : qui écrit, qui passe, qui lit les résultats. Vérifié sur la
// base de développement avec deux établissements jetables (supprimés à la fin).
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TENTATIVES_MAX } from "../lib/quiz-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("quiz : périmètre de chaque rôle", () => {
  let q: typeof import("../lib/quiz");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-quiz-a-${suffixe}`;
  const B = `test-quiz-b-${suffixe}`;
  const jour = new Date();
  const dans = (jours: number) => new Date(jour.getTime() + jours * 24 * 3600 * 1000);

  // A : T1 enseigne M1 aux classes 1 et 2, T2 enseigne M2 à la classe 1. e1 en classe 1 (parent P1), e2 en classe 2, e3 sans classe.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", e3: "", p1: "", tous: "", classe2Seule: "", brouillon: "", questions: [] as string[] };
  const b = { classe: "", m: "", t: "", e: "", p: "", quiz: "" };
  const introuvable = { ok: false, erreur: "introuvable" };

  async function compte(etablissementId: string, r: "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null) {
    return (await prisma.user.create({ data: { etablissementId, role: r, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;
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
  const quiz = (matiereId: string, titre: string, classeIds: string[] = [], id: string | null = null) => ({ id, matiereId, titre, consigne: "", classeIds });
  const question = (quizId: string, enonce: string, bonneReponse = 0, id: string | null = null) => ({ id, quizId, enonce, choix: ["A", "B", "C"], bonneReponse, explication: `Explication de ${enonce}` });
  async function creer(etablissementId: string, enseignantId: string, saisie: ReturnType<typeof quiz>) {
    const resultat = await q.enregistrerQuiz(etablissementId, enseignantId, saisie);
    if (!resultat.ok) throw new Error(resultat.erreur);
    return resultat.quizId;
  }
  const titresPour = async (etablissementId: string, eleveId: string) => (await q.quizDeLEleve(etablissementId, eleveId)).map((x) => x.titre);
  const titresDuProf = async (etablissementId: string, enseignantId: string, matiereId: string) => (await q.quizDeLEnseignant(etablissementId, enseignantId, matiereId))?.quiz.map((x) => x.titre);

  beforeAll(async () => {
    q = await import("../lib/quiz");
    prisma = (await import("../lib/prisma")).prisma;

    const sa = await structure(A);
    a.classe1 = await sa.classe("7 B 1");
    a.classe2 = await sa.classe("7 B 2");
    a.m1 = await sa.matiere("M1");
    a.m2 = await sa.matiere("M2");
    a.t1 = await compte(A, "ENSEIGNANT", "t1-a");
    a.t2 = await compte(A, "ENSEIGNANT", "t2-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe1);
    a.e2 = await compte(A, "ELEVE", "e2-a", a.classe2);
    a.e3 = await compte(A, "ELEVE", "e3-a");
    a.p1 = await compte(A, "PARENT", "p1-a");
    await prisma.enseignement.createMany({
      data: [
        { classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 },
      ],
    });
    await prisma.lienParentEleve.create({ data: { parentId: a.p1, eleveId: a.e1 } });

    const sb = await structure(B);
    b.classe = await sb.classe("7 B 1");
    b.m = await sb.matiere("M1");
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    b.p = await compte(B, "PARENT", "p-b");
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
    await prisma.lienParentEleve.create({ data: { parentId: b.p, eleveId: b.e } });
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant crée un quiz pour ses classes de la matière, jamais pour celles d'un autre ni d'une autre école", async () => {
    a.tous = await creer(A, a.t1, quiz(a.m1, "Pour tous"));
    a.classe2Seule = await creer(A, a.t1, quiz(a.m1, "Pour la classe 2", [a.classe2]));
    a.brouillon = await creer(A, a.t1, quiz(a.m1, "Brouillon"));
    b.quiz = await creer(B, b.t, quiz(b.m, "École B"));

    expect(await q.enregistrerQuiz(A, a.t1, quiz(a.m2, "Matière d'un collègue"))).toEqual(introuvable);
    expect(await q.enregistrerQuiz(A, a.t2, quiz(a.m2, "Classe où il n'enseigne pas", [a.classe2]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await q.enregistrerQuiz(A, a.t1, quiz(a.m1, "Classe d'une autre école", [b.classe]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await q.enregistrerQuiz(A, a.t1, quiz(b.m, "Matière d'une autre école"))).toEqual(introuvable);
    expect(await q.enregistrerQuiz(B, a.t1, quiz(a.m1, "Au nom d'une autre école"))).toEqual(introuvable);
    expect(await q.enregistrerQuiz(A, a.t2, quiz(a.m2, "Détourné", [], a.tous))).toEqual(introuvable);
    expect(await prisma.quiz.count({ where: { etablissementId: { in: [A, B] } } })).toBe(4);

    const liste = await q.quizDeLEnseignant(A, a.t1, a.m1);
    expect(liste?.quiz.find((x) => x.id === a.tous)?.classeIds.sort()).toEqual([a.classe1, a.classe2].sort());
    expect(liste?.quiz.find((x) => x.id === a.classe2Seule)?.classeIds).toEqual([a.classe2]);
  });

  it("il y écrit ses questions ; un quiz sans question ne se publie pas", async () => {
    expect(await q.publierQuiz(A, a.t1, a.tous, true)).toEqual({ ok: false, erreur: "sansQuestion" });
    for (const [quizId, enonce, bonne] of [[a.tous, "Q1", 0], [a.tous, "Q2", 1], [a.tous, "Q3", 2], [a.classe2Seule, "Classe 2", 0], [a.brouillon, "En brouillon", 0]] as const) {
      expect(await q.enregistrerQuestion(A, a.t1, question(quizId, enonce, bonne))).toEqual({ ok: true });
    }
    expect(await q.enregistrerQuestion(B, b.t, question(b.quiz, "De B"))).toEqual({ ok: true });
    a.questions = (await q.quizAModifier(A, a.t1, a.tous))!.questions.map((x) => x.id);
    expect(a.questions).toHaveLength(3);

    expect(await q.publierQuiz(A, a.t1, a.tous, true)).toEqual({ ok: true });
    expect(await q.publierQuiz(A, a.t1, a.classe2Seule, true)).toEqual({ ok: true });
    expect(await q.publierQuiz(B, b.t, b.quiz, true)).toEqual({ ok: true });
  });

  it("un enseignant ne voit, ne modifie, ne publie et ne supprime que ses propres quiz ; il ne lit que leurs résultats", async () => {
    expect(await q.quizDeLEnseignant(A, a.t2, a.m1)).toBeNull(); // il n'enseigne pas M1
    expect(await titresDuProf(A, a.t2, a.m2)).toEqual([]);
    expect(await q.quizDeLEnseignant(B, a.t1, a.m1)).toBeNull();
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [B, a.t1]] as const) {
      expect(await q.quizAModifier(etablissementId, intrus, a.tous)).toBeNull();
      expect(await q.resultatsDuQuiz(etablissementId, intrus, a.tous)).toBeNull();
      expect(await q.publierQuiz(etablissementId, intrus, a.tous, false)).toEqual(introuvable);
      expect(await q.enregistrerQuestion(etablissementId, intrus, question(a.tous, "Ajoutée par un autre"))).toEqual(introuvable);
      expect(await q.enregistrerQuestion(etablissementId, intrus, question(a.tous, "Détournée", 0, a.questions[0]))).toEqual(introuvable);
      expect(await q.deplacerQuestion(etablissementId, intrus, a.questions[0], "descendre")).toEqual(introuvable);
      expect(await q.supprimerQuestion(etablissementId, intrus, a.questions[0])).toEqual(introuvable);
      expect(await q.supprimerQuiz(etablissementId, intrus, a.tous)).toEqual(introuvable);
    }
    // Une question ne se modifie pas en la présentant sous un autre de ses quiz.
    expect(await q.enregistrerQuestion(A, a.t1, question(a.brouillon, "Mauvais quiz", 0, a.questions[0]))).toEqual(introuvable);
    expect((await q.quizAModifier(A, a.t1, a.tous))?.questions.map((x) => x.enonce)).toEqual(["Q1", "Q2", "Q3"]);
    expect((await q.matieresAvecQuiz(A, a.t1)).map((m) => [m.matiere.id, m.quiz, m.publies])).toEqual([[a.m1, 3, 2]]);
    expect((await q.matieresAvecQuiz(A, a.t2)).map((m) => [m.matiere.id, m.quiz, m.publies])).toEqual([[a.m2, 0, 0]]);
  });

  it("l'ordre des questions se règle d'un cran à la fois", async () => {
    expect(await q.deplacerQuestion(A, a.t1, a.questions[2], "monter")).toEqual({ ok: true });
    expect((await q.quizAModifier(A, a.t1, a.tous))?.questions.map((x) => x.enonce)).toEqual(["Q1", "Q3", "Q2"]);
    expect(await q.deplacerQuestion(A, a.t1, a.questions[2], "descendre")).toEqual({ ok: true });
    expect(await q.deplacerQuestion(A, a.t1, a.questions[2], "descendre")).toEqual({ ok: true }); // déjà au bout
    expect((await q.quizAModifier(A, a.t1, a.tous))?.questions.map((x) => x.enonce)).toEqual(["Q1", "Q2", "Q3"]);
  });

  it("l'élève ne voit que les quiz publiés de sa classe, sans leurs réponses", async () => {
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
    expect((await titresPour(A, a.e2)).sort()).toEqual(["Pour la classe 2", "Pour tous"]);
    expect(await titresPour(A, a.e3)).toEqual([]); // sans classe
    expect(await titresPour(B, b.e)).toEqual(["École B"]);
    expect(await titresPour(B, a.e1)).toEqual([]); // au nom d'une autre école
    expect(await titresPour(A, a.t1)).toEqual([]); // pas un élève

    const aPasser = await q.quizPourLEleve(A, a.e1, a.tous);
    expect(aPasser).toMatchObject({ titre: "Pour tous", passages: 0, meilleur: null, restants: TENTATIVES_MAX });
    expect(aPasser?.questions).toEqual(a.questions.map((id, i) => ({ id, enonce: `Q${i + 1}`, choix: ["A", "B", "C"] })));
    expect(JSON.stringify(aPasser)).not.toMatch(/bonneReponse|Explication/);

    expect(await q.quizPourLEleve(A, a.e1, a.brouillon)).toBeNull();
    expect(await q.quizPourLEleve(A, a.e1, a.classe2Seule)).toBeNull(); // autre classe
    expect(await q.quizPourLEleve(A, a.e1, b.quiz)).toBeNull(); // autre école
    expect(await q.quizPourLEleve(B, b.e, a.tous)).toBeNull();
    expect(await q.quizPourLEleve(B, a.e1, a.tous)).toBeNull();
    expect(await q.quizPourLEleve(A, a.e3, a.tous)).toBeNull();
    expect(await q.cartesPourLEleve(A, a.e1, a.tous)).toBeNull(); // pas encore passé
  });

  it("rendre un quiz : corrigé par le serveur, enregistré, puis les cartes s'ouvrent", async () => {
    const [q1, q2, q3] = a.questions;
    // Bonnes réponses : 0, 1, 2.
    const rendu = await q.rendreQuiz(A, a.e1, a.tous, { [q1]: 0, [q2]: 0, [q3]: 99 }, true);
    expect(rendu).toMatchObject({ ok: true, score: 1, total: 3, enregistre: true });
    if (!rendu.ok) throw new Error("refus inattendu");
    expect(rendu.questions.map((x) => [x.choisi, x.bonneReponse, x.juste])).toEqual([[0, 0, true], [0, 1, false], [null, 2, false]]);
    expect(rendu.questions[0].explication).toBe("Explication de Q1");

    expect(await q.rendreQuiz(A, a.e1, a.tous, { [q1]: 0, [q2]: 1, [q3]: 2 }, true)).toMatchObject({ ok: true, score: 3, total: 3 });
    expect(await q.rendreQuiz(A, a.e1, a.tous, {}, true)).toMatchObject({ ok: true, score: 0, total: 3 });
    expect(await q.quizPourLEleve(A, a.e1, a.tous)).toMatchObject({ passages: 3, meilleur: { score: 3, total: 3 }, restants: TENTATIVES_MAX - 3 });
    expect((await q.quizDeLEleve(A, a.e1)).map((x) => [x.titre, x.passages, x.meilleur])).toEqual([["Pour tous", 3, { score: 3, total: 3 }]]);

    const cartes = await q.cartesPourLEleve(A, a.e1, a.tous);
    expect(cartes?.cartes.map((c) => [c.enonce, c.reponse])).toEqual([["Q1", "A"], ["Q2", "B"], ["Q3", "C"]]);
    expect(await q.cartesPourLEleve(A, a.e2, a.tous)).toBeNull(); // un autre élève ne l'a pas passé
  });

  it("personne ne rend un quiz qui ne lui est pas ouvert ; la démonstration est corrigée sans rien enregistrer", async () => {
    for (const [etablissementId, eleveId, quizId] of [[A, a.e1, a.brouillon], [A, a.e1, a.classe2Seule], [A, a.e1, b.quiz], [B, b.e, a.tous], [B, a.e1, a.tous], [A, a.e3, a.tous], [A, a.t1, a.tous], [A, a.p1, a.tous]] as const) {
      expect(await q.rendreQuiz(etablissementId, eleveId, quizId, {}, true)).toEqual(introuvable);
    }
    const avant = await prisma.tentativeQuiz.count({ where: { etablissementId: { in: [A, B] } } });
    expect(avant).toBe(3);
    expect(await q.rendreQuiz(A, a.e2, a.tous, { [a.questions[0]]: 0 }, false)).toMatchObject({ ok: true, score: 1, total: 3, enregistre: false });
    expect(await prisma.tentativeQuiz.count({ where: { etablissementId: { in: [A, B] } } })).toBe(avant);
  });

  it("le nombre de passages est limité", async () => {
    for (let i = 3; i < TENTATIVES_MAX; i++) expect(await q.rendreQuiz(A, a.e1, a.tous, {}, true)).toMatchObject({ ok: true });
    expect(await q.rendreQuiz(A, a.e1, a.tous, {}, true)).toEqual({ ok: false, erreur: "tentativesEpuisees" });
    expect(await q.quizPourLEleve(A, a.e1, a.tous)).toMatchObject({ passages: TENTATIVES_MAX, restants: 0, meilleur: { score: 3, total: 3 } });
  });

  it("l'enseignant lit les résultats de ses classes ; le parent, ceux de ses enfants", async () => {
    const resultats = await q.resultatsDuQuiz(A, a.t1, a.tous);
    expect(resultats?.classes.map((c) => [c.id, c.eleves.map((e) => [e.eleve.id, e.passages, e.meilleur])])).toEqual([
      [a.classe1, [[a.e1, TENTATIVES_MAX, { score: 3, total: 3 }]]],
      [a.classe2, [[a.e2, 0, null]]],
    ]);
    // Q1 : juste aux deux premiers passages ; Q2 et Q3 : au deuxième seulement.
    expect(resultats?.questions.map((x) => [x.enonce, x.reponses, x.justes])).toEqual([["Q1", TENTATIVES_MAX, 2], ["Q2", TENTATIVES_MAX, 1], ["Q3", TENTATIVES_MAX, 1]]);
    expect((await q.quizDeLEnseignant(A, a.t1, a.m1))?.quiz.find((x) => x.id === a.tous)?.participants).toBe(1);

    const p1 = await q.quizDesEnfants(A, a.p1);
    expect(p1.map((g) => [g.eleve.id, g.quiz.map((x) => [x.titre, x.passages, x.meilleur])])).toEqual([[a.e1, [["Pour tous", TENTATIVES_MAX, { score: 3, total: 3 }]]]]);
    expect(await q.quizDesEnfants(B, a.p1)).toEqual([]);
    expect((await q.quizDesEnfants(B, b.p)).map((g) => g.quiz.map((x) => [x.titre, x.passages]))).toEqual([[["École B", 0]]]);
  });

  it("un quiz disparaît chez l'élève s'il repasse en brouillon, si l'enseignant est suspendu ou n'enseigne plus la matière à sa classe", async () => {
    expect(await q.publierQuiz(A, a.t1, a.tous, false)).toEqual({ ok: true });
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await q.quizPourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await q.cartesPourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await q.publierQuiz(A, a.t1, a.tous, true)).toEqual({ ok: true });

    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "SUSPENDU" } });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect(await q.quizPourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await q.rendreQuiz(A, a.e2, a.tous, {}, true)).toEqual(introuvable);
    expect((await q.quizDesEnfants(A, a.p1))[0].quiz).toEqual([]);
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "ACTIF" } });

    await prisma.enseignement.deleteMany({ where: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect(await q.quizPourLEleve(A, a.e2, a.classe2Seule)).toBeNull();
    expect((await q.resultatsDuQuiz(A, a.t1, a.tous))?.classes.map((c) => c.id)).toEqual([a.classe1]);
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
    await prisma.enseignement.create({ data: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
  });

  it("sans la formule « gestion + outils avancés », rien n'est lu ni écrit ; rien n'est effacé", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    const horsFormule = { ok: false, erreur: "formule" };
    expect(await q.quizDeLEnseignant(A, a.t1, a.m1)).toBeNull();
    expect(await q.matieresAvecQuiz(A, a.t1)).toEqual([]);
    expect(await q.quizAModifier(A, a.t1, a.tous)).toBeNull();
    expect(await q.resultatsDuQuiz(A, a.t1, a.tous)).toBeNull();
    expect(await q.enregistrerQuiz(A, a.t1, quiz(a.m1, "Hors formule"))).toEqual(horsFormule);
    expect(await q.publierQuiz(A, a.t1, a.tous, false)).toEqual(horsFormule);
    expect(await q.enregistrerQuestion(A, a.t1, question(a.tous, "Hors formule"))).toEqual(horsFormule);
    expect(await q.deplacerQuestion(A, a.t1, a.questions[0], "descendre")).toEqual(horsFormule);
    expect(await q.supprimerQuestion(A, a.t1, a.questions[0])).toEqual(horsFormule);
    expect(await q.supprimerQuiz(A, a.t1, a.tous)).toEqual(horsFormule);
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await q.quizPourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await q.cartesPourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await q.rendreQuiz(A, a.e2, a.tous, {}, true)).toEqual(horsFormule);
    expect((await q.quizDesEnfants(A, a.p1))[0].quiz).toEqual([]);
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
    expect((await q.cartesPourLEleve(A, a.e1, a.tous))?.cartes).toHaveLength(3);
  });

  it("supprimer la dernière question repasse le quiz en brouillon ; supprimer un quiz n'emporte que le sien", async () => {
    const seule = (await q.quizAModifier(A, a.t1, a.classe2Seule))!.questions[0].id;
    expect(await q.supprimerQuestion(A, a.t1, seule)).toEqual({ ok: true });
    expect((await q.quizAModifier(A, a.t1, a.classe2Seule))?.publie).toBe(false);
    expect(await titresPour(A, a.e2)).toEqual(["Pour tous"]);

    expect(await q.supprimerQuiz(A, a.t1, a.tous)).toEqual({ ok: true });
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await prisma.tentativeQuiz.count({ where: { etablissementId: A } })).toBe(0);
    expect(await prisma.quiz.count({ where: { etablissementId: A } })).toBe(2);
    expect(await titresPour(B, b.e)).toEqual(["École B"]);
  });
});
