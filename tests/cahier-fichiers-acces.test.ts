// Pièces jointes du cahier de textes : qui joint, qui retire, qui télécharge.
// Vérifié sur la base de développement avec deux établissements jetables ; le
// stockage est simulé.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

const stockage = { tailles: new Map<string, number>(), retires: [] as string[] };
vi.mock("../lib/cours-stockage", () => ({
  BUCKET_COURS: "test",
  retirerDuStockage: async (chemins: string[]) => void stockage.retires.push(...chemins),
  adresseDEnvoi: async (chemin: string) => `https://stockage.test/envoi/${chemin}`,
  tailleDansLeStockage: async (chemin: string) => stockage.tailles.get(chemin) ?? null,
  adressesDeLecture: async (chemins: string[]) => chemins.map((c) => `https://stockage.test/lecture/${c}?token=abc`),
}));

describe.skipIf(!baseDisponible)("pièces jointes du cahier de textes : périmètre de chaque rôle", () => {
  let f: typeof import("../lib/cahier-fichiers");
  let cahier: typeof import("../lib/cahier");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-pj-a-${suffixe}`;
  const B = `test-pj-b-${suffixe}`;
  const dans = (jours: number) => new Date(Date.now() + jours * 24 * 3600 * 1000);
  const jour = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()));
  // A (formule « gestion » simple) : T1 enseigne M1 à la classe 1, T2 enseigne M2 à la classe 1 et M1 à la classe 2.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", p1: "", p2: "", direction: "", vie: "", seance: "", fichier: "", chemin: "" };
  const b = { t: "", e: "", direction: "", seance: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const PDF = { nom: "Énoncé n° 1.pdf", extension: "pdf", type: "application/pdf", taille: 2000 };
  const role = (id: string, r: "ENSEIGNANT" | "ELEVE" | "PARENT" | "DIRECTION" | "VIE_SCOLAIRE") => ({ id, role: r });

  async function ecole(id: string) {
    await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule: "GESTION" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: id, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: id, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    return {
      classe: async (nom: string) => (await prisma.classe.create({ data: { etablissementId: id, anneeScolaireId: annee.id, niveauId: niveau.id, nom } })).id,
      matiere: async (code: string) => (await prisma.matiere.create({ data: { etablissementId: id, code, nom: code, nomAr: code } })).id,
      compte: async (r: "ENSEIGNANT" | "ELEVE" | "PARENT" | "DIRECTION" | "VIE_SCOLAIRE", nom: string, classeId: string | null = null) => (await prisma.user.create({ data: { etablissementId: id, role: r, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${id}`, classeId } })).id,
    };
  }

  beforeAll(async () => {
    f = await import("../lib/cahier-fichiers");
    cahier = await import("../lib/cahier");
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
    a.p1 = await ea.compte("PARENT", "p1");
    a.p2 = await ea.compte("PARENT", "p2");
    a.direction = await ea.compte("DIRECTION", "d");
    a.vie = await ea.compte("VIE_SCOLAIRE", "v");
    await prisma.enseignement.createMany({ data: [{ classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 }, { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 }, { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t2 }] });
    await prisma.lienParentEleve.createMany({ data: [{ parentId: a.p1, eleveId: a.e1 }, { parentId: a.p2, eleveId: a.e2 }] });
    a.seance = (await prisma.seance.create({ data: { etablissementId: A, classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1, date: jour, contenu: "Séance" } })).id;
    const eb = await ecole(B);
    const classeB = await eb.classe("7 B 1");
    const mB = await eb.matiere("M1");
    b.t = await eb.compte("ENSEIGNANT", "t");
    b.e = await eb.compte("ELEVE", "e", classeB);
    b.direction = await eb.compte("DIRECTION", "d");
    await prisma.enseignement.create({ data: { classeId: classeB, matiereId: mB, enseignantId: b.t } });
    b.seance = (await prisma.seance.create({ data: { etablissementId: B, classeId: classeB, matiereId: mB, enseignantId: b.t, date: jour, contenu: "Séance B" } })).id;
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("seul l'enseignant de ce cours joint une pièce à la séance, dans son dossier, après relecture du stockage", async () => {
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [B, a.t1], [A, a.e1], [A, a.direction]] as const) {
      expect(await f.preparerEnvoiSeance(etablissementId, intrus, a.seance, PDF)).toEqual(introuvable);
      expect(await f.enregistrerFichierSeance(etablissementId, intrus, a.seance, `${A}/cahier/${a.seance}/123e4567-e89b-42d3-a456-426614174000.pdf`, "x.pdf")).toEqual(introuvable);
    }
    const prepare = await f.preparerEnvoiSeance(A, a.t1, a.seance, PDF);
    if (!prepare.ok) throw new Error(prepare.erreur);
    a.chemin = prepare.chemin;
    expect(a.chemin).toMatch(new RegExp(`^${A}/cahier/${a.seance}/[0-9a-f-]{36}\\.pdf$`));
    expect(await f.enregistrerFichierSeance(A, a.t1, a.seance, a.chemin, PDF.nom)).toEqual(introuvable); // rien dans le stockage
    for (const chemin of [`${A}/cahier/${b.seance}/123e4567-e89b-42d3-a456-426614174000.pdf`, `${B}/cahier/${a.seance}/123e4567-e89b-42d3-a456-426614174000.pdf`, `${A}/cahier/${a.seance}/../x.pdf`, `${A}/cahier/${a.seance}/123e4567-e89b-42d3-a456-426614174000.html`, 12]) {
      expect(await f.enregistrerFichierSeance(A, a.t1, a.seance, chemin, "x.pdf")).toEqual({ ok: false, erreur: "formulaire" });
    }
    stockage.tailles.set(a.chemin, 50_000_000);
    expect(await f.enregistrerFichierSeance(A, a.t1, a.seance, a.chemin, PDF.nom)).toEqual({ ok: false, erreur: "fichierTaille" });
    expect(stockage.retires).toContain(a.chemin);
    stockage.tailles.set(a.chemin, 2000);
    expect(await f.enregistrerFichierSeance(A, a.t1, a.seance, a.chemin, PDF.nom)).toEqual({ ok: true });
    expect(await f.enregistrerFichierSeance(A, a.t1, a.seance, a.chemin, PDF.nom)).toEqual({ ok: false, erreur: "formulaire" }); // déjà enregistré
    a.fichier = (await prisma.fichierSeance.findFirstOrThrow({ where: { seanceId: a.seance } })).id;
  });

  it("le cahier montre la pièce jointe, sans son chemin dans le stockage", async () => {
    const lu = await cahier.lireCahierDeLEleve(A, a.e1);
    expect(lu?.seances[0].fichiers).toEqual([{ id: a.fichier, nom: PDF.nom, type: "application/pdf", taille: 2000 }]);
    expect(JSON.stringify(lu)).not.toContain(a.chemin);
  });

  it("téléchargent : l'enseignant du cours, l'élève de la classe, son parent, la direction ; personne d'autre", async () => {
    for (const compte of [role(a.t1, "ENSEIGNANT"), role(a.e1, "ELEVE"), role(a.p1, "PARENT"), role(a.direction, "DIRECTION")]) {
      const adresse = await f.adresseDeLaPieceJointe(A, compte, a.fichier);
      expect(adresse).toContain(`/lecture/${a.chemin}?token=abc&download=`);
      expect(new URL(adresse as string).searchParams.get("download")).toBe(PDF.nom);
    }
    for (const [etablissementId, compte] of [
      [A, role(a.t2, "ENSEIGNANT")], // enseigne une autre matière à cette classe, et cette matière à une autre classe
      [A, role(a.e2, "ELEVE")],
      [A, role(a.p2, "PARENT")],
      [A, role(a.vie, "VIE_SCOLAIRE")],
      [A, role(b.e, "ELEVE")],
      [A, role(b.direction, "DIRECTION")],
      [B, role(b.direction, "DIRECTION")],
      [B, role(a.e1, "ELEVE")],
      [A, role(a.e1, "DIRECTION")], // rôle annoncé qui n'est pas celui du compte
    ] as const) {
      expect(await f.adresseDeLaPieceJointe(etablissementId, compte, a.fichier)).toBeNull();
    }
  });

  it("au plus cinq pièces par séance ; retirer une pièce, puis supprimer la séance, vide le stockage", async () => {
    for (let i = 1; i < f.FICHIERS_MAX_SEANCE; i++) {
      const p = await f.preparerEnvoiSeance(A, a.t1, a.seance, PDF);
      if (!p.ok) throw new Error(p.erreur);
      stockage.tailles.set(p.chemin, 1000);
      expect(await f.enregistrerFichierSeance(A, a.t1, a.seance, p.chemin, `Pièce ${i}.pdf`)).toEqual({ ok: true });
    }
    expect(await f.preparerEnvoiSeance(A, a.t1, a.seance, PDF)).toEqual({ ok: false, erreur: "fichierTrop" });

    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [A, a.e1]] as const) expect(await f.supprimerFichierSeance(etablissementId, intrus, a.fichier)).toEqual(introuvable);
    stockage.retires.length = 0;
    expect(await f.supprimerFichierSeance(A, a.t1, a.fichier)).toEqual({ ok: true });
    expect(stockage.retires).toEqual([a.chemin]);
    expect(await f.adresseDeLaPieceJointe(A, role(a.e1, "ELEVE"), a.fichier)).toBeNull();

    stockage.retires.length = 0;
    expect(await cahier.supprimerSeance(A, a.t1, a.seance)).toEqual({ ok: true });
    expect(stockage.retires).toHaveLength(f.FICHIERS_MAX_SEANCE - 1);
    expect(await prisma.fichierSeance.count({ where: { etablissementId: A } })).toBe(0);
  });
});
