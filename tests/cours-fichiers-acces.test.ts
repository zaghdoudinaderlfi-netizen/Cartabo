// Fichiers des leçons : qui peut joindre, retirer et télécharger. Vérifié sur la
// base de développement avec deux établissements jetables (supprimés à la fin).
// Le stockage lui-même n'est pas sollicité ici : les fichiers sont des lignes
// créées directement en base. Sans DATABASE_URL (ou en production), ces tests
// sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

// Le stockage n'est pas joignable depuis les tests : retirer un fichier ne fait rien.
vi.mock("../lib/cours-stockage", () => ({ BUCKET_COURS: "test", retirerDuStockage: async () => {} }));

describe.skipIf(!baseDisponible)("fichiers des leçons : périmètre de chaque rôle", () => {
  let f: typeof import("../lib/cours-fichiers");
  let c: typeof import("../lib/cours");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-fichiers-a-${suffixe}`;
  const B = `test-fichiers-b-${suffixe}`;
  const jour = new Date();
  const dans = (jours: number) => new Date(jour.getTime() + jours * 24 * 3600 * 1000);

  // A : T1 enseigne M1 aux classes 1 et 2, T2 enseigne M2 à la classe 1. e1 en classe 1 (parent P1), e2 en classe 2.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", p1: "", direction: "", publiee: "", brouillon: "", classe2Seule: "", fPubliee: "", fBrouillon: "", fClasse2: "" };
  const b = { classe: "", m: "", t: "", e: "", p: "", lecon: "", fichier: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const role = (id: string, r: "ENSEIGNANT" | "ELEVE" | "PARENT" | "DIRECTION" | "VIE_SCOLAIRE") => ({ id, role: r });

  async function compte(etablissementId: string, r: "ENSEIGNANT" | "ELEVE" | "PARENT" | "DIRECTION", nom: string, classeId: string | null = null) {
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
  async function lecon(etablissementId: string, enseignantId: string, matiereId: string, classeIds: string[], titre: string, publiee: boolean) {
    await c.enregistrerChapitre(etablissementId, enseignantId, { id: null, matiereId, titre: `Chapitre de ${titre}`, classeIds });
    const chapitre = await prisma.chapitre.findFirstOrThrow({ where: { etablissementId, titre: `Chapitre de ${titre}` } });
    const resultat = await c.enregistrerLecon(etablissementId, enseignantId, { id: null, chapitreId: chapitre.id, titre, contenu: "", lien: null, video: null, publiee });
    if (!resultat.ok) throw new Error(resultat.erreur);
    return resultat.leconId;
  }
  const fichier = async (etablissementId: string, leconId: string, nom: string) =>
    (await prisma.fichierLecon.create({ data: { etablissementId, leconId, nom, chemin: `${etablissementId}/${leconId}/${crypto.randomUUID()}.pdf`, type: "application/pdf", taille: 1000 } })).id;

  beforeAll(async () => {
    f = await import("../lib/cours-fichiers");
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
    a.p1 = await compte(A, "PARENT", "p1-a");
    a.direction = await compte(A, "DIRECTION", "d-a");
    await prisma.enseignement.createMany({
      data: [
        { classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 },
        { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 },
      ],
    });
    await prisma.lienParentEleve.create({ data: { parentId: a.p1, eleveId: a.e1 } });
    a.publiee = await lecon(A, a.t1, a.m1, [], "Publiée", true);
    a.brouillon = await lecon(A, a.t1, a.m1, [], "Brouillon", false);
    a.classe2Seule = await lecon(A, a.t1, a.m1, [a.classe2], "Classe 2", true);
    a.fPubliee = await fichier(A, a.publiee, "publiee.pdf");
    a.fBrouillon = await fichier(A, a.brouillon, "brouillon.pdf");
    a.fClasse2 = await fichier(A, a.classe2Seule, "classe2.pdf");

    const sb = await structure(B);
    b.classe = await sb.classe("7 B 1");
    b.m = await sb.matiere("M1");
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    b.p = await compte(B, "PARENT", "p-b");
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
    await prisma.lienParentEleve.create({ data: { parentId: b.p, eleveId: b.e } });
    b.lecon = await lecon(B, b.t, b.m, [], "Leçon de B", true);
    b.fichier = await fichier(B, b.lecon, "b.pdf");
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("la leçon montre ses fichiers à son enseignant, et à l'élève et au parent qui peuvent la lire", async () => {
    expect((await c.leconDeLEnseignant(A, a.t1, a.publiee))?.fichiers.map((x) => x.nom)).toEqual(["publiee.pdf"]);
    expect((await c.leconPourLEleve(A, a.e1, a.publiee))?.fichiers.map((x) => x.nom)).toEqual(["publiee.pdf"]);
    expect((await c.leconPourLeParent(A, a.p1, a.publiee))?.fichiers.map((x) => x.nom)).toEqual(["publiee.pdf"]);
    // Ni le chemin dans le stockage ni l'établissement ne partent vers le navigateur.
    expect(Object.keys((await c.leconPourLEleve(A, a.e1, a.publiee))!.fichiers[0]).sort()).toEqual(["id", "nom", "taille", "type"]);
  });

  it("un fichier ne se télécharge que par son enseignant, ou par l'élève et le parent qui peuvent lire la leçon", async () => {
    const lit = async (etablissementId: string, compteLu: { id: string; role: "ENSEIGNANT" | "ELEVE" | "PARENT" | "DIRECTION" | "VIE_SCOLAIRE" }, fichierId: string) => (await f.fichierPour(etablissementId, compteLu, fichierId))?.nom ?? null;
    expect(await lit(A, role(a.t1, "ENSEIGNANT"), a.fPubliee)).toBe("publiee.pdf");
    expect(await lit(A, role(a.t1, "ENSEIGNANT"), a.fBrouillon)).toBe("brouillon.pdf"); // son brouillon
    expect(await lit(A, role(a.e1, "ELEVE"), a.fPubliee)).toBe("publiee.pdf");
    expect(await lit(A, role(a.p1, "PARENT"), a.fPubliee)).toBe("publiee.pdf");
    expect(await lit(A, role(a.e2, "ELEVE"), a.fClasse2)).toBe("classe2.pdf");

    expect(await lit(A, role(a.e1, "ELEVE"), a.fBrouillon)).toBeNull(); // brouillon
    expect(await lit(A, role(a.p1, "PARENT"), a.fBrouillon)).toBeNull();
    expect(await lit(A, role(a.e1, "ELEVE"), a.fClasse2)).toBeNull(); // autre classe
    expect(await lit(A, role(a.p1, "PARENT"), a.fClasse2)).toBeNull();
    expect(await lit(A, role(a.t2, "ENSEIGNANT"), a.fPubliee)).toBeNull(); // collègue
    expect(await lit(A, role(a.direction, "DIRECTION"), a.fPubliee)).toBeNull(); // la direction n'a pas (encore) accès aux cours
    expect(await lit(A, role(a.e1, "ELEVE"), b.fichier)).toBeNull(); // autre école
    expect(await lit(B, role(b.e, "ELEVE"), a.fPubliee)).toBeNull();
    expect(await lit(B, role(b.t, "ENSEIGNANT"), a.fPubliee)).toBeNull();
    expect(await lit(B, role(a.t1, "ENSEIGNANT"), a.fPubliee)).toBeNull(); // au nom d'une autre école
    expect(await lit(B, role(a.e1, "ELEVE"), a.fPubliee)).toBeNull();
    // Un élève qui se dirait enseignant n'y gagne rien : le fichier n'est pas à lui.
    expect(await lit(A, role(a.e1, "ENSEIGNANT"), a.fBrouillon)).toBeNull();
    expect(await lit(A, role(a.t1, "ENSEIGNANT"), "inconnu")).toBeNull();
  });

  it("un enseignant ne joint un fichier qu'à ses propres leçons, dix au plus, et jamais hors du dossier de la leçon", async () => {
    expect(await f.peutJoindre(A, a.t1, a.publiee)).toEqual({ ok: true });
    expect(await f.peutJoindre(A, a.t2, a.publiee)).toEqual(introuvable);
    expect(await f.peutJoindre(B, b.t, a.publiee)).toEqual(introuvable);
    expect(await f.peutJoindre(B, a.t1, a.publiee)).toEqual(introuvable);
    expect(await f.peutJoindre(A, a.e1, a.publiee)).toEqual(introuvable);
    const uuid = crypto.randomUUID();
    // Le chemin d'une autre leçon, d'une autre école, ou déjà enregistré : refusé avant toute lecture du stockage.
    expect(await f.enregistrerFichier(A, a.t1, a.publiee, `${A}/${a.brouillon}/${uuid}.pdf`, "x.pdf")).toEqual({ ok: false, erreur: "formulaire" });
    expect(await f.enregistrerFichier(A, a.t1, a.publiee, `${B}/${b.lecon}/${uuid}.pdf`, "x.pdf")).toEqual({ ok: false, erreur: "formulaire" });
    const dejaLa = (await prisma.fichierLecon.findUniqueOrThrow({ where: { id: a.fPubliee } })).chemin;
    expect(await f.enregistrerFichier(A, a.t1, a.publiee, dejaLa, "x.pdf")).toEqual({ ok: false, erreur: "formulaire" });
    expect(await f.enregistrerFichier(A, a.t2, a.publiee, `${A}/${a.publiee}/${uuid}.pdf`, "x.pdf")).toEqual(introuvable);

    for (let i = 0; i < 9; i++) await fichier(A, a.brouillon, `plein-${i}.pdf`);
    expect(await f.peutJoindre(A, a.t1, a.brouillon)).toEqual({ ok: false, erreur: "fichierTrop" });
  });

  it("seul l'enseignant de la leçon retire un fichier ; supprimer la leçon emporte ses fichiers", async () => {
    expect(await f.supprimerFichier(A, a.t2, a.fPubliee)).toEqual(introuvable);
    expect(await f.supprimerFichier(B, b.t, a.fPubliee)).toEqual(introuvable);
    expect(await f.supprimerFichier(B, a.t1, a.fPubliee)).toEqual(introuvable);
    expect(await f.supprimerFichier(A, a.t1, b.fichier)).toEqual(introuvable);
    expect(await f.supprimerFichier(A, a.t1, a.fPubliee)).toEqual({ ok: true });
    expect((await c.leconPourLEleve(A, a.e1, a.publiee))?.fichiers).toEqual([]);
    expect(await c.supprimerLecon(A, a.t1, a.brouillon)).toEqual({ ok: true });
    expect(await prisma.fichierLecon.count({ where: { etablissementId: A } })).toBe(1); // celui de la classe 2
    expect(await prisma.fichierLecon.count({ where: { etablissementId: B } })).toBe(1);
  });

  it("sans la formule « gestion + outils avancés », aucun fichier n'est joint, retiré ni téléchargé", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await f.peutJoindre(A, a.t1, a.classe2Seule)).toEqual({ ok: false, erreur: "formule" });
    expect(await f.supprimerFichier(A, a.t1, a.fClasse2)).toEqual({ ok: false, erreur: "formule" });
    expect(await f.fichierPour(A, role(a.t1, "ENSEIGNANT"), a.fClasse2)).toBeNull();
    expect(await f.fichierPour(A, role(a.e2, "ELEVE"), a.fClasse2)).toBeNull();
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect((await f.fichierPour(A, role(a.e2, "ELEVE"), a.fClasse2))?.nom).toBe("classe2.pdf");
  });
});
