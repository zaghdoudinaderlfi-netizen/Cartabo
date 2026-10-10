// Comptes : isolement entre établissements et règles de gestion, vérifiés sur
// la base de développement avec deux établissements jetables (supprimés à la
// fin). Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("comptes : isolement entre établissements", () => {
  let c: typeof import("../lib/comptes");
  let e: typeof import("../lib/etablissements");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-comptes-a-${suffixe}`;
  const B = `test-comptes-b-${suffixe}`;
  const email = (nom: string) => `${nom}-${suffixe}@test-comptes.invalid`;
  const ids = { classeA: "", classeB: "", directionA: "", eleveA: "", parentA: "", enseignantA: "", eleveB: "", parentB: "", directionB: "", lienB: "" };
  const sansNomsArabes = { nomAr: null, prenomAr: null };

  async function idDe(connexion: string) {
    const u = await prisma.user.findFirstOrThrow({ where: { OR: [{ email: connexion }, { identifiant: connexion }] } });
    return u.id;
  }

  async function preparer(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({
      data: { etablissementId, libelle: "2026-2027", dateDebut: new Date("2026-09-15"), dateFin: new Date("2027-06-30"), courante: true },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = await prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } });
    return classe.id;
  }

  async function creer(etablissementId: string, role: Parameters<typeof c.creerCompte>[1]["role"], nom: string, classeId: string | null = null) {
    const r = await c.creerCompte(etablissementId, { role, nom, prenom: "Test", ...sansNomsArabes, email: email(nom), classeId });
    if (!r.ok) throw new Error(r.erreur);
    return idDe(r.valeur.connexion);
  }

  beforeAll(async () => {
    c = await import("../lib/comptes");
    e = await import("../lib/etablissements");
    prisma = (await import("../lib/prisma")).prisma;

    ids.classeA = await preparer(A);
    ids.classeB = await preparer(B);
    ids.directionA = await creer(A, "DIRECTION", "direction-a");
    ids.enseignantA = await creer(A, "ENSEIGNANT", "enseignant-a");
    ids.eleveA = await creer(A, "ELEVE", "eleve-a", ids.classeA);
    ids.parentA = await creer(A, "PARENT", "parent-a");
    ids.directionB = await creer(B, "DIRECTION", "direction-b");
    ids.eleveB = await creer(B, "ELEVE", "eleve-b", ids.classeB);
    ids.parentB = await creer(B, "PARENT", "parent-b");
    expect(await c.lierParent(B, { parentId: ids.parentB, eleveId: ids.eleveB, lien: "mère" })).toEqual({ ok: true, valeur: undefined });
    ids.lienB = (await prisma.lienParentEleve.findFirstOrThrow({ where: { parentId: ids.parentB } })).id;
  }, 120_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  const introuvable = { ok: false, erreur: "introuvable" };

  it("les listes et les fiches de A ne montrent aucun compte de B", async () => {
    const idsB = [ids.eleveB, ids.parentB, ids.directionB];
    for (const role of ["DIRECTION", "ENSEIGNANT", "ELEVE", "PARENT"] as const) {
      const liste = await c.listerComptes(A, role);
      expect(liste).toHaveLength(1);
      expect(liste.some((u) => idsB.includes(u.id))).toBe(false);
    }
    for (const id of idsB) expect(await c.lireCompte(A, id)).toBeNull();
    expect(await c.listerElevesDeLaClasse(A, ids.classeB)).toEqual([]);
    expect((await c.compterComptes(A)).reduce((n, d) => n + d._count, 0)).toBe(4);
  });

  it("A ne peut modifier, suspendre, réinitialiser ni supprimer un compte de B", async () => {
    const avant = await prisma.user.findUniqueOrThrow({ where: { id: ids.eleveB } });
    expect(await c.modifierCompte(A, ids.eleveB, { nom: "Pirate", prenom: null, ...sansNomsArabes, email: null, classeId: ids.classeA })).toEqual(introuvable);
    expect(await c.changerStatut(A, ids.directionA, ids.eleveB, "SUSPENDU")).toEqual(introuvable);
    expect(await c.reinitialiserMotDePasse(A, ids.directionA, ids.directionB)).toEqual(introuvable);
    expect(await c.supprimerCompte(A, ids.directionA, ids.eleveB)).toEqual(introuvable);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: ids.eleveB } })).toEqual(avant);
  });

  it("A ne peut pas placer un élève dans une classe de B, ni importer dans une classe de B", async () => {
    const creation = await c.creerCompte(A, { role: "ELEVE", nom: "X", prenom: "Y", ...sansNomsArabes, email: null, classeId: ids.classeB });
    expect(creation).toEqual({ ok: false, erreur: "classeInvalide" });
    expect(await c.modifierCompte(A, ids.eleveA, { nom: "eleve-a", prenom: "Test", ...sansNomsArabes, email: email("eleve-a"), classeId: ids.classeB })).toEqual({ ok: false, erreur: "classeInvalide" });
    expect(await c.importerEleves(A, ids.classeB, [{ nom: "X", prenom: "Y", ...sansNomsArabes }])).toEqual({ ok: false, erreur: "classeInvalide" });
    expect(await prisma.user.count({ where: { classeId: ids.classeB } })).toBe(1);
  });

  it("aucun lien parent ↔ élève ne traverse deux établissements", async () => {
    expect(await c.lierParent(A, { parentId: ids.parentA, eleveId: ids.eleveB, lien: null })).toEqual(introuvable);
    expect(await c.lierParent(A, { parentId: ids.parentB, eleveId: ids.eleveA, lien: null })).toEqual(introuvable);
    expect(await c.lierParent(B, { parentId: ids.parentA, eleveId: ids.eleveB, lien: null })).toEqual(introuvable);
    expect(await c.delierParent(A, ids.lienB)).toEqual(introuvable);
    expect(await c.creerParentDe(A, ids.eleveB, { nom: "X", prenom: null, ...sansNomsArabes, email: null }, null)).toEqual(introuvable);
    expect(await prisma.lienParentEleve.count({ where: { OR: [{ parentId: ids.parentA }, { eleveId: ids.eleveA }] } })).toBe(0);
    expect(await prisma.lienParentEleve.count({ where: { id: ids.lienB } })).toBe(1);
  });

  it("un lien exige un parent et un élève, une seule fois", async () => {
    expect(await c.lierParent(A, { parentId: ids.enseignantA, eleveId: ids.eleveA, lien: null })).toEqual({ ok: false, erreur: "pasUnParent" });
    expect(await c.lierParent(A, { parentId: ids.parentA, eleveId: ids.enseignantA, lien: null })).toEqual({ ok: false, erreur: "pasUnEleve" });
    expect(await c.lierParent(A, { parentId: ids.parentA, eleveId: ids.eleveA, lien: "père" })).toEqual({ ok: true, valeur: undefined });
    expect(await c.lierParent(A, { parentId: ids.parentA, eleveId: ids.eleveA, lien: "père" })).toEqual({ ok: false, erreur: "lienExistant" });
    const fiche = await c.lireCompte(A, ids.eleveA);
    expect(fiche?.parents.map((l) => l.parent.id)).toEqual([ids.parentA]);
  });

  it("création : mot de passe provisoire haché, identifiant attribué sans email, email unique", async () => {
    const r = await c.creerCompte(A, { role: "ELEVE", nom: "Mansouri", prenom: "Yassine", ...sansNomsArabes, email: null, classeId: ids.classeA });
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur.connexion).toMatch(/^ymansouri\d*$/);
    expect(r.valeur.motDePasse).toMatch(/^\d{4}-\d{4}$/);
    const cree = await prisma.user.findUniqueOrThrow({ where: { identifiant: r.valeur.connexion } });
    expect(cree.motDePasse).not.toContain(r.valeur.motDePasse);
    expect(await bcrypt.compare(r.valeur.motDePasse, cree.motDePasse)).toBe(true);
    expect(cree).toMatchObject({ etablissementId: A, role: "ELEVE", classeId: ids.classeA, doitChangerMdp: true, statut: "ACTIF", email: null });

    // Un élève sans classe, et une adresse déjà prise dans un AUTRE établissement.
    expect(await c.creerCompte(A, { role: "ELEVE", nom: "X", prenom: null, ...sansNomsArabes, email: null, classeId: null })).toEqual({ ok: false, erreur: "classeObligatoire" });
    expect(await c.creerCompte(A, { role: "ENSEIGNANT", nom: "X", prenom: null, ...sansNomsArabes, email: email("parent-b"), classeId: null })).toEqual({ ok: false, erreur: "emailUtilise" });
    // Un adulte reçoit un mot de passe en lettres et chiffres, et n'a pas de classe même si on en envoie une.
    const adulte = await c.creerCompte(A, { role: "VIE_SCOLAIRE", nom: "Trabelsi", prenom: "Karim", ...sansNomsArabes, email: null, classeId: ids.classeA });
    if (!adulte.ok) throw new Error(adulte.erreur);
    expect(adulte.valeur.motDePasse).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect((await prisma.user.findUniqueOrThrow({ where: { identifiant: adulte.valeur.connexion } })).classeId).toBeNull();
  });

  it("import : identifiants distincts, y compris pour des homonymes et des noms en arabe", async () => {
    const r = await c.importerEleves(A, ids.classeA, [
      { nom: "Mansouri", prenom: "Youssef", ...sansNomsArabes },
      { nom: "Mansouri", prenom: "Yasmine", nomAr: "المنصوري", prenomAr: "ياسمين" },
      { nom: "بن علي", prenom: "سارة", ...sansNomsArabes },
    ]);
    if (!r.ok) throw new Error(r.erreur);
    const connexions = r.valeur.map((a) => a.connexion);
    expect(new Set(connexions).size).toBe(3);
    expect(connexions[0]).toMatch(/^ymansouri\d+$/);
    expect(connexions[2]).toMatch(/^eleve\d*$/);
    const crees = await prisma.user.findMany({ where: { identifiant: { in: connexions } } });
    expect(crees).toHaveLength(3);
    expect(crees.every((u) => u.etablissementId === A && u.classeId === ids.classeA && u.role === "ELEVE" && u.doitChangerMdp)).toBe(true);
    expect(crees.find((u) => u.prenom === "Yasmine")?.nomAr).toBe("المنصوري");
    expect(await c.importerEleves(A, ids.classeA, [])).toEqual({ ok: false, erreur: "importVide" });
  });

  it("suspension, réinitialisation et suppression", async () => {
    // Jamais sur son propre compte.
    expect(await c.changerStatut(A, ids.directionA, ids.directionA, "SUSPENDU")).toEqual({ ok: false, erreur: "soiMeme" });
    expect(await c.reinitialiserMotDePasse(A, ids.directionA, ids.directionA)).toEqual({ ok: false, erreur: "soiMeme" });
    expect(await c.supprimerCompte(A, ids.directionA, ids.directionA)).toEqual({ ok: false, erreur: "soiMeme" });

    const avant = Date.now();
    expect(await c.changerStatut(A, ids.directionA, ids.enseignantA, "SUSPENDU")).toEqual({ ok: true, valeur: undefined });
    let enseignant = await prisma.user.findUniqueOrThrow({ where: { id: ids.enseignantA } });
    expect(enseignant.statut).toBe("SUSPENDU");
    // Les sessions ouvertes avant la suspension sont refusées (auth.ts).
    expect(enseignant.sessionsRevoqueesLe!.getTime()).toBeGreaterThanOrEqual(avant - 1000);
    expect(await c.changerStatut(A, ids.directionA, ids.enseignantA, "ACTIF")).toEqual({ ok: true, valeur: undefined });

    const ancien = enseignant.motDePasse;
    const reinit = await c.reinitialiserMotDePasse(A, ids.directionA, ids.enseignantA);
    if (!reinit.ok) throw new Error(reinit.erreur);
    enseignant = await prisma.user.findUniqueOrThrow({ where: { id: ids.enseignantA } });
    expect(enseignant.motDePasse).not.toBe(ancien);
    expect(enseignant.doitChangerMdp).toBe(true);
    expect(await bcrypt.compare(reinit.valeur.motDePasse, enseignant.motDePasse)).toBe(true);
    expect(reinit.valeur.connexion).toBe(email("enseignant-a"));

    // Un compte qui a déjà servi ne se supprime pas ; un compte jamais utilisé, si.
    // Même après une réinitialisation (mot de passe de nouveau provisoire), il reste « utilisé ».
    await prisma.user.update({ where: { id: ids.enseignantA }, data: { derniereConnexionLe: new Date() } });
    expect(await c.supprimerCompte(A, ids.directionA, ids.enseignantA)).toEqual({ ok: false, erreur: "compteDejaUtilise" });
    await prisma.user.update({ where: { id: ids.enseignantA }, data: { derniereConnexionLe: null } });
    expect(await c.supprimerCompte(A, ids.directionA, ids.enseignantA)).toEqual({ ok: true, valeur: undefined });
    expect(await prisma.user.count({ where: { id: ids.enseignantA } })).toBe(0);
  });

  it("modification : email unique, et pas de compte laissé sans moyen de connexion", async () => {
    const base = { nom: "eleve-a", prenom: "Test", ...sansNomsArabes, classeId: ids.classeA };
    expect(await c.modifierCompte(A, ids.eleveA, { ...base, email: email("direction-b") })).toEqual({ ok: false, erreur: "emailUtilise" });
    // Ce compte n'a pas d'identifiant : lui retirer son adresse le rendrait inutilisable.
    expect(await c.modifierCompte(A, ids.eleveA, { ...base, email: null })).toEqual({ ok: false, erreur: "emailInvalide" });
    expect(await c.modifierCompte(A, ids.eleveA, { ...base, nom: "Renommé", nomAr: "اسم", email: email("eleve-a") })).toEqual({ ok: true, valeur: undefined });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: ids.eleveA } })).toMatchObject({ nom: "Renommé", nomAr: "اسم", classeId: ids.classeA });
  });

  it("le super-admin ne reconnaît que les comptes de direction de l'établissement indiqué", async () => {
    expect(await e.estDirectionDe(A, ids.directionA)).toBe(true);
    expect(await e.estDirectionDe(A, ids.directionB)).toBe(false);
    expect(await e.estDirectionDe(A, ids.eleveA)).toBe(false);
    expect(await e.estDirectionDe(A, ids.parentA)).toBe(false);
    const fiche = await e.lireEtablissementAdmin(A);
    expect(fiche?.utilisateurs.map((u) => u.id)).toEqual([ids.directionA]);
  });

  it("les comptes parents manquants se créent pour la classe de A seulement, une seule fois", async () => {
    // Classe de B demandée au nom de A : refusée, aucun compte créé.
    expect(await c.creerParentsManquants(A, ids.classeB)).toEqual({ ok: false, erreur: "classeInvalide" });
    const avant = await prisma.user.count({ where: { role: "PARENT", etablissementId: { in: [A, B] } } });

    // Un élève sans parent dans la classe de A.
    const orphelin = await creer(A, "ELEVE", "sans-parent-a", ids.classeA);
    const dejaLies = await prisma.lienParentEleve.count({ where: { eleve: { classeId: ids.classeA } } });
    const elevesSansParent = await prisma.user.count({ where: { classeId: ids.classeA, role: "ELEVE", parents: { none: {} } } });
    const r = await c.creerParentsManquants(A, ids.classeA);
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur).toHaveLength(elevesSansParent);
    expect(r.valeur.every((x) => x.motDePasse.length >= 12 && x.connexion.length > 0)).toBe(true);
    expect(await prisma.lienParentEleve.count({ where: { eleve: { classeId: ids.classeA } } })).toBe(dejaLies + elevesSansParent);

    const parent = await prisma.user.findFirstOrThrow({ where: { enfants: { some: { eleveId: orphelin } } } });
    expect(parent).toMatchObject({ role: "PARENT", etablissementId: A, doitChangerMdp: true, nom: "sans-parent-a" });
    expect(await bcrypt.compare(r.valeur.find((x) => x.connexion === parent.identifiant)!.motDePasse, parent.motDePasse)).toBe(true);

    // Relancé : plus rien à créer. Rien n'a bougé en B.
    expect(await c.creerParentsManquants(A, ids.classeA)).toEqual({ ok: false, erreur: "aucunParentManquant" });
    expect(await prisma.user.count({ where: { role: "PARENT", etablissementId: B } })).toBe(1);
    expect(await prisma.user.count({ where: { role: "PARENT", etablissementId: { in: [A, B] } } })).toBe(avant + elevesSansParent);
  });
  it("un enseignant ne réinitialise que les élèves de ses classes", async () => {
    // Comptes propres à ce test : ceux du haut ont pu être supprimés entre-temps.
    const prof = await creer(A, "ENSEIGNANT", "enseignant-mdp");
    const eleve = await creer(A, "ELEVE", "eleve-mdp", ids.classeA);
    const parent = await creer(A, "PARENT", "parent-mdp");
    const direction = await creer(A, "DIRECTION", "direction-mdp");
    const eleveAilleurs = await creer(B, "ELEVE", "eleve-mdp-b", ids.classeB);

    // Avant d'enseigner dans la classe : aucun droit sur l'élève.
    expect(await c.reinitialiserParEnseignant(A, prof, eleve)).toEqual({ ok: false, erreur: "introuvable" });

    const matiere = await prisma.matiere.create({ data: { etablissementId: A, code: "MATH", nom: "Maths", nomAr: "Maths" } });
    await prisma.enseignement.create({ data: { classeId: ids.classeA, matiereId: matiere.id, enseignantId: prof } });

    const classes = await c.listerElevesDeLEnseignant(A, prof);
    expect(classes.map((k) => k.id)).toEqual([ids.classeA]);
    expect(classes[0].eleves.map((u) => u.id)).toContain(eleve);

    const r = await c.reinitialiserParEnseignant(A, prof, eleve);
    expect(r.ok).toBe(true);
    const compte = await prisma.user.findUniqueOrThrow({ where: { id: eleve } });
    expect(compte.doitChangerMdp).toBe(true);
    expect(compte.sessionsRevoqueesLe).not.toBeNull();
    if (r.ok) expect(await bcrypt.compare(r.valeur.motDePasse, compte.motDePasse)).toBe(true);

    // Ni un parent, ni la direction, ni un élève d'un autre établissement.
    expect(await c.reinitialiserParEnseignant(A, prof, parent)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await c.reinitialiserParEnseignant(A, prof, direction)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await c.reinitialiserParEnseignant(A, prof, eleveAilleurs)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await c.reinitialiserParEnseignant(B, prof, eleveAilleurs)).toEqual({ ok: false, erreur: "introuvable" });
  }, 60_000);
});
