// Casier : qui ouvre, qui dépose, qui télécharge. Vérifié sur la base de
// développement avec deux établissements jetables ; le stockage est simulé.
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

describe.skipIf(!baseDisponible)("casier : périmètre de chaque rôle", () => {
  let c: typeof import("../lib/casier");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-casier-a-${suffixe}`;
  const B = `test-casier-b-${suffixe}`;
  const dans = (jours: number) => new Date(Date.now() + jours * 24 * 3600 * 1000);
  // A : T1 enseigne M1 aux classes 1 et 2, T2 enseigne M2 à la classe 1. e1 et e1bis en classe 1, e2 en classe 2.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e1bis: "", e2: "", p1: "", p2: "", direction: "", tous: "", classe2Seule: "", fichier: "", chemin: "", depot: "" };
  const b = { classe: "", m: "", t: "", e: "", casier: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const PDF = { nom: "Mon exposé.pdf", extension: "pdf", type: "application/pdf", taille: 2000 };
  const role = (id: string, r: "ENSEIGNANT" | "ELEVE" | "PARENT" | "DIRECTION") => ({ id, role: r });
  const saisie = (matiereId: string, titre: string, classeIds: string[] = [], id: string | null = null) => ({ id, matiereId, titre, consigne: "", pourLe: null, classeIds });

  async function ecole(id: string) {
    await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: id, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: id, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    return {
      classe: async (nom: string) => (await prisma.classe.create({ data: { etablissementId: id, anneeScolaireId: annee.id, niveauId: niveau.id, nom } })).id,
      matiere: async (code: string) => (await prisma.matiere.create({ data: { etablissementId: id, code, nom: code, nomAr: code } })).id,
      compte: async (r: "ENSEIGNANT" | "ELEVE" | "PARENT" | "DIRECTION", nom: string, classeId: string | null = null) => (await prisma.user.create({ data: { etablissementId: id, role: r, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${id}`, classeId } })).id,
    };
  }
  async function ouvrir(etablissementId: string, enseignantId: string, s: ReturnType<typeof saisie>) {
    const r = await c.enregistrerCasier(etablissementId, enseignantId, s);
    if (!r.ok) throw new Error(r.erreur);
    return r.casierId;
  }
  async function deposer(etablissementId: string, eleveId: string, casierId: string, nom = PDF.nom) {
    const p = await c.preparerDepot(etablissementId, eleveId, casierId, PDF);
    if (!p.ok) throw new Error(p.erreur);
    stockage.tailles.set(p.chemin, 2000);
    expect(await c.enregistrerFichierDepot(etablissementId, eleveId, casierId, p.chemin, nom)).toEqual({ ok: true });
    return p.chemin;
  }
  const titresPour = async (etablissementId: string, eleveId: string) => (await c.casiersDeLEleve(etablissementId, eleveId)).map((x) => x.titre).sort();

  beforeAll(async () => {
    c = await import("../lib/casier");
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
    a.p1 = await ea.compte("PARENT", "p1");
    a.p2 = await ea.compte("PARENT", "p2");
    a.direction = await ea.compte("DIRECTION", "d");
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

  it("un enseignant ouvre un casier pour ses classes de la matière ; jamais pour un autre ni une autre école", async () => {
    a.tous = await ouvrir(A, a.t1, saisie(a.m1, "Pour tous"));
    a.classe2Seule = await ouvrir(A, a.t1, saisie(a.m1, "Pour la classe 2", [a.classe2]));
    b.casier = await ouvrir(B, b.t, saisie(b.m, "École B"));
    expect(await c.enregistrerCasier(A, a.t1, saisie(a.m2, "Matière d'un collègue"))).toEqual(introuvable);
    expect(await c.enregistrerCasier(A, a.t2, saisie(a.m2, "Classe où il n'enseigne pas", [a.classe2]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await c.enregistrerCasier(A, a.t1, saisie(a.m1, "Classe d'une autre école", [b.classe]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await c.enregistrerCasier(B, a.t1, saisie(a.m1, "Au nom d'une autre école"))).toEqual(introuvable);
    expect(await c.enregistrerCasier(A, a.t2, saisie(a.m2, "Détourné", [], a.tous))).toEqual(introuvable);
    expect(await prisma.casier.count({ where: { etablissementId: { in: [A, B] } } })).toBe(3);
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [B, a.t1]] as const) {
      expect(await c.depotsDuCasier(etablissementId, intrus, a.tous)).toBeNull();
      expect(await c.ouvrirCasier(etablissementId, intrus, a.tous, false)).toEqual(introuvable);
      expect(await c.supprimerCasier(etablissementId, intrus, a.tous)).toEqual(introuvable);
    }
    expect(await c.casiersDeLEnseignant(A, a.t2, a.m1)).toBeNull();
  });

  it("l'élève ne voit que les casiers de sa classe et ne dépose que dans son propre dossier", async () => {
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
    expect(await titresPour(A, a.e2)).toEqual(["Pour la classe 2", "Pour tous"]);
    expect(await titresPour(B, a.e1)).toEqual([]);
    expect(await titresPour(A, a.t1)).toEqual([]);
    for (const [etablissementId, eleveId, casierId] of [[A, a.e1, a.classe2Seule], [A, a.e1, b.casier], [B, b.e, a.tous], [B, a.e1, a.tous], [A, a.t1, a.tous], [A, a.p1, a.tous]] as const) {
      expect(await c.casierPourLEleve(etablissementId, eleveId, casierId)).toBeNull();
      expect(await c.preparerDepot(etablissementId, eleveId, casierId, PDF)).toEqual(introuvable);
      expect(await c.enregistrerMessage(etablissementId, eleveId, casierId, "x")).toEqual(introuvable);
    }
    const p = await c.preparerDepot(A, a.e1, a.tous, PDF);
    if (!p.ok) throw new Error(p.erreur);
    a.chemin = p.chemin;
    expect(a.chemin.startsWith(`${A}/casier/${a.tous}/${a.e1}/`)).toBe(true);
    expect(await c.enregistrerFichierDepot(A, a.e1, a.tous, a.chemin, PDF.nom)).toEqual(introuvable); // rien dans le stockage
    stockage.tailles.set(a.chemin, 2000);
    // Le chemin d'un camarade, d'un autre casier, ou mal formé : refusé.
    expect(await c.enregistrerFichierDepot(A, a.e1bis, a.tous, a.chemin, PDF.nom)).toEqual({ ok: false, erreur: "formulaire" });
    expect(await c.enregistrerFichierDepot(A, a.e2, a.classe2Seule, a.chemin, PDF.nom)).toEqual({ ok: false, erreur: "formulaire" });
    expect(await c.enregistrerFichierDepot(A, a.e1, a.tous, `${a.chemin}.exe`, PDF.nom)).toEqual({ ok: false, erreur: "formulaire" });
    expect(await c.enregistrerFichierDepot(A, a.e1, a.tous, a.chemin, PDF.nom)).toEqual({ ok: true });
    expect(await c.enregistrerFichierDepot(A, a.e1, a.tous, a.chemin, PDF.nom)).toEqual({ ok: false, erreur: "formulaire" }); // déjà enregistré
    expect(await c.enregistrerMessage(A, a.e1, a.tous, "Voici mon travail.")).toEqual({ ok: true });
    const lu = await c.casierPourLEleve(A, a.e1, a.tous);
    expect(lu).toMatchObject({ message: "Voici mon travail.", enRetard: false, fichiers: [{ nom: PDF.nom, taille: 2000 }] });
    expect(JSON.stringify(lu)).not.toContain(a.chemin);
    a.fichier = lu!.fichiers[0].id;
    expect((await c.casiersDeLEleve(A, a.e1))[0]).toMatchObject({ fichiers: 1, commente: false });
    // Un camarade ne voit pas ce dépôt.
    expect((await c.casierPourLEleve(A, a.e1bis, a.tous))?.fichiers).toEqual([]);
  });

  it("l'enseignant voit les dépôts de ses classes et laisse un mot ; téléchargent : l'élève, son enseignant, son parent", async () => {
    const vue = await c.depotsDuCasier(A, a.t1, a.tous);
    expect(vue?.classes.map((cl) => [cl.id, cl.eleves.map((e) => [e.eleve.id, e.depot?.fichiers.length ?? 0, e.depot?.message ?? null])])).toEqual([
      [a.classe1, [[a.e1, 1, "Voici mon travail."], [a.e1bis, 0, null]]],
      [a.classe2, [[a.e2, 0, null]]],
    ]);
    a.depot = vue!.classes[0].eleves[0].depot!.id;
    expect(JSON.stringify(vue)).not.toContain(a.chemin);
    expect((await c.casiersDeLEnseignant(A, a.t1, a.m1))?.casiers.map((x) => [x.titre, x.depots]).sort()).toEqual([["Pour la classe 2", 0], ["Pour tous", 1]]);
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t]] as const) expect(await c.commenterDepot(etablissementId, intrus, a.depot, "x")).toEqual(introuvable);
    expect(await c.commenterDepot(A, a.t1, a.depot, "Bon travail.")).toEqual({ ok: true });
    expect(await c.casierPourLEleve(A, a.e1, a.tous)).toMatchObject({ commentaire: "Bon travail." });

    for (const compte of [role(a.e1, "ELEVE"), role(a.t1, "ENSEIGNANT"), role(a.p1, "PARENT")]) {
      const adresse = await c.adresseDuFichierDepose(A, compte, a.fichier);
      expect(adresse).toContain(`/lecture/${a.chemin}?token=abc&download=`);
    }
    for (const [etablissementId, compte] of [[A, role(a.e1bis, "ELEVE")], [A, role(a.e2, "ELEVE")], [A, role(a.t2, "ENSEIGNANT")], [A, role(a.p2, "PARENT")], [A, role(a.direction, "DIRECTION")], [A, role(b.e, "ELEVE")], [B, role(b.t, "ENSEIGNANT")], [B, role(a.e1, "ELEVE")], [A, role(a.e1, "ENSEIGNANT")]] as const) {
      expect(await c.adresseDuFichierDepose(etablissementId, compte, a.fichier)).toBeNull();
    }
  });

  it("cinq fichiers au plus ; un élève ne retire que les siens ; un casier fermé n'accepte plus rien", async () => {
    for (let i = 1; i < 5; i++) await deposer(A, a.e1, a.tous, `Suite ${i}.pdf`);
    expect(await c.preparerDepot(A, a.e1, a.tous, PDF)).toEqual({ ok: false, erreur: "fichierTrop" });
    for (const [etablissementId, intrus] of [[A, a.e1bis], [A, a.e2], [B, b.e], [A, a.t1]] as const) expect(await c.supprimerFichierDepot(etablissementId, intrus, a.fichier)).toEqual(introuvable);

    expect(await c.ouvrirCasier(A, a.t1, a.tous, false)).toEqual({ ok: true });
    const ferme = { ok: false, erreur: "ferme" };
    expect(await c.preparerDepot(A, a.e1bis, a.tous, PDF)).toEqual(ferme);
    expect(await c.supprimerFichierDepot(A, a.e1, a.fichier)).toEqual(ferme);
    expect(await c.enregistrerMessage(A, a.e1, a.tous, "Trop tard")).toEqual(ferme);
    expect((await c.casierPourLEleve(A, a.e1, a.tous))?.fichiers).toHaveLength(5); // toujours lisible
    expect(await c.adresseDuFichierDepose(A, role(a.e1, "ELEVE"), a.fichier)).toContain("/lecture/");
    expect(await c.ouvrirCasier(A, a.t1, a.tous, true)).toEqual({ ok: true });

    stockage.retires.length = 0;
    expect(await c.supprimerFichierDepot(A, a.e1, a.fichier)).toEqual({ ok: true });
    expect(stockage.retires).toEqual([a.chemin]);
    expect(await c.adresseDuFichierDepose(A, role(a.t1, "ENSEIGNANT"), a.fichier)).toBeNull();
  });

  it("un dépôt après la date limite est signalé en retard", async () => {
    await prisma.casier.update({ where: { id: a.classe2Seule }, data: { pourLe: new Date("2020-01-01T00:00:00Z") } });
    await deposer(A, a.e2, a.classe2Seule);
    expect((await c.casierPourLEleve(A, a.e2, a.classe2Seule))?.enRetard).toBe(true);
    expect((await c.depotsDuCasier(A, a.t1, a.classe2Seule))?.classes[0].eleves[0].depot?.enRetard).toBe(true);
  });

  it("un casier disparaît chez l'élève si l'enseignant est suspendu ou n'enseigne plus la matière à sa classe", async () => {
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "SUSPENDU" } });
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await c.preparerDepot(A, a.e1bis, a.tous, PDF)).toEqual(introuvable);
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "ACTIF" } });
    await prisma.enseignement.deleteMany({ where: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect((await c.depotsDuCasier(A, a.t1, a.tous))?.classes.map((cl) => cl.id)).toEqual([a.classe1]);
    await prisma.enseignement.create({ data: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
  });

  it("sans la formule « gestion + outils avancés », rien n'est lu ni écrit ; supprimer un casier vide le stockage", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    const horsFormule = { ok: false, erreur: "formule" };
    expect(await c.casiersDeLEnseignant(A, a.t1, a.m1)).toBeNull();
    expect(await c.depotsDuCasier(A, a.t1, a.tous)).toBeNull();
    expect(await c.enregistrerCasier(A, a.t1, saisie(a.m1, "Hors formule"))).toEqual(horsFormule);
    expect(await c.ouvrirCasier(A, a.t1, a.tous, false)).toEqual(horsFormule);
    expect(await c.commenterDepot(A, a.t1, a.depot, "x")).toEqual(horsFormule);
    expect(await c.supprimerCasier(A, a.t1, a.tous)).toEqual(horsFormule);
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await c.casierPourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await c.preparerDepot(A, a.e1, a.tous, PDF)).toEqual(introuvable);
    const reste = await prisma.fichierDepot.findFirstOrThrow({ where: { etablissementId: A, depot: { casierId: a.tous } } });
    expect(await c.adresseDuFichierDepose(A, role(a.e1, "ELEVE"), reste.id)).toBeNull();
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });

    stockage.retires.length = 0;
    expect(await c.supprimerCasier(A, a.t1, a.tous)).toEqual({ ok: true });
    expect(stockage.retires).toHaveLength(4);
    expect(await prisma.fichierDepot.count({ where: { etablissementId: A } })).toBe(1); // celui de l'autre casier
    expect(await titresPour(B, b.e)).toEqual(["École B"]);
  });
});
