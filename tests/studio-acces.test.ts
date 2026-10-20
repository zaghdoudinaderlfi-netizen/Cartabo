// Studio de création de cours : formule, isolement entre établissements ET
// périmètre de l'enseignant (propriétaire), vérifiés sur une base de
// développement avec deux établissements jetables. Sans DATABASE_URL (ou en
// production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("studio : formule, isolement et périmètre", () => {
  let s: typeof import("../lib/studio/cours");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-studio-a-${suffixe}`;
  const B = `test-studio-b-${suffixe}`;
  const a = { t1: "", t2: "", m1: "", m2: "", classe: "" };
  const b = { t: "", m: "" };
  const traduire = async () => (cle: string) => cle;

  async function compte(etablissementId: string, nom: string) {
    return (await prisma.user.create({ data: { etablissementId, role: "ENSEIGNANT", nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}` } })).id;
  }
  async function structure(id: string) {
    await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: id, libelle: "test", dateDebut: new Date(Date.now() - 60 * 864e5), dateFin: new Date(Date.now() + 200 * 864e5), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: id, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    return { classe: async () => (await prisma.classe.create({ data: { etablissementId: id, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } })).id, matiere: async (code: string) => (await prisma.matiere.create({ data: { etablissementId: id, code, nom: code, nomAr: code } })).id };
  }

  beforeAll(async () => {
    s = await import("../lib/studio/cours");
    prisma = (await import("../lib/prisma")).prisma;
    const sa = await structure(A);
    a.classe = await sa.classe();
    a.m1 = await sa.matiere("SNT");
    a.m2 = await sa.matiere("NSI");
    a.t1 = await compte(A, "t1-a");
    a.t2 = await compte(A, "t2-a");
    await prisma.enseignement.createMany({ data: [{ classeId: a.classe, matiereId: a.m1, enseignantId: a.t1 }, { classeId: a.classe, matiereId: a.m2, enseignantId: a.t2 }] });
    const sb = await structure(B);
    b.m = await sb.matiere("SNT");
    b.t = await compte(B, "t-b");
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant crée un cours pour sa matière seulement ; lui seul l'ouvre, l'enregistre, le publie", async () => {
    expect(await s.creerCours(A, a.t1, { matiereId: a.m2, niveauId: null, titre: "Pas ma matière", langue: "FR", modele: null }, traduire)).toEqual({ ok: false, erreur: "introuvable" });
    const cree = await s.creerCours(A, a.t1, { matiereId: a.m1, niveauId: null, titre: "Réseaux", langue: "FR", modele: "seance" }, traduire);
    if (!cree.ok) throw new Error("création");
    const id = cree.valeur.id;
    const ouvert = await s.coursPourStudio(A, a.t1, id);
    expect(ouvert?.contenu.length).toBeGreaterThan(2);
    for (const [etab, ens] of [[A, a.t2], [B, b.t], [B, a.t1]] as const) expect(await s.coursPourStudio(etab, ens, id)).toBeNull();

    const base = ouvert!.updatedAt.toISOString();
    const contenu = [{ id: "x", type: "titre", version: 1, props: { texte: "Partie 1", niveau: 2 } }];
    expect(await s.enregistrerCours(A, a.t2, { coursId: id, titre: "Volé", titreAr: null, langue: "FR", contenu, base })).toEqual({ ok: false, erreur: "introuvable" });
    const enregistre = await s.enregistrerCours(A, a.t1, { coursId: id, titre: "Réseaux 1", titreAr: null, langue: "FR", contenu, base });
    expect(enregistre.ok).toBe(true);
    // Un second onglet resté sur l'ancienne version n'écrase rien.
    expect(await s.enregistrerCours(A, a.t1, { coursId: id, titre: "Ancien", titreAr: null, langue: "FR", contenu: [], base })).toEqual({ ok: false, erreur: "conflit" });
    // Un contenu invalide est refusé.
    const apres = enregistre.ok ? enregistre.valeur.enregistreLe : base;
    expect(await s.enregistrerCours(A, a.t1, { coursId: id, titre: "x", titreAr: null, langue: "FR", contenu: [{ id: "y", type: "inconnu", version: 1, props: {} }], base: apres })).toEqual({ ok: false, erreur: "contenu" });

    expect(await s.publierCours(A, a.t2, id)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await s.publierCours(A, a.t1, id)).toEqual({ ok: true, valeur: { numero: 1 } });
    expect(await s.publierCours(A, a.t1, id)).toEqual({ ok: true, valeur: { numero: 2 } });
    expect(await prisma.versionCours.count({ where: { coursId: id } })).toBe(2);

    const copie = await s.dupliquerCours(A, a.t1, id, "(copie)");
    expect(copie.ok).toBe(true);
    expect(await s.dupliquerCours(A, a.t2, id, "(copie)")).toEqual({ ok: false, erreur: "introuvable" });
    expect((await s.bibliotheque(A, a.t1))?.map((c) => c.titre).sort()).toEqual(["Réseaux 1", "Réseaux 1 (copie)"]);
    expect(await s.bibliotheque(A, a.t2)).toEqual([]);
    expect(await s.archiverCours(A, a.t1, id, true)).toEqual({ ok: true, valeur: undefined });
    expect((await s.bibliotheque(A, a.t1, { archives: true }))?.map((c) => c.id)).toEqual([id]);
  });

  it("importer mes documents : les blocs s'ajoutent à la fin d'un cours de l'enseignant seulement, validés", async () => {
    const cree = await s.creerCours(A, a.t1, { matiereId: a.m1, niveauId: null, titre: "Importé", langue: "FR", modele: null }, traduire);
    if (!cree.ok) throw new Error("création");
    const id = cree.valeur.id;
    const lien = { id: "imp1", type: "lien", version: 1, props: { url: "https://fr.wikipedia.org/wiki/Fraction", libelle: "Fractions", description: "", style: "carte" } };
    expect(await s.ajouterBlocs(A, a.t2, id, [lien])).toEqual({ ok: false, erreur: "introuvable" });
    expect(await s.ajouterBlocs(B, b.t, id, [lien])).toEqual({ ok: false, erreur: "introuvable" });
    expect(await s.ajouterBlocs(A, a.t1, id, [{ id: "imp2", type: "inconnu", version: 1, props: {} }])).toEqual({ ok: false, erreur: "contenu" });
    expect(await s.ajouterBlocs(A, a.t1, id, [lien])).toEqual({ ok: true, valeur: { total: 1 } });
    // Même identifiant qu'un bloc existant : refusé (rien n'est écrasé).
    expect(await s.ajouterBlocs(A, a.t1, id, [lien])).toEqual({ ok: false, erreur: "contenu" });
    expect(await s.ajouterBlocs(A, a.t1, id, [{ ...lien, id: "imp3" }])).toEqual({ ok: true, valeur: { total: 2 } });
  });

  it("publier ou régler le partage depuis le studio ne déclenche pas « modifié ailleurs » ; un envoi répété à l'identique non plus", async () => {
    const cree = await s.creerCours(A, a.t1, { matiereId: a.m1, niveauId: null, titre: "Conflit", langue: "FR", modele: null }, traduire);
    if (!cree.ok) throw new Error("création");
    const id = cree.valeur.id;
    const contenu = [{ id: "c1", type: "titre", version: 1, props: { texte: "Partie 1", niveau: 2 } }];
    const premier = await s.enregistrerCours(A, a.t1, { coursId: id, titre: "Conflit", titreAr: null, langue: "FR", contenu, base: (await s.coursPourStudio(A, a.t1, id))!.updatedAt.toISOString() });
    if (!premier.ok) throw new Error("enregistrement");
    const base = premier.valeur.enregistreLe;
    expect((await s.publierCours(A, a.t1, id)).ok).toBe(true);
    expect((await s.reglerPartage(A, a.t1, id, { partage: "ETABLISSEMENT", estModele: true })).ok).toBe(true);
    // Le studio, resté ouvert, enregistre avec sa date d'ouverture : accepté.
    const suite = [...contenu, { id: "c2", type: "titre", version: 1, props: { texte: "Partie 2", niveau: 2 } }];
    const deuxieme = await s.enregistrerCours(A, a.t1, { coursId: id, titre: "Conflit", titreAr: null, langue: "FR", contenu: suite, base });
    expect(deuxieme.ok).toBe(true);
    // Réponse perdue, renvoi identique avec l'ancienne date : accepté ; contenu différent avec l'ancienne date : conflit.
    expect((await s.enregistrerCours(A, a.t1, { coursId: id, titre: "Conflit", titreAr: null, langue: "FR", contenu: suite, base })).ok).toBe(true);
    expect(await s.enregistrerCours(A, a.t1, { coursId: id, titre: "Autre", titreAr: null, langue: "FR", contenu, base })).toEqual({ ok: false, erreur: "conflit" });
  });

  it("hors formule « gestion + outils avancés » : rien", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    expect(await s.bibliotheque(A, a.t1)).toBeNull();
    expect(await s.creerCours(A, a.t1, { matiereId: a.m1, niveauId: null, titre: "x", langue: "FR", modele: null }, traduire)).toEqual({ ok: false, erreur: "formule" });
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
  });
});
