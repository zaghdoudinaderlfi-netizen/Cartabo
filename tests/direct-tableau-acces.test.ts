// Tableau du cours en direct : qui montre un document, qui trace, qui lit.
// Vérifié sur la base de développement avec deux établissements jetables.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("tableau du cours en direct : périmètre de chaque rôle", () => {
  let tb: typeof import("../lib/direct-tableau");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-tableau-a-${suffixe}`;
  const B = `test-tableau-b-${suffixe}`;
  const dans = (jours: number) => new Date(Date.now() + jours * 24 * 3600 * 1000);
  // A : T1 enseigne M1 aux classes 1 et 2 (salle pour chacune), T2 enseigne M2 à la classe 1.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", cours1: "", ficheC1: "", ficheC2: "", brouillon: "", ficheM2: "" };
  const b = { t: "", e: "", cours: "", fiche: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const TRAIT = [{ p: 0, c: "rouge", pts: [10, 10, 60, 40] }];

  async function ecole(id: string) {
    await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: id, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: id, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    return {
      classe: async (nom: string) => (await prisma.classe.create({ data: { etablissementId: id, anneeScolaireId: annee.id, niveauId: niveau.id, nom } })).id,
      matiere: async (code: string) => (await prisma.matiere.create({ data: { etablissementId: id, code, nom: code, nomAr: code } })).id,
      compte: async (role: "ENSEIGNANT" | "ELEVE", nom: string, classeId: string | null = null) => (await prisma.user.create({ data: { etablissementId: id, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id,
      fiche: async (enseignantId: string, matiereId: string, classeIds: string[], titre: string, publie = true) =>
        (await prisma.fiche.create({ data: { etablissementId: id, enseignantId, matiereId, titre, publie, source: "HTML", html: "<p>Texte</p>", classes: { create: classeIds.map((classeId) => ({ classeId })) } } })).id,
      cours: async (classeId: string, matiereId: string, enseignantId: string) => {
        const e = await prisma.enseignement.create({ data: { classeId, matiereId, enseignantId, lienVisio: "https://meet.exemple.tn/salle" } });
        return (await prisma.coursEnDirect.create({ data: { etablissementId: id, enseignementId: e.id } })).id;
      },
    };
  }

  beforeAll(async () => {
    tb = await import("../lib/direct-tableau");
    prisma = (await import("../lib/prisma")).prisma;
    const ea = await ecole(A);
    a.classe1 = await ea.classe("7 B 1");
    a.classe2 = await ea.classe("7 B 2");
    a.m1 = await ea.matiere("M1");
    a.m2 = await ea.matiere("M2");
    a.t1 = await ea.compte("ENSEIGNANT", "t1");
    a.t2 = await ea.compte("ENSEIGNANT", "t2");
    a.e1 = await ea.compte("ELEVE", "e1", a.classe1);
    a.e2 = await ea.compte("ELEVE", "e2", a.classe2);
    a.cours1 = await ea.cours(a.classe1, a.m1, a.t1);
    await prisma.enseignement.create({ data: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
    await prisma.enseignement.create({ data: { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 } });
    a.ficheC1 = await ea.fiche(a.t1, a.m1, [a.classe1], "Pour la classe 1");
    a.ficheC2 = await ea.fiche(a.t1, a.m1, [a.classe2], "Pour la classe 2");
    a.brouillon = await ea.fiche(a.t1, a.m1, [a.classe1], "Brouillon", false);
    a.ficheM2 = await ea.fiche(a.t2, a.m2, [a.classe1], "D'un collègue");
    const eb = await ecole(B);
    const classeB = await eb.classe("7 B 1");
    const mB = await eb.matiere("M1");
    b.t = await eb.compte("ENSEIGNANT", "t");
    b.e = await eb.compte("ELEVE", "e", classeB);
    b.cours = await eb.cours(classeB, mB, b.t);
    b.fiche = await eb.fiche(b.t, mB, [classeB], "École B");
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("l'enseignant ne peut montrer que ses documents publiés, de la matière, proposés à la classe du cours", async () => {
    expect((await tb.tableauDeLEnseignant(A, a.t1, a.cours1))?.disponibles.map((f) => f.titre)).toEqual(["Pour la classe 1"]);
    for (const ficheId of [a.ficheC2, a.brouillon, a.ficheM2, b.fiche, "inconnu"]) expect(await tb.montrerFiche(A, a.t1, a.cours1, ficheId)).toEqual(introuvable);
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [B, a.t1]] as const) {
      expect(await tb.tableauDeLEnseignant(etablissementId, intrus, a.cours1)).toBeNull();
      expect(await tb.montrerFiche(etablissementId, intrus, a.cours1, a.ficheC1)).toEqual(introuvable);
      expect(await tb.tracerAuTableau(etablissementId, intrus, a.cours1, TRAIT)).toEqual(introuvable);
    }
    expect(await tb.tracerAuTableau(A, a.t1, a.cours1, TRAIT)).toEqual(introuvable); // aucun document montré
    expect(await tb.tableauPourLEleve(A, a.e1, a.cours1)).toEqual({ enCours: true, ficheId: null, titre: null, traits: [] });
  });

  it("il montre un document et trace ; les élèves de la classe du cours le lisent, personne d'autre", async () => {
    expect(await tb.montrerFiche(A, a.t1, a.cours1, a.ficheC1)).toEqual({ ok: true });
    expect(await tb.tracerAuTableau(A, a.t1, a.cours1, [...TRAIT, { p: 4, c: "rouge", pts: [1, 2, 3, 4] }, { p: 0, c: "inconnue", pts: [1, 2, 3, 4] }])).toEqual({ ok: true });
    expect(await tb.tableauPourLEleve(A, a.e1, a.cours1)).toEqual({ enCours: true, ficheId: a.ficheC1, titre: "Pour la classe 1", traits: TRAIT });
    expect((await tb.tableauDeLEnseignant(A, a.t1, a.cours1))?.traits).toEqual(TRAIT);
    expect(await tb.tableauPourLEleve(A, a.e2, a.cours1)).toBeNull(); // autre classe
    expect(await tb.tableauPourLEleve(A, b.e, a.cours1)).toBeNull();
    expect(await tb.tableauPourLEleve(B, b.e, a.cours1)).toBeNull();
    expect(await tb.tableauPourLEleve(A, a.t1, a.cours1)).toBeNull(); // pas un élève
  });

  it("changer de document vide le tableau ; un document repassé en brouillon n'est plus montré", async () => {
    await prisma.fiche.update({ where: { id: a.ficheC1 }, data: { publie: false } });
    expect(await tb.tableauPourLEleve(A, a.e1, a.cours1)).toEqual({ enCours: true, ficheId: null, titre: null, traits: [] });
    expect(await tb.tracerAuTableau(A, a.t1, a.cours1, TRAIT)).toEqual(introuvable);
    await prisma.fiche.update({ where: { id: a.ficheC1 }, data: { publie: true } });
    expect(await tb.montrerFiche(A, a.t1, a.cours1, a.ficheC1)).toEqual({ ok: true });
    expect((await tb.tableauPourLEleve(A, a.e1, a.cours1))?.traits).toEqual([]);
    expect(await tb.montrerFiche(A, a.t1, a.cours1, null)).toEqual({ ok: true });
    expect((await tb.tableauPourLEleve(A, a.e1, a.cours1))?.ficheId).toBeNull();
  });

  it("hors formule, ou cours terminé : plus rien ne s'écrit", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await tb.tableauDeLEnseignant(A, a.t1, a.cours1)).toBeNull();
    expect(await tb.montrerFiche(A, a.t1, a.cours1, a.ficheC1)).toEqual({ ok: false, erreur: "formule" });
    expect(await tb.tracerAuTableau(A, a.t1, a.cours1, TRAIT)).toEqual({ ok: false, erreur: "formule" });
    expect(await tb.tableauPourLEleve(A, a.e1, a.cours1)).toBeNull();
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect(await tb.montrerFiche(A, a.t1, a.cours1, a.ficheC1)).toEqual({ ok: true });
    await prisma.coursEnDirect.update({ where: { id: a.cours1 }, data: { fermeLe: new Date() } });
    expect(await tb.montrerFiche(A, a.t1, a.cours1, null)).toEqual({ ok: false, erreur: "termine" });
    expect(await tb.tracerAuTableau(A, a.t1, a.cours1, TRAIT)).toEqual({ ok: false, erreur: "termine" });
    expect(await tb.tableauPourLEleve(A, a.e1, a.cours1)).toEqual({ enCours: false, ficheId: null, titre: null, traits: [] });
  });
});
