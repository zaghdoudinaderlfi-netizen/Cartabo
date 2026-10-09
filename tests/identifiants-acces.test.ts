// Remise des identifiants : génération pour une classe entière et
// réinitialisation par la vie scolaire, vérifiées sur la base de développement
// avec deux établissements jetables (supprimés à la fin).
import "dotenv/config";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("identifiants : génération par classe et réinitialisation", () => {
  let c: typeof import("../lib/comptes");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-identifiants-a-${suffixe}`;
  const B = `test-identifiants-b-${suffixe}`;
  const email = (nom: string) => `${nom}-${suffixe}@test-identifiants.invalid`;
  const ids = { classeA: "", autreClasseA: "", classeB: "", directionA: "", vieScolaireA: "", enseignantA: "", eleve1: "", eleve2: "", eleveAutreClasse: "", parent1: "", parentAutreClasse: "", eleveB: "", parentB: "" };

  async function preparer(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({
      data: { etablissementId, libelle: "2026-2027", dateDebut: new Date("2026-09-15"), dateFin: new Date("2027-06-30"), courante: true },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    return { c1: (await classe("7 B 1")).id, c2: (await classe("7 B 2")).id };
  }
  async function creer(etablissementId: string, role: Parameters<typeof c.creerCompte>[1]["role"], nom: string, classeId: string | null = null) {
    const r = await c.creerCompte(etablissementId, { role, nom, prenom: "Test", nomAr: null, prenomAr: null, email: email(nom), classeId });
    if (!r.ok) throw new Error(r.erreur);
    return (await prisma.user.findFirstOrThrow({ where: { email: r.valeur.connexion } })).id;
  }
  const hashDe = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id } })).motDePasse;

  beforeAll(async () => {
    c = await import("../lib/comptes");
    prisma = (await import("../lib/prisma")).prisma;
    ({ c1: ids.classeA, c2: ids.autreClasseA } = await preparer(A));
    ({ c1: ids.classeB } = await preparer(B));

    ids.directionA = await creer(A, "DIRECTION", "direction-a");
    ids.vieScolaireA = await creer(A, "VIE_SCOLAIRE", "vie-scolaire-a");
    ids.enseignantA = await creer(A, "ENSEIGNANT", "enseignant-a");
    ids.eleve1 = await creer(A, "ELEVE", "eleve-un", ids.classeA);
    ids.eleve2 = await creer(A, "ELEVE", "eleve-deux", ids.classeA);
    ids.eleveAutreClasse = await creer(A, "ELEVE", "eleve-autre-classe", ids.autreClasseA);
    ids.parent1 = await creer(A, "PARENT", "parent-un");
    ids.parentAutreClasse = await creer(A, "PARENT", "parent-autre-classe");
    ids.eleveB = await creer(B, "ELEVE", "eleve-b", ids.classeB);
    ids.parentB = await creer(B, "PARENT", "parent-b");
    await c.lierParent(A, { parentId: ids.parent1, eleveId: ids.eleve1, lien: null });
    await c.lierParent(A, { parentId: ids.parentAutreClasse, eleveId: ids.eleveAutreClasse, lien: null });
    await c.lierParent(B, { parentId: ids.parentB, eleveId: ids.eleveB, lien: null });
    // L'élève 2 s'est déjà connecté et a choisi son mot de passe.
    await prisma.user.update({ where: { id: ids.eleve2 }, data: { derniereConnexionLe: new Date(), doitChangerMdp: false } });
  }, 120_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("par défaut, seuls les élèves de la classe qui ne se sont jamais connectés reçoivent un nouveau mot de passe", async () => {
    expect(await c.compterAccesARemettre(A, "ELEVES", ids.classeA)).toEqual({ total: 2, jamaisConnectes: 1 });
    const avant = { eleve2: await hashDe(ids.eleve2), autreClasse: await hashDe(ids.eleveAutreClasse), eleveB: await hashDe(ids.eleveB), eleve1: await hashDe(ids.eleve1) };

    const r = await c.genererAccesEnMasse(A, ids.directionA, { cible: "ELEVES", classeId: ids.classeA, tous: false });
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur).toHaveLength(1);
    expect(r.valeur[0]).toMatchObject({ connexion: email("eleve-un"), email: email("eleve-un") });
    // Code d'élève : huit chiffres.
    expect(r.valeur[0].motDePasse).toMatch(/^\d{4}-\d{4}$/);

    const eleve1 = await prisma.user.findUniqueOrThrow({ where: { id: ids.eleve1 } });
    expect(eleve1.motDePasse).not.toBe(avant.eleve1);
    expect(await bcrypt.compare(r.valeur[0].motDePasse, eleve1.motDePasse)).toBe(true);
    expect(eleve1.doitChangerMdp).toBe(true);
    expect(eleve1.sessionsRevoqueesLe).not.toBeNull();

    // L'élève déjà connecté, l'autre classe et l'autre école ne bougent pas.
    expect(await hashDe(ids.eleve2)).toBe(avant.eleve2);
    expect(await hashDe(ids.eleveAutreClasse)).toBe(avant.autreClasse);
    expect(await hashDe(ids.eleveB)).toBe(avant.eleveB);
    // Première remise : la dernière étape de la mise en route est faite, pour A seulement.
    expect((await prisma.etablissement.findUniqueOrThrow({ where: { id: A } })).identifiantsDistribuesLe).not.toBeNull();
    expect((await prisma.etablissement.findUniqueOrThrow({ where: { id: B } })).identifiantsDistribuesLe).toBeNull();
  });

  it("« tous les comptes » redonne un mot de passe provisoire à la classe entière", async () => {
    const r = await c.genererAccesEnMasse(A, ids.directionA, { cible: "ELEVES", classeId: ids.classeA, tous: true });
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur.map((a) => a.connexion).sort()).toEqual([email("eleve-deux"), email("eleve-un")]);
    expect(await prisma.user.count({ where: { id: { in: [ids.eleve1, ids.eleve2] }, doitChangerMdp: true } })).toBe(2);
  });

  it("les parents d'une classe : seulement ceux dont un enfant est dans cette classe", async () => {
    const r = await c.genererAccesEnMasse(A, ids.directionA, { cible: "PARENTS", classeId: ids.classeA, tous: false });
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur.map((a) => a.connexion)).toEqual([email("parent-un")]);
    // Mot de passe d'adulte : trois groupes de lettres et chiffres.
    expect(r.valeur[0].motDePasse).toMatch(/^[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/);
  });

  it("tous les professeurs de l'établissement, et d'aucun autre", async () => {
    const r = await c.genererAccesEnMasse(A, ids.directionA, { cible: "ENSEIGNANTS", classeId: null, tous: false });
    if (!r.ok) throw new Error(r.erreur);
    expect(r.valeur.map((a) => a.connexion)).toEqual([email("enseignant-a")]);
    expect(await c.genererAccesEnMasse(B, ids.directionA, { cible: "ENSEIGNANTS", classeId: null, tous: true })).toEqual({ ok: false, erreur: "aucunAcces" });
  });

  it("la classe d'un autre établissement est refusée, et rien n'y change", async () => {
    const avant = await hashDe(ids.eleveB);
    expect(await c.genererAccesEnMasse(A, ids.directionA, { cible: "ELEVES", classeId: ids.classeB, tous: true })).toEqual({ ok: false, erreur: "classeInvalide" });
    expect(await c.genererAccesEnMasse(A, ids.directionA, { cible: "PARENTS", classeId: ids.classeB, tous: true })).toEqual({ ok: false, erreur: "classeInvalide" });
    expect(await c.compterAccesARemettre(A, "ELEVES", ids.classeB)).toBeNull();
    expect(await hashDe(ids.eleveB)).toBe(avant);
  });

  it("la vie scolaire réinitialise un élève ou un parent de son établissement, avec un mot de passe à changer", async () => {
    for (const id of [ids.eleve1, ids.parent1]) {
      const r = await c.reinitialiserParVieScolaire(A, ids.vieScolaireA, id);
      if (!r.ok) throw new Error(r.erreur);
      const compte = await prisma.user.findUniqueOrThrow({ where: { id } });
      expect(compte.doitChangerMdp).toBe(true);
      expect(await bcrypt.compare(r.valeur.motDePasse, compte.motDePasse)).toBe(true);
    }
  });

  it("la vie scolaire ne touche ni au personnel, ni à un autre établissement", async () => {
    const introuvable = { ok: false, erreur: "introuvable" };
    const cibles = [ids.directionA, ids.enseignantA, ids.vieScolaireA, ids.eleveB, ids.parentB];
    const avant = await Promise.all(cibles.map(hashDe));
    for (const id of cibles) expect(await c.reinitialiserParVieScolaire(A, ids.vieScolaireA, id)).toEqual(introuvable);
    expect(await Promise.all(cibles.map(hashDe))).toEqual(avant);

    const liste = await c.listerPourVieScolaire(A, "ELEVE");
    expect(liste.map((u) => u.id).sort()).toEqual([ids.eleve1, ids.eleve2, ids.eleveAutreClasse].sort());
    expect((await c.listerPourVieScolaire(A, "PARENT")).map((u) => u.id).sort()).toEqual([ids.parent1, ids.parentAutreClasse].sort());
  });

  it("à la création comme à la réinitialisation, tous les rôles doivent changer leur mot de passe à la première connexion", async () => {
    const comptes = await prisma.user.findMany({ where: { etablissementId: A, id: { not: ids.eleve2 } }, select: { role: true, doitChangerMdp: true } });
    expect(new Set(comptes.map((u) => u.role))).toEqual(new Set(["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"]));
    expect(comptes.every((u) => u.doitChangerMdp)).toBe(true);
  });
});
