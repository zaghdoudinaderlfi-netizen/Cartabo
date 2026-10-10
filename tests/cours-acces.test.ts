// Cours par matière : formule, isolement entre établissements ET périmètre de
// chaque rôle, vérifiés sur la base de développement avec deux établissements
// jetables (supprimés à la fin). Sans DATABASE_URL (ou en production), ces
// tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("cours par matière : formule, isolement et périmètre", () => {
  let c: typeof import("../lib/cours");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-cours-a-${suffixe}`;
  const B = `test-cours-b-${suffixe}`;
  const jour = new Date();
  const dans = (jours: number) => new Date(jour.getTime() + jours * 24 * 3600 * 1000);

  // A : T1 enseigne M1 aux classes 1 et 2 ; T2 enseigne M2 à la classe 1.
  // e1 est en classe 1 (parent P1), e2 en classe 2, e3 sans classe.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", e3: "", p1: "", chTous: "", chClasse2: "", l1: "", l2: "", brouillon: "", lClasse2: "" };
  const b = { classe: "", m: "", t: "", e: "", p: "", ch: "", l: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const lecon = (chapitreId: string, titre: string, publiee: boolean, id: string | null = null) => ({ id, chapitreId, titre, contenu: `Texte de ${titre}`, lien: null, video: null, publiee });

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

  const creer = async (etablissementId: string, enseignantId: string, saisie: ReturnType<typeof lecon>) => {
    const resultat = await c.enregistrerLecon(etablissementId, enseignantId, saisie);
    if (!resultat.ok) throw new Error(resultat.erreur);
    return resultat.leconId;
  };
  const titresPour = async (etablissementId: string, eleveId: string) => (await c.coursDeLEleve(etablissementId, eleveId)).flatMap((ch) => ch.lecons.map((l) => l.titre));
  const titresDuProf = async (etablissementId: string, enseignantId: string, matiereId: string) => (await c.coursDeLEnseignant(etablissementId, enseignantId, matiereId))?.chapitres.map((ch) => [ch.titre, ch.lecons.map((l) => l.titre)]);

  beforeAll(async () => {
    c = await import("../lib/cours");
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

  it("un enseignant ouvre un chapitre pour toutes ses classes de la matière, ou pour celles qu'il coche", async () => {
    expect(await c.enregistrerChapitre(A, a.t1, { id: null, matiereId: a.m1, titre: "Pour tous", classeIds: [] })).toEqual({ ok: true });
    expect(await c.enregistrerChapitre(A, a.t1, { id: null, matiereId: a.m1, titre: "Pour la classe 2", classeIds: [a.classe2] })).toEqual({ ok: true });
    const cours = await c.coursDeLEnseignant(A, a.t1, a.m1);
    expect(cours?.chapitres.map((ch) => ch.titre)).toEqual(["Pour tous", "Pour la classe 2"]);
    [a.chTous, a.chClasse2] = cours!.chapitres.map((ch) => ch.id);
    expect(cours!.chapitres[0].classeIds.sort()).toEqual([a.classe1, a.classe2].sort());
    expect(cours!.chapitres[1].classeIds).toEqual([a.classe2]);

    expect(await c.enregistrerChapitre(B, b.t, { id: null, matiereId: b.m, titre: "École B", classeIds: [] })).toEqual({ ok: true });
    b.ch = (await c.coursDeLEnseignant(B, b.t, b.m))!.chapitres[0].id;
  });

  it("un enseignant n'ouvre de chapitre ni pour une matière ou une classe qui ne sont pas les siennes, ni dans une autre école", async () => {
    expect(await c.enregistrerChapitre(A, a.t1, { id: null, matiereId: a.m2, titre: "Matière d'un collègue", classeIds: [] })).toEqual(introuvable);
    expect(await c.enregistrerChapitre(A, a.t2, { id: null, matiereId: a.m2, titre: "Classe où il n'enseigne pas", classeIds: [a.classe2] })).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await c.enregistrerChapitre(A, a.t1, { id: null, matiereId: a.m1, titre: "Classe d'une autre école", classeIds: [b.classe] })).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await c.enregistrerChapitre(A, a.t1, { id: null, matiereId: b.m, titre: "Matière d'une autre école", classeIds: [] })).toEqual(introuvable);
    expect(await c.enregistrerChapitre(B, a.t1, { id: null, matiereId: a.m1, titre: "Au nom d'une autre école", classeIds: [] })).toEqual(introuvable);
    expect(await c.enregistrerChapitre(A, a.t2, { id: a.chTous, matiereId: a.m2, titre: "Détourné", classeIds: [] })).toEqual(introuvable);
    expect(await prisma.chapitre.count({ where: { etablissementId: { in: [A, B] } } })).toBe(3);
  });

  it("il y range ses leçons, publiées ou en brouillon ; jamais dans le chapitre d'un autre", async () => {
    a.l1 = await creer(A, a.t1, lecon(a.chTous, "Leçon 1", true));
    a.l2 = await creer(A, a.t1, lecon(a.chTous, "Leçon 2", true));
    a.brouillon = await creer(A, a.t1, lecon(a.chTous, "Brouillon", false));
    a.lClasse2 = await creer(A, a.t1, lecon(a.chClasse2, "Réservée à la classe 2", true));
    b.l = await creer(B, b.t, lecon(b.ch, "Leçon de B", true));

    expect(await c.enregistrerLecon(A, a.t2, lecon(a.chTous, "Dans le chapitre d'un collègue", true))).toEqual(introuvable);
    expect(await c.enregistrerLecon(A, a.t1, lecon(b.ch, "Dans une autre école", true))).toEqual(introuvable);
    expect(await c.enregistrerLecon(B, b.t, lecon(a.chTous, "Depuis une autre école", true))).toEqual(introuvable);
    expect(await c.enregistrerLecon(B, a.t1, lecon(a.chTous, "Au nom d'une autre école", true))).toEqual(introuvable);
    expect(await prisma.lecon.count({ where: { etablissementId: { in: [A, B] } } })).toBe(5);
    expect(await c.chapitrePourUneLecon(A, a.t2, a.chTous)).toBeNull();
    expect(await c.chapitrePourUneLecon(B, b.t, a.chTous)).toBeNull();
    expect((await c.chapitrePourUneLecon(A, a.t1, a.chTous))?.id).toBe(a.chTous);
  });

  it("un enseignant ne voit, ne modifie, ne publie, ne déplace et ne supprime que ses propres cours", async () => {
    expect(await c.coursDeLEnseignant(A, a.t2, a.m1)).toBeNull(); // il n'enseigne pas M1
    expect(await titresDuProf(A, a.t2, a.m2)).toEqual([]);
    expect(await c.coursDeLEnseignant(B, a.t1, a.m1)).toBeNull();
    expect(await c.coursDeLEnseignant(B, b.t, a.m1)).toBeNull();
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [B, a.t1]] as const) {
      expect(await c.leconDeLEnseignant(etablissementId, intrus, a.l1)).toBeNull();
      expect(await c.enregistrerLecon(etablissementId, intrus, lecon(a.chTous, "Détournée", true, a.l1))).toEqual(introuvable);
      expect(await c.publierLecon(etablissementId, intrus, a.brouillon, true)).toEqual(introuvable);
      expect(await c.deplacerLecon(etablissementId, intrus, a.l1, "descendre")).toEqual(introuvable);
      expect(await c.supprimerLecon(etablissementId, intrus, a.l1)).toEqual(introuvable);
      expect(await c.deplacerChapitre(etablissementId, intrus, a.chTous, "descendre")).toEqual(introuvable);
      expect(await c.supprimerChapitre(etablissementId, intrus, a.chTous)).toEqual(introuvable);
    }
    expect((await c.leconDeLEnseignant(A, a.t1, a.l1))?.titre).toBe("Leçon 1");
    expect(await titresDuProf(A, a.t1, a.m1)).toEqual([["Pour tous", ["Leçon 1", "Leçon 2", "Brouillon"]], ["Pour la classe 2", ["Réservée à la classe 2"]]]);
    expect((await c.matieresAvecCours(A, a.t1)).map((m) => [m.matiere.id, m.chapitres, m.lecons])).toEqual([[a.m1, 2, 4]]);
    expect((await c.matieresAvecCours(A, a.t2)).map((m) => [m.matiere.id, m.chapitres, m.lecons])).toEqual([[a.m2, 0, 0]]);
  });

  it("l'ordre des chapitres et des leçons se règle d'un cran à la fois", async () => {
    expect(await c.deplacerLecon(A, a.t1, a.l2, "monter")).toEqual({ ok: true });
    expect(await c.deplacerLecon(A, a.t1, a.l2, "monter")).toEqual({ ok: true }); // déjà en tête : rien ne bouge
    expect(await c.deplacerChapitre(A, a.t1, a.chClasse2, "monter")).toEqual({ ok: true });
    expect(await titresDuProf(A, a.t1, a.m1)).toEqual([["Pour la classe 2", ["Réservée à la classe 2"]], ["Pour tous", ["Leçon 2", "Leçon 1", "Brouillon"]]]);
    expect(await c.deplacerLecon(A, a.t1, a.l2, "descendre")).toEqual({ ok: true });
    expect(await c.deplacerChapitre(A, a.t1, a.chClasse2, "descendre")).toEqual({ ok: true });
    expect(await titresDuProf(A, a.t1, a.m1)).toEqual([["Pour tous", ["Leçon 1", "Leçon 2", "Brouillon"]], ["Pour la classe 2", ["Réservée à la classe 2"]]]);
  });

  it("l'élève ne lit que les leçons publiées des chapitres de sa classe ; le parent, celles de ses enfants", async () => {
    expect(await titresPour(A, a.e1)).toEqual(["Leçon 1", "Leçon 2"]);
    expect(await titresPour(A, a.e2)).toEqual(["Leçon 1", "Leçon 2", "Réservée à la classe 2"]);
    expect(await titresPour(A, a.e3)).toEqual([]); // sans classe
    expect(await titresPour(B, b.e)).toEqual(["Leçon de B"]);
    expect(await titresPour(B, a.e1)).toEqual([]); // au nom d'une autre école
    expect(await titresPour(A, a.t1)).toEqual([]); // pas un élève

    const lue = await c.leconPourLEleve(A, a.e1, a.l1);
    expect(lue).toMatchObject({ titre: "Leçon 1", contenu: "Texte de Leçon 1", chapitre: { titre: "Pour tous" } });
    expect(lue?.voisines.map((l) => l.titre)).toEqual(["Leçon 1", "Leçon 2"]); // le brouillon n'y est pas
    expect(await c.leconPourLEleve(A, a.e1, a.brouillon)).toBeNull();
    expect(await c.leconPourLEleve(A, a.e1, a.lClasse2)).toBeNull(); // autre classe
    expect(await c.leconPourLEleve(A, a.e1, b.l)).toBeNull(); // autre école
    expect(await c.leconPourLEleve(B, b.e, a.l1)).toBeNull();
    expect(await c.leconPourLEleve(B, a.e1, a.l1)).toBeNull();
    expect(await c.leconPourLEleve(A, a.e3, a.l1)).toBeNull();
    expect((await c.leconPourLEleve(A, a.e2, a.lClasse2))?.titre).toBe("Réservée à la classe 2");

    const p1 = await c.coursDesEnfants(A, a.p1);
    expect(p1.map((g) => [g.eleve.id, g.chapitres.flatMap((ch) => ch.lecons.map((l) => l.titre))])).toEqual([[a.e1, ["Leçon 1", "Leçon 2"]]]);
    expect((await c.leconPourLeParent(A, a.p1, a.l1))?.titre).toBe("Leçon 1");
    expect(await c.leconPourLeParent(A, a.p1, a.brouillon)).toBeNull();
    expect(await c.leconPourLeParent(A, a.p1, a.lClasse2)).toBeNull(); // son enfant n'est pas en classe 2
    expect(await c.leconPourLeParent(A, a.p1, b.l)).toBeNull();
    expect(await c.leconPourLeParent(B, b.p, a.l1)).toBeNull();
    expect(await c.leconPourLeParent(B, a.p1, a.l1)).toBeNull();
    expect(await c.coursDesEnfants(B, a.p1)).toEqual([]);
  });

  it("publier montre la leçon, la repasser en brouillon la retire", async () => {
    expect(await c.publierLecon(A, a.t1, a.brouillon, true)).toEqual({ ok: true });
    expect(await titresPour(A, a.e1)).toEqual(["Leçon 1", "Leçon 2", "Brouillon"]);
    expect((await c.leconPourLEleve(A, a.e1, a.brouillon))?.titre).toBe("Brouillon");
    expect(await c.publierLecon(A, a.t1, a.brouillon, false)).toEqual({ ok: true });
    expect(await titresPour(A, a.e1)).toEqual(["Leçon 1", "Leçon 2"]);
    expect(await c.leconPourLEleve(A, a.e1, a.brouillon)).toBeNull();
    expect(await c.enregistrerLecon(A, a.t1, lecon(a.chTous, "Leçon 1, corrigée", true, a.l1))).toEqual({ ok: true, leconId: a.l1 });
    expect(await titresPour(A, a.e1)).toEqual(["Leçon 1, corrigée", "Leçon 2"]);
  });

  it("un cours disparaît chez l'élève si l'enseignant est suspendu ou n'enseigne plus la matière à sa classe", async () => {
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "SUSPENDU" } });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect(await c.leconPourLEleve(A, a.e2, a.l1)).toBeNull();
    expect(await c.leconPourLeParent(A, a.p1, a.l1)).toBeNull();
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "ACTIF" } });
    await prisma.enseignement.deleteMany({ where: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect(await c.leconPourLEleve(A, a.e2, a.lClasse2)).toBeNull();
    expect(await titresPour(A, a.e1)).toEqual(["Leçon 1, corrigée", "Leçon 2"]);
    await prisma.enseignement.create({ data: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
  });

  it("sans la formule « gestion + outils avancés », rien n'est lu ni écrit ; rien n'est effacé", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    const horsFormule = { ok: false, erreur: "formule" };
    expect(await c.coursDeLEnseignant(A, a.t1, a.m1)).toBeNull();
    expect(await c.matieresAvecCours(A, a.t1)).toEqual([]);
    expect(await c.leconDeLEnseignant(A, a.t1, a.l1)).toBeNull();
    expect(await c.chapitrePourUneLecon(A, a.t1, a.chTous)).toBeNull();
    expect(await c.enregistrerChapitre(A, a.t1, { id: null, matiereId: a.m1, titre: "Hors formule", classeIds: [] })).toEqual(horsFormule);
    expect(await c.enregistrerLecon(A, a.t1, lecon(a.chTous, "Hors formule", true))).toEqual(horsFormule);
    expect(await c.publierLecon(A, a.t1, a.l1, false)).toEqual(horsFormule);
    expect(await c.deplacerLecon(A, a.t1, a.l1, "descendre")).toEqual(horsFormule);
    expect(await c.supprimerLecon(A, a.t1, a.l1)).toEqual(horsFormule);
    expect(await c.deplacerChapitre(A, a.t1, a.chTous, "descendre")).toEqual(horsFormule);
    expect(await c.supprimerChapitre(A, a.t1, a.chTous)).toEqual(horsFormule);
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await c.leconPourLEleve(A, a.e1, a.l1)).toBeNull();
    expect(await c.leconPourLeParent(A, a.p1, a.l1)).toBeNull();
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect(await titresPour(A, a.e1)).toEqual(["Leçon 1, corrigée", "Leçon 2"]);
  });

  it("supprimer une leçon ou un chapitre n'emporte que ce qui lui appartient", async () => {
    expect(await c.supprimerLecon(A, a.t1, a.l2)).toEqual({ ok: true });
    expect(await titresPour(A, a.e1)).toEqual(["Leçon 1, corrigée"]);
    expect(await c.supprimerChapitre(A, a.t1, a.chTous)).toEqual({ ok: true });
    expect(await titresPour(A, a.e2)).toEqual(["Réservée à la classe 2"]);
    expect(await prisma.lecon.count({ where: { etablissementId: A } })).toBe(1);
    expect(await titresPour(B, b.e)).toEqual(["Leçon de B"]);
  });
});
