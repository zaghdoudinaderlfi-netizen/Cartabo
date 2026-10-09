// Ressources par matière : formule, isolement entre établissements ET périmètre
// de chaque rôle, vérifiés sur la base de développement avec deux établissements
// jetables (supprimés à la fin). Sans DATABASE_URL (ou en production), ces
// tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("ressources par matière : formule, isolement et périmètre", () => {
  let r: typeof import("../lib/ressources");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-ressources-a-${suffixe}`;
  const B = `test-ressources-b-${suffixe}`;
  const jour = new Date();
  const dans = (jours: number) => new Date(jour.getTime() + jours * 24 * 3600 * 1000);

  // A : T1 enseigne M1 aux classes 1 et 2 ; T2 enseigne M2 à la classe 1.
  // e1 est en classe 1 (parent P1), e2 en classe 2, e3 sans classe.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", e3: "", p1: "", pourTous: "", pourClasse2: "" };
  const b = { classe: "", m: "", t: "", e: "", p: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const saisie = (matiereId: string, titre: string, classeIds: string[] = [], id: string | null = null) => ({ id, matiereId, titre, description: null, lien: "https://exemple.org/outil", classeIds });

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

  const titresDe = async (etablissementId: string, eleveId: string) => (await r.ressourcesDeLEleve(etablissementId, eleveId)).map((x) => x.titre).sort();

  beforeAll(async () => {
    r = await import("../lib/ressources");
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

  it("un enseignant propose une ressource à toutes ses classes de la matière, ou à celles qu'il coche", async () => {
    expect(await r.enregistrerRessource(A, a.t1, saisie(a.m1, "Pour tous"))).toEqual({ ok: true });
    expect(await r.enregistrerRessource(A, a.t1, saisie(a.m1, "Pour la classe 2", [a.classe2]))).toEqual({ ok: true });
    const liste = await r.listerRessourcesDeLEnseignant(A, a.t1, a.m1);
    expect(liste?.classes.map((c) => c.id)).toEqual([a.classe1, a.classe2]);
    const parTitre = Object.fromEntries(liste!.ressources.map((x) => [x.titre, x]));
    expect(parTitre["Pour tous"].classeIds.sort()).toEqual([a.classe1, a.classe2].sort());
    expect(parTitre["Pour la classe 2"].classeIds).toEqual([a.classe2]);
    a.pourTous = parTitre["Pour tous"].id;
    a.pourClasse2 = parTitre["Pour la classe 2"].id;
  });

  it("un enseignant n'écrit ni pour une matière ou une classe qui ne sont pas les siennes, ni dans une autre école", async () => {
    expect(await r.enregistrerRessource(A, a.t1, saisie(a.m2, "Matière d'un collègue"))).toEqual(introuvable);
    expect(await r.enregistrerRessource(A, a.t2, saisie(a.m2, "Classe où il n'enseigne pas", [a.classe2]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await r.enregistrerRessource(A, a.t1, saisie(a.m1, "Classe d'une autre école", [b.classe]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await r.enregistrerRessource(A, a.t1, saisie(b.m, "Matière d'une autre école"))).toEqual(introuvable);
    expect(await r.enregistrerRessource(B, a.t1, saisie(a.m1, "Au nom d'une autre école"))).toEqual(introuvable);
    expect(await prisma.ressource.count({ where: { etablissementId: { in: [A, B] } } })).toBe(2);
  });

  it("un enseignant ne voit, ne modifie et ne supprime que ses propres ressources", async () => {
    expect(await r.listerRessourcesDeLEnseignant(A, a.t2, a.m1)).toBeNull(); // il n'enseigne pas M1
    expect((await r.listerRessourcesDeLEnseignant(A, a.t2, a.m2))?.ressources).toEqual([]);
    expect(await r.listerRessourcesDeLEnseignant(B, a.t1, a.m1)).toBeNull();
    expect(await r.listerRessourcesDeLEnseignant(B, b.t, a.m1)).toBeNull();
    expect(await r.enregistrerRessource(A, a.t2, saisie(a.m2, "Détournée", [], a.pourTous))).toEqual(introuvable);
    expect(await r.supprimerRessource(A, a.t2, a.pourTous)).toEqual(introuvable);
    expect(await r.supprimerRessource(B, b.t, a.pourTous)).toEqual(introuvable);
    expect(await r.supprimerRessource(B, a.t1, a.pourTous)).toEqual(introuvable);
    expect(await r.enregistrerRessource(A, a.t1, saisie(a.m1, "Pour tous, corrigée", [], a.pourTous))).toEqual({ ok: true });
    expect((await r.listerRessourcesDeLEnseignant(A, a.t1, a.m1))?.ressources.map((x) => x.titre).sort()).toEqual(["Pour la classe 2", "Pour tous, corrigée"]);
  });

  it("l'élève ne lit que les ressources de sa classe, le parent que celles des élèves qui lui sont liés", async () => {
    expect(await titresDe(A, a.e1)).toEqual(["Pour tous, corrigée"]);
    expect(await titresDe(A, a.e2)).toEqual(["Pour la classe 2", "Pour tous, corrigée"]);
    expect(await titresDe(A, a.e3)).toEqual([]); // sans classe
    expect(await titresDe(B, b.e)).toEqual([]); // autre école
    expect(await titresDe(B, a.e1)).toEqual([]); // au nom d'une autre école
    expect(await titresDe(A, a.t1)).toEqual([]); // pas un élève
    const p1 = await r.ressourcesDesEnfants(A, a.p1);
    expect(p1.map((g) => [g.eleve.id, g.ressources.map((x) => x.titre)])).toEqual([[a.e1, ["Pour tous, corrigée"]]]);
    expect((await r.ressourcesDesEnfants(B, b.p)).flatMap((g) => g.ressources)).toEqual([]);
    expect(await r.ressourcesDesEnfants(B, a.p1)).toEqual([]);
  });

  it("une ressource disparaît chez l'élève si l'enseignant est suspendu ou n'enseigne plus la matière à sa classe", async () => {
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "SUSPENDU" } });
    expect(await titresDe(A, a.e2)).toEqual([]);
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "ACTIF" } });
    await prisma.enseignement.deleteMany({ where: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
    expect(await titresDe(A, a.e2)).toEqual([]);
    expect(await titresDe(A, a.e1)).toEqual(["Pour tous, corrigée"]);
    await prisma.enseignement.create({ data: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
  });

  it("sans la formule « gestion + outils avancés », rien n'est lu ni écrit ; rien n'est effacé", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    const horsFormule = { ok: false, erreur: "formule" };
    expect(await r.listerRessourcesDeLEnseignant(A, a.t1, a.m1)).toBeNull();
    expect(await r.enregistrerRessource(A, a.t1, saisie(a.m1, "Hors formule"))).toEqual(horsFormule);
    expect(await r.supprimerRessource(A, a.t1, a.pourTous)).toEqual(horsFormule);
    expect(await titresDe(A, a.e2)).toEqual([]);
    expect((await r.ressourcesDesEnfants(A, a.p1)).flatMap((g) => g.ressources)).toEqual([]);
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect(await titresDe(A, a.e2)).toEqual(["Pour la classe 2", "Pour tous, corrigée"]);
    expect(await r.supprimerRessource(A, a.t1, a.pourClasse2)).toEqual({ ok: true });
    expect(await titresDe(A, a.e2)).toEqual(["Pour tous, corrigée"]);
  });
});
