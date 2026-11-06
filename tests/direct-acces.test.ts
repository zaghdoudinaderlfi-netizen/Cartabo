// Cours en direct (présence et mains levées) : formule, isolement entre
// établissements ET périmètre de chaque rôle, vérifiés sur la base de
// développement avec deux établissements jetables (supprimés à la fin). Sans
// DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DUREE_MAX_COURS_MS } from "../lib/direct-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("cours en direct : formule, isolement et périmètre", () => {
  let d: typeof import("../lib/direct");
  let tableau: typeof import("../lib/tableau-de-bord");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-direct-a-${suffixe}`;
  const B = `test-direct-b-${suffixe}`;
  const jour = new Date();
  const dans = (jours: number) => new Date(jour.getTime() + jours * 24 * 3600 * 1000);

  // A : T1 enseigne M1 à la classe 1 (avec une salle) et à la classe 2 (sans salle) ;
  // T2 enseigne M2 à la classe 1 (avec une salle). e1 et e1bis sont en classe 1
  // (parent P1 pour e1), e2 en classe 2.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e1bis: "", e2: "", p1: "", cours1: "", sansSalle: "", coursT2: "", direct: "" };
  const b = { classe: "", m: "", t: "", e: "", cours: "", direct: "" };
  const introuvable = { ok: false, erreur: "introuvable" };

  async function compte(etablissementId: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null) {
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

  const cours = async (classeId: string, matiereId: string, enseignantId: string, lienVisio: string | null) =>
    (await prisma.enseignement.create({ data: { classeId, matiereId, enseignantId, lienVisio } })).id;
  const ouvertsPour = async (etablissementId: string, eleveId: string) => (await d.coursEnDirectDeLEleve(etablissementId, eleveId)).map((c) => c.id);

  beforeAll(async () => {
    d = await import("../lib/direct");
    tableau = await import("../lib/tableau-de-bord");
    prisma = (await import("../lib/prisma")).prisma;

    const sa = await structure(A);
    a.classe1 = await sa.classe("7 B 1");
    a.classe2 = await sa.classe("7 B 2");
    a.m1 = await sa.matiere("M1");
    a.m2 = await sa.matiere("M2");
    a.t1 = await compte(A, "ENSEIGNANT", "t1-a");
    a.t2 = await compte(A, "ENSEIGNANT", "t2-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe1);
    a.e1bis = await compte(A, "ELEVE", "e1bis-a", a.classe1);
    a.e2 = await compte(A, "ELEVE", "e2-a", a.classe2);
    a.p1 = await compte(A, "PARENT", "p1-a");
    a.cours1 = await cours(a.classe1, a.m1, a.t1, "https://meet.exemple.org/a1");
    a.sansSalle = await cours(a.classe2, a.m1, a.t1, null);
    a.coursT2 = await cours(a.classe1, a.m2, a.t2, "https://meet.exemple.org/a2");
    await prisma.lienParentEleve.create({ data: { parentId: a.p1, eleveId: a.e1 } });

    const sb = await structure(B);
    b.classe = await sb.classe("7 B 1");
    b.m = await sb.matiere("M1");
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    b.cours = await cours(b.classe, b.m, b.t, "https://meet.exemple.org/b");
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant n'ouvre un cours en direct que pour un de ses cours, s'il a une salle", async () => {
    expect(await d.demarrerCours(A, a.t1, a.sansSalle)).toEqual({ ok: false, erreur: "sansSalle" });
    expect(await d.demarrerCours(A, a.t1, a.coursT2)).toEqual(introuvable); // cours d'un collègue
    expect(await d.demarrerCours(A, a.t1, b.cours)).toEqual(introuvable); // cours d'une autre école
    expect(await d.demarrerCours(B, a.t1, a.cours1)).toEqual(introuvable); // au nom d'une autre école
    expect(await d.demarrerCours(A, a.e1, a.cours1)).toEqual(introuvable); // pas un enseignant
    expect(await prisma.coursEnDirect.count({ where: { etablissementId: { in: [A, B] } } })).toBe(0);

    const ouvert = await d.demarrerCours(A, a.t1, a.cours1);
    expect(ouvert.ok && ouvert.nouveau).toBe(true);
    a.direct = ouvert.ok ? ouvert.coursId : "";
    // Le redemander rend le même cours, sans en ouvrir un second.
    expect(await d.demarrerCours(A, a.t1, a.cours1)).toEqual({ ok: true, coursId: a.direct, nouveau: false });
    expect(await prisma.coursEnDirect.count({ where: { etablissementId: A } })).toBe(1);

    const autre = await d.demarrerCours(B, b.t, b.cours);
    b.direct = autre.ok ? autre.coursId : "";
    expect(b.direct).not.toBe("");
  });

  it("l'enseignant retrouve ses cours de la matière, avec celui qui est en direct", async () => {
    const liste = await d.coursDeLaMatiere(A, a.t1, a.m1);
    expect(liste?.cours.map((c) => [c.classe.id, c.coursId])).toEqual([[a.classe1, a.direct], [a.classe2, null]]);
    expect(await d.coursDeLaMatiere(A, a.t1, a.m2)).toBeNull(); // il n'enseigne pas M2
    expect(await d.coursDeLaMatiere(B, a.t1, a.m1)).toBeNull();
    expect(await d.coursDeLaMatiere(A, b.t, a.m1)).toBeNull();
  });

  it("seuls les élèves de la classe voient le cours, le rejoignent et lèvent la main", async () => {
    expect(await ouvertsPour(A, a.e1)).toEqual([a.direct]);
    expect(await ouvertsPour(A, a.e2)).toEqual([]); // autre classe
    expect(await ouvertsPour(B, b.e)).toEqual([b.direct]);
    expect(await ouvertsPour(B, a.e1)).toEqual([]); // au nom d'une autre école
    expect(await ouvertsPour(A, a.p1)).toEqual([]); // pas un élève

    expect(await d.signalerPresence(A, a.e1, a.direct, undefined)).toEqual({ enCours: true, mainLevee: false });
    expect(await d.signalerPresence(A, a.e1bis, a.direct, true)).toEqual({ enCours: true, mainLevee: true });
    expect(await d.signalerPresence(A, a.e1, a.direct, true)).toEqual({ enCours: true, mainLevee: true });
    // Un simple signe de vie ne baisse pas la main.
    expect(await d.signalerPresence(A, a.e1, a.direct, undefined)).toEqual({ enCours: true, mainLevee: true });

    expect(await d.signalerPresence(A, a.e2, a.direct, true)).toBeNull(); // autre classe
    expect(await d.signalerPresence(A, b.e, a.direct, true)).toBeNull(); // élève d'une autre école
    expect(await d.signalerPresence(B, b.e, a.direct, true)).toBeNull(); // cours d'une autre école
    expect(await d.signalerPresence(A, a.e1, b.direct, true)).toBeNull();
    expect(await d.signalerPresence(A, a.p1, a.direct, true)).toBeNull(); // pas un élève
    expect(await d.signalerPresence(A, a.t1, a.direct, true)).toBeNull();
    expect(await prisma.presenceCours.count({ where: { coursId: a.direct } })).toBe(2);
    expect(await prisma.presenceCours.count({ where: { coursId: b.direct } })).toBe(0);

    await prisma.user.update({ where: { id: a.e1bis }, data: { statut: "SUSPENDU" } });
    expect(await d.signalerPresence(A, a.e1bis, a.direct, undefined)).toBeNull(); // compte suspendu
    await prisma.user.update({ where: { id: a.e1bis }, data: { statut: "ACTIF" } });
  });

  it("l'enseignant suit son cours : présents, mains dans l'ordre ; jamais celui d'un collègue ni d'une autre école", async () => {
    const suivi = await d.suiviDuCours(A, a.t1, a.direct);
    expect(suivi?.classe.id).toBe(a.classe1);
    expect(suivi?.eleves.map((e) => e.id).sort()).toEqual([a.e1, a.e1bis].sort());
    expect(suivi?.etat).toEqual({ enCours: true, presences: { [a.e1]: "enLigne", [a.e1bis]: "enLigne" }, mains: [a.e1bis, a.e1] });

    expect(await d.suiviDuCours(A, a.t2, a.direct)).toBeNull();
    expect(await d.suiviDuCours(B, b.t, a.direct)).toBeNull();
    expect(await d.suiviDuCours(A, b.t, a.direct)).toBeNull();
    expect(await d.suiviDuCours(B, a.t1, a.direct)).toBeNull();
    expect(await d.suiviDuCours(A, a.t1, b.direct)).toBeNull();
  });

  it("seul l'enseignant du cours baisse les mains, une par une ou toutes", async () => {
    expect(await d.baisserMains(A, a.t2, a.direct, null)).toEqual(introuvable);
    expect(await d.baisserMains(B, b.t, a.direct, null)).toEqual(introuvable);
    expect(await d.baisserMains(B, a.t1, a.direct, null)).toEqual(introuvable);
    expect((await d.suiviDuCours(A, a.t1, a.direct))?.etat.mains).toEqual([a.e1bis, a.e1]);

    expect(await d.baisserMains(A, a.t1, a.direct, a.e1bis)).toEqual({ ok: true });
    expect((await d.suiviDuCours(A, a.t1, a.direct))?.etat.mains).toEqual([a.e1]);
    // L'élève dont la main a été baissée l'apprend à son prochain signe de vie.
    expect(await d.signalerPresence(A, a.e1bis, a.direct, undefined)).toEqual({ enCours: true, mainLevee: false });
    expect(await d.baisserMains(A, a.t1, a.direct, null)).toEqual({ ok: true });
    expect((await d.suiviDuCours(A, a.t1, a.direct))?.etat.mains).toEqual([]);
    expect(await d.signalerPresence(A, a.e1, a.direct, false)).toEqual({ enCours: true, mainLevee: false });
  });

  it("projection d'un cours du studio : seulement par l'enseignant du direct en cours, et sans les réponses pour les élèves", async () => {
    const studio = await import("../lib/direct-studio");
    const qcm = { id: "q1", type: "qcm", version: 1, props: { question: "2/3 = ?", choix: [{ id: "a", texte: "4/6", correct: true }, { id: "b", texte: "3/4", correct: false }], melanger: false, explication: "×2" } };
    const sien = (await prisma.cours.create({ data: { etablissementId: A, enseignantId: a.t1, matiereId: a.m1, titre: "Fractions", contenu: [qcm] } })).id;
    const prive = (await prisma.cours.create({ data: { etablissementId: A, enseignantId: a.t2, matiereId: a.m2, titre: "Privé de T2", contenu: [] } })).id;

    expect((await studio.coursProjetables(A, a.t1)).map((c) => c.id)).toEqual([sien]);
    const projete = await studio.coursPourLeDirect(A, a.t1, a.direct, sien);
    expect(projete?.contenu[0].props.choix).toEqual(qcm.props.choix);
    expect(JSON.stringify(projete?.contenuEleves)).not.toContain('"correct":true');
    expect(projete?.contenuEleves[0].props.explication).toBe("");

    expect(await studio.coursPourLeDirect(A, a.t1, a.direct, prive)).toBeNull(); // cours privé d'un collègue
    expect(await studio.coursPourLeDirect(A, a.t2, a.direct, sien)).toBeNull(); // direct d'un collègue
    expect(await studio.coursPourLeDirect(B, b.t, a.direct, sien)).toBeNull(); // autre école

    // Réponses conservées : seulement les élèves de la classe, réponses bien formées ; la dernière remplace.
    const reponses = { [`eleve-${a.e1}`]: { choisis: ["b"] }, [`eleve-${a.e1bis}`]: { choisis: ["b"] }, [`eleve-${a.e2}`]: { choisis: ["a"] }, [`eleve-${b.e}`]: { choisis: ["a"] }, [`prof-${a.t1}`]: { choisis: ["a"] }, [`eleve-${a.e1}x`]: { choisis: ["a"] } };
    expect(await studio.enregistrerReponsesDirect(A, a.t1, { coursEnDirectId: a.direct, coursStudioId: sien, blocId: "q1", reponses })).toBe(2);
    expect(await studio.enregistrerReponsesDirect(A, a.t1, { coursEnDirectId: a.direct, coursStudioId: sien, blocId: "q1", reponses: { [`eleve-${a.e1}`]: { choisis: ["a"] }, [`eleve-${a.e1bis}`]: { pasUneReponse: 1 } } })).toBe(1);
    expect(await studio.enregistrerReponsesDirect(A, a.t2, { coursEnDirectId: a.direct, coursStudioId: sien, blocId: "q1", reponses })).toBeNull(); // collègue
    expect(await studio.enregistrerReponsesDirect(A, a.t1, { coursEnDirectId: a.direct, coursStudioId: sien, blocId: "inconnu", reponses })).toBeNull();
    expect(await studio.resultatsDuDirect(A, a.t1, a.direct)).toEqual([{ blocId: "q1", enonce: "2/3 = ?", justes: 1, total: 2 }]);
    expect(await studio.resultatsDuDirect(A, a.t2, a.direct)).toBeNull();
  });

  it("l'élève et son parent voient la salle « en direct » ; elle disparaît si l'enseignant est suspendu", async () => {
    const salles = await tableau.classeADistanceDeLEleve(A, a.e1);
    expect(salles.map((s) => [s.id, s.enDirect]).sort()).toEqual([[a.cours1, true], [a.coursT2, false]].sort());
    const enfants = await tableau.classeADistanceDesEnfants(A, a.p1);
    expect(enfants[0].salles.find((s) => s.id === a.cours1)?.enDirect).toBe(true);

    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "SUSPENDU" } });
    expect(await ouvertsPour(A, a.e1)).toEqual([]);
    expect(await d.signalerPresence(A, a.e1, a.direct, true)).toBeNull();
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "ACTIF" } });
    expect(await ouvertsPour(A, a.e1)).toEqual([a.direct]);
  });

  it("sans la formule « gestion + outils avancés », rien n'est lu ni écrit", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await d.coursDeLaMatiere(A, a.t1, a.m1)).toBeNull();
    expect(await d.demarrerCours(A, a.t2, a.coursT2)).toEqual({ ok: false, erreur: "formule" });
    expect(await d.suiviDuCours(A, a.t1, a.direct)).toBeNull();
    expect(await ouvertsPour(A, a.e1)).toEqual([]);
    expect(await d.signalerPresence(A, a.e1, a.direct, true)).toBeNull();
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect(await ouvertsPour(A, a.e1)).toEqual([a.direct]);
  });

  it("un cours se termine par son enseignant seulement, ou tout seul au bout de sa durée maximale", async () => {
    expect(await d.terminerCours(A, a.t2, a.direct)).toEqual(introuvable);
    expect(await d.terminerCours(B, b.t, a.direct)).toEqual(introuvable);
    expect(await d.terminerCours(B, a.t1, a.direct)).toEqual(introuvable);
    expect(await ouvertsPour(A, a.e1)).toEqual([a.direct]);

    // Oublié ouvert : passé la durée maximale, plus personne ne le voit en direct.
    const plusTard = new Date(Date.now() + DUREE_MAX_COURS_MS + 60_000);
    expect(await d.coursEnDirectDeLEleve(A, a.e1, plusTard)).toEqual([]);
    expect(await d.signalerPresence(A, a.e1, a.direct, true, plusTard)).toEqual({ enCours: false, mainLevee: false });
    expect((await d.suiviDuCours(A, a.t1, a.direct, plusTard))?.etat.enCours).toBe(false);
    expect((await d.coursDeLaMatiere(A, a.t1, a.m1, plusTard))?.cours[0].coursId).toBeNull();

    expect(await d.terminerCours(A, a.t1, a.direct)).toEqual({ ok: true });
    expect(await d.terminerCours(A, a.t1, a.direct)).toEqual(introuvable); // déjà terminé
    expect(await ouvertsPour(A, a.e1)).toEqual([]);
    expect(await d.signalerPresence(A, a.e1, a.direct, true)).toEqual({ enCours: false, mainLevee: false });
    expect((await tableau.classeADistanceDeLEleve(A, a.e1)).some((s) => s.enDirect)).toBe(false);
    // Les présences du cours terminé restent ; un nouveau cours repart de zéro.
    expect(await prisma.presenceCours.count({ where: { coursId: a.direct } })).toBe(2);
    const suivant = await d.demarrerCours(A, a.t1, a.cours1);
    expect(suivant.ok && suivant.coursId !== a.direct).toBe(true);
    expect((await d.suiviDuCours(A, a.t1, suivant.ok ? suivant.coursId : ""))?.etat).toEqual({ enCours: true, presences: {}, mains: [] });
  });
});
