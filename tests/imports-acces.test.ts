// Mise en route : imports de professeurs et de parents, modèles Excel et liste
// de démarrage, vérifiés sur la base de développement avec deux établissements
// jetables (supprimés à la fin). Sans DATABASE_URL (ou en production), passés.
import "dotenv/config";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyserEnseignants, analyserParents } from "../lib/import-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("mise en route : imports, modèles et liste de démarrage", () => {
  let c: typeof import("../lib/comptes");
  let d: typeof import("../lib/demarrage");
  let m: typeof import("../lib/modeles-import");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-imports-a-${suffixe}`;
  const B = `test-imports-b-${suffixe}`;
  const email = (nom: string) => `${nom}-${suffixe}@test-imports.invalid`;
  const ids = { classeA: "", classeB: "", matiereA: "", matiereB: "", eleveA: "", eleveB: "" };

  async function preparer(etablissementId: string, classe: string, matiere: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test", langueDefaut: "AR" } });
    const annee = await prisma.anneeScolaire.create({
      data: {
        etablissementId,
        libelle: "2026-2027",
        dateDebut: new Date("2026-09-15"),
        dateFin: new Date("2027-06-30"),
        courante: true,
        periodes: { create: { nom: "T1", ordre: 1, dateDebut: new Date("2026-09-15"), dateFin: new Date("2026-12-15") } },
      },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const c1 = await prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom: classe } });
    const m1 = await prisma.matiere.create({ data: { etablissementId, code: "MATHS", nom: matiere, nomAr: "الرياضيات" } });
    return { classeId: c1.id, matiereId: m1.id };
  }

  beforeAll(async () => {
    c = await import("../lib/comptes");
    d = await import("../lib/demarrage");
    m = await import("../lib/modeles-import");
    prisma = (await import("../lib/prisma")).prisma;

    ({ classeId: ids.classeA, matiereId: ids.matiereA } = await preparer(A, `7 A ${suffixe}`, `Maths A ${suffixe}`));
    ({ classeId: ids.classeB, matiereId: ids.matiereB } = await preparer(B, `7 B ${suffixe}`, `Maths B ${suffixe}`));
  }, 120_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  const etapesFaites = async (etablissementId: string) => (await d.etatDemarrage(etablissementId)).etapes.filter((e) => e.faite).map((e) => e.cle);

  it("au départ, seules l'année scolaire et la structure sont faites", async () => {
    expect(await etapesFaites(A)).toEqual(["annee", "structure"]);
    const etat = await d.etatDemarrage(A);
    expect(etat).toMatchObject({ faites: 2, total: 7, termine: false, masque: false, estDemo: false });
    expect(etat.suivante?.cle).toBe("fiche");
  });

  it("un fichier de professeurs ne peut citer que les classes et les matières de l'établissement", async () => {
    const connusA = await c.connusPourEnseignants(A);
    expect(connusA.classes.map((x) => x.id)).toEqual([ids.classeA]);
    expect(connusA.matieres.map((x) => x.id)).toEqual([ids.matiereA]);

    // La classe et la matière de B sont inconnues de A.
    const analyse = analyserEnseignants([["Nom", "Prénom", "Classes et matières"], ["Intrus", "Test", `7 B ${suffixe} : Maths B ${suffixe}`]], connusA);
    expect(analyse).toEqual({ ok: false, lignesEnErreur: [{ ligne: 2, erreur: "classeInconnue", valeur: `7 B ${suffixe}` }] });

    // Même en contournant la lecture du fichier, l'import revérifie chaque identifiant.
    const ligne = { nom: "Intrus", prenom: "Test", nomAr: null, prenomAr: null, email: null };
    expect(await c.importerEnseignants(A, [{ ...ligne, affectations: [{ classeId: ids.classeB, matiereId: ids.matiereA }] }])).toEqual({ ok: false, erreur: "classeInvalide" });
    expect(await c.importerEnseignants(A, [{ ...ligne, affectations: [{ classeId: ids.classeA, matiereId: ids.matiereB }] }])).toEqual({ ok: false, erreur: "introuvable" });
    expect(await prisma.user.count({ where: { etablissementId: { in: [A, B] }, role: "ENSEIGNANT" } })).toBe(0);
  });

  it("l'import des professeurs crée les comptes, leurs affectations, et des mots de passe provisoires", async () => {
    const connus = await c.connusPourEnseignants(A);
    const analyse = analyserEnseignants(
      [
        ["Nom", "Prénom", "Email", "Classes et matières"],
        ["Gharbi", "Sonia", email("sonia"), `7 A ${suffixe} : Maths A ${suffixe}`],
        ["Trabelsi", "Karim", "", ""],
      ],
      connus
    );
    if (!analyse.ok) throw new Error("fichier refusé");
    const r = await c.importerEnseignants(A, analyse.lignes);
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur).toHaveLength(2);
    expect(r.valeur[0]).toMatchObject({ nomComplet: "Sonia Gharbi", connexion: email("sonia"), email: email("sonia") });
    expect(r.valeur[1].connexion).toMatch(/^ktrabelsi\d*$/);

    const comptes = await prisma.user.findMany({ where: { etablissementId: A, role: "ENSEIGNANT" }, include: { enseignements: true }, orderBy: { nom: "asc" } });
    expect(comptes).toHaveLength(2);
    // Langue de l'établissement, mot de passe à changer, haché.
    for (const compte of comptes) expect(compte).toMatchObject({ doitChangerMdp: true, langue: "AR", statut: "ACTIF" });
    expect(comptes.some((u) => r.valeur.some((a) => a.motDePasse === u.motDePasse))).toBe(false);
    expect(comptes[0].enseignements).toEqual([expect.objectContaining({ classeId: ids.classeA, matiereId: ids.matiereA })]);
    expect(comptes[1].enseignements).toEqual([]);
    expect(await etapesFaites(A)).toEqual(["annee", "structure", "enseignants"]);

    // Une adresse déjà prise est signalée à la ligne, et rien n'est créé.
    expect(await c.emailsDejaPris([email("sonia"), email("libre")])).toEqual([email("sonia")]);
    const doublon = await c.importerEnseignants(A, [
      { nom: "Autre", prenom: "Test", nomAr: null, prenomAr: null, email: null, affectations: [] },
      { nom: "Gharbi", prenom: "Bis", nomAr: null, prenomAr: null, email: email("sonia"), affectations: [] },
    ]);
    expect(doublon).toEqual({ ok: false, erreur: "emailUtilise" });
    expect(await prisma.user.count({ where: { etablissementId: A, role: "ENSEIGNANT" } })).toBe(2);
  });

  it("un fichier de parents ne peut relier qu'à des élèves de l'établissement", async () => {
    const eleve = { prenom: "Test", nomAr: null, prenomAr: null };
    const [ra, rb] = await Promise.all([c.importerEleves(A, ids.classeA, [{ ...eleve, nom: `Elevea${suffixe}` }]), c.importerEleves(B, ids.classeB, [{ ...eleve, nom: `Eleveb${suffixe}` }])]);
    if (!ra.ok || !rb.ok) throw new Error("élèves non créés");
    const identifiantA = ra.valeur[0].connexion;
    const identifiantB = rb.valeur[0].connexion;
    ids.eleveA = (await prisma.user.findFirstOrThrow({ where: { identifiant: identifiantA } })).id;
    ids.eleveB = (await prisma.user.findFirstOrThrow({ where: { identifiant: identifiantB } })).id;
    expect(await etapesFaites(A)).toEqual(["annee", "structure", "enseignants", "eleves"]);

    const connusA = await c.connusPourParents(A);
    expect(connusA.eleves.map((e) => e.id)).toEqual([ids.eleveA]);

    // L'élève de B est introuvable depuis A, par son identifiant comme par son nom.
    const analyse = analyserParents(
      [
        ["Nom", "Prénom", "Identifiant de l'élève", "Classe", "Nom de l'élève", "Prénom de l'élève"],
        ["Intrus", "Un", identifiantB, "", "", ""],
        ["Intrus", "Deux", "", `7 B ${suffixe}`, `Eleveb${suffixe}`, "Test"],
      ],
      connusA
    );
    expect(analyse.ok).toBe(false);
    expect(!analyse.ok && analyse.lignesEnErreur.map((l) => l.erreur)).toEqual(["eleveInconnu", "eleveInconnu"]);

    // Même en contournant la lecture du fichier, l'import revérifie chaque enfant.
    const parent = { nom: "Intrus", prenom: null, nomAr: null, prenomAr: null, email: null, lien: null };
    expect(await c.importerParents(A, [{ ...parent, eleveIds: [ids.eleveB] }])).toEqual({ ok: false, erreur: "pasUnEleve" });
    expect(await c.importerParents(A, [{ ...parent, eleveIds: [ids.eleveA, ids.eleveB] }])).toEqual({ ok: false, erreur: "pasUnEleve" });
    expect(await prisma.user.count({ where: { etablissementId: { in: [A, B] }, role: "PARENT" } })).toBe(0);
    expect(await prisma.lienParentEleve.count({ where: { eleveId: { in: [ids.eleveA, ids.eleveB] } } })).toBe(0);
  });

  it("l'import des parents crée les comptes et les relie à leurs enfants", async () => {
    const connus = await c.connusPourParents(A);
    const identifiant = connus.eleves[0].identifiant!;
    const analyse = analyserParents(
      [
        ["Nom", "Prénom", "Email", "Lien", "Identifiant de l'élève"],
        ["Parenta", "Hedi", email("hedi"), "père", identifiant],
        ["Parenta", "Leila", "", "mère", identifiant],
      ],
      connus
    );
    if (!analyse.ok) throw new Error("fichier refusé");
    const r = await c.importerParents(A, analyse.lignes);
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur.map((a) => a.nomComplet)).toEqual(["Hedi Parenta", "Leila Parenta"]);

    const parents = await prisma.user.findMany({ where: { etablissementId: A, role: "PARENT" }, include: { enfants: true }, orderBy: { prenom: "asc" } });
    expect(parents).toHaveLength(2);
    for (const p of parents) expect(p).toMatchObject({ doitChangerMdp: true, langue: "AR" });
    expect(parents[0].enfants).toEqual([expect.objectContaining({ eleveId: ids.eleveA, lien: "père" })]);
    expect(parents[1].enfants).toEqual([expect.objectContaining({ eleveId: ids.eleveA, lien: "mère" })]);
    expect(await etapesFaites(A)).toEqual(["annee", "structure", "enseignants", "eleves", "parents"]);
    // Rien n'a bougé chez B.
    expect(await etapesFaites(B)).toEqual(["annee", "structure", "eleves"]);
  });

  it("tous les comptes créés pendant la mise en route ont un mot de passe provisoire à changer", async () => {
    const comptes = await prisma.user.findMany({ where: { etablissementId: A }, select: { role: true, doitChangerMdp: true } });
    expect(new Set(comptes.map((u) => u.role))).toEqual(new Set(["ENSEIGNANT", "ELEVE", "PARENT"]));
    expect(comptes.every((u) => u.doitChangerMdp)).toBe(true);
  });

  it("les modèles Excel ne contiennent que les données de l'établissement qui les demande", async () => {
    async function feuilles(etablissementId: string, type: "enseignants" | "eleves" | "parents", langue: "fr" | "ar" = "fr") {
      const classeur = new ExcelJS.Workbook();
      await classeur.xlsx.load((await m.construireModele(etablissementId, type, langue)) as unknown as ArrayBuffer);
      return classeur.worksheets.map((f) => {
        const lignes: string[][] = [];
        f.eachRow((ligne) => lignes.push((ligne.values as unknown[]).slice(1).map((v) => String(v ?? ""))));
        return { nom: f.name, lignes };
      });
    }

    const enseignants = await feuilles(A, "enseignants");
    expect(enseignants.map((f) => f.nom)).toEqual(["À remplir", "Exemple", "Classes et matières"]);
    // La feuille à remplir n'a que ses en-têtes : aucun exemple ne peut être importé par mégarde.
    expect(enseignants[0].lignes).toEqual([["Nom", "Prénom", "Nom arabe", "Prénom arabe", "Email", "Classes et matières"]]);
    expect(enseignants[1].lignes.length).toBeGreaterThan(3);
    expect(enseignants[2].lignes).toEqual([["Classes", "Matières"], [`7 A ${suffixe}`, `Maths A ${suffixe}`]]);

    const parents = await feuilles(A, "parents");
    expect(parents.map((f) => f.nom)).toEqual(["À remplir", "Exemple", "Élèves"]);
    const eleveA = await prisma.user.findUniqueOrThrow({ where: { id: ids.eleveA } });
    expect(parents[2].lignes).toEqual([["Classe", "Nom", "Prénom", "Identifiant"], [`7 A ${suffixe}`, `Elevea${suffixe}`, "Test", eleveA.identifiant]]);
    expect(JSON.stringify([enseignants, parents])).not.toContain(`7 B ${suffixe}`);
    expect(JSON.stringify(parents)).not.toContain(`Eleveb${suffixe}`);

    // Le modèle rempli tel quel avec son exemple est relu par l'import.
    const exemple = parents[1].lignes.slice(0, 2);
    expect(analyserParents(exemple, { eleves: [{ id: "x", identifiant: "ymansouri", email: null, nom: "M", prenom: "Y", classe: null }] }).ok).toBe(true);

    const eleves = await feuilles(A, "eleves", "ar");
    expect(eleves.map((f) => f.nom)).toEqual(["للتعمير", "مثال"]);
    expect(eleves[0].lignes).toEqual([["اللقب", "الاسم"]]);
  });

  it("cent professeurs d'un coup : l'import puis la remise des identifiants tiennent dans leur transaction", async () => {
    // Régression : cent créations une à une dépassaient le délai d'une transaction (5 s).
    const lignes = Array.from({ length: 100 }, (_, i) => ({
      nom: `Masse${suffixe}n${i}`,
      prenom: "Prof",
      nomAr: null,
      prenomAr: null,
      email: i % 2 ? email(`masse-${i}`) : null,
      affectations: [{ classeId: ids.classeA, matiereId: ids.matiereA }],
    }));
    const r = await c.importerEnseignants(A, lignes);
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur).toHaveLength(100);
    expect(new Set(r.valeur.map((a) => a.connexion)).size).toBe(100);
    const filtre = { etablissementId: A, role: "ENSEIGNANT" as const, nom: { startsWith: `Masse${suffixe}` } };
    expect(await prisma.user.count({ where: filtre })).toBe(100);
    expect(await prisma.enseignement.count({ where: { enseignant: filtre } })).toBe(100);

    const acteur = (await prisma.user.findFirstOrThrow({ where: { etablissementId: A, role: "PARENT" } })).id;
    const remise = await c.genererAccesEnMasse(A, acteur, { cible: "ENSEIGNANTS", classeId: null, tous: true });
    if (!remise.ok) throw new Error(remise.erreur);
    expect(remise.valeur.length).toBeGreaterThanOrEqual(100);
    expect(new Set(remise.valeur.map((a) => a.motDePasse)).size).toBe(remise.valeur.length);
    await prisma.user.deleteMany({ where: filtre });
    await prisma.etablissement.update({ where: { id: A }, data: { identifiantsDistribuesLe: null } });
  }, 600_000);

  it("la dernière étape se coche à la première remise d'identifiants, et la liste se masque", async () => {
    await d.noterIdentifiantsDistribues(A);
    const premiere = (await prisma.etablissement.findUniqueOrThrow({ where: { id: A } })).identifiantsDistribuesLe;
    expect(premiere).not.toBeNull();
    await d.noterIdentifiantsDistribues(A);
    expect((await prisma.etablissement.findUniqueOrThrow({ where: { id: A } })).identifiantsDistribuesLe).toEqual(premiere);
    expect(await etapesFaites(A)).toEqual(["annee", "structure", "enseignants", "eleves", "parents", "identifiants"]);

    await prisma.etablissement.update({ where: { id: A }, data: { nomAr: "اختبار", logoUrl: "https://exemple.invalid/logo.png" } });
    expect(await d.etatDemarrage(A)).toMatchObject({ faites: 7, termine: true, suivante: null });

    await d.masquerDemarrage(A, true);
    expect((await d.etatDemarrage(A)).masque).toBe(true);
    expect((await d.etatDemarrage(B)).masque).toBe(false);
    expect((await prisma.etablissement.findUniqueOrThrow({ where: { id: B } })).identifiantsDistribuesLe).toBeNull();
  });
});
