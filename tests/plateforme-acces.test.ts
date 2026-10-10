// Console de la plateforme et abonnement : vérifiés sur la base de
// développement avec deux établissements et un administrateur jetables
// (supprimés à la fin). Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { aujourdHui } from "../lib/absences-regles";

// Session simulée : lib/acces.ts relit ensuite tout en base, comme en vrai.
const session: { id: string | null } = { id: null };
vi.mock("@/auth", () => ({ auth: async () => (session.id ? { user: { id: session.id } } : null) }));

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("plateforme : console réservée, abonnement, journal", () => {
  let p: typeof import("../lib/plateforme");
  let c: typeof import("../lib/comptes");
  let compte: typeof import("../lib/acces-compte");
  let acces: typeof import("../lib/acces");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const email = (nom: string) => `${nom}-${suffixe}@test-plateforme.invalid`;
  const ids = { admin: "", adminSuspendu: "", A: "", B: "", directionA: "", enseignantA: "", eleveA: "", parentA: "", vieScolaireA: "", directionB: "", eleveB: "", demande: "" };
  let motDePasseDirectionA = "";

  // Le jour courant est celui de la Tunisie, comme dans lib/abonnement-regles.ts : avec le
  // jour UTC, ce fichier échouait entre 23 h et minuit UTC (déjà le lendemain à Tunis).
  const jourRelatif = (jours: number) => new Date(aujourdHui().getTime() + jours * 86_400_000);
  const etablissement = (nom: string, finDans: number | null) => ({
    nom,
    nomAr: null,
    ville: "Test",
    pays: "Tunisie",
    langueDefaut: "AR" as const,
    type: "COLLEGE" as const,
    annee: { dateDebut: new Date("2026-09-15"), dateFin: new Date("2027-06-30") },
    formule: "GESTION" as const,
    abonnementStatut: "ACTIF" as const,
    abonnementFinLe: finDans === null ? null : jourRelatif(finDans),
    nbElevesPrevu: 100,
    direction: { nom: "Direction", prenom: "Test", email: email(`direction-${nom}`) },
  });

  async function idDe(connexion: string) {
    return (await prisma.user.findFirstOrThrow({ where: { OR: [{ email: connexion }, { identifiant: connexion }] } })).id;
  }
  async function creer(etablissementId: string, role: "VIE_SCOLAIRE" | "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null) {
    const r = await c.creerCompte(etablissementId, { role, nom, prenom: "Test", nomAr: null, prenomAr: null, email: email(nom), classeId });
    if (!r.ok) throw new Error(r.erreur);
    return idDe(r.valeur.connexion);
  }
  async function classeDe(etablissementId: string) {
    const annee = await prisma.anneeScolaire.findFirstOrThrow({ where: { etablissementId } });
    const niveau = await prisma.niveau.findFirstOrThrow({ where: { etablissementId, code: "C7" } });
    return (await prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } })).id;
  }
  const journalDe = (action: string, etablissementId: string) => prisma.journalPlateforme.findMany({ where: { acteurId: ids.admin, action, etablissementId } });

  beforeAll(async () => {
    p = await import("../lib/plateforme");
    c = await import("../lib/comptes");
    compte = await import("../lib/acces-compte");
    acces = await import("../lib/acces");
    prisma = (await import("../lib/prisma")).prisma;

    const hash = await bcrypt.hash("inutile", 4);
    ids.admin = (await prisma.user.create({ data: { email: email("admin"), nom: "Admin", prenom: "Test", role: "SUPER_ADMIN", motDePasse: hash } })).id;
    ids.adminSuspendu = (
      await prisma.user.create({ data: { email: email("admin-suspendu"), nom: "Ancien", role: "SUPER_ADMIN", statut: "SUSPENDU", motDePasse: hash } })
    ).id;

    const a = await p.creerEtablissementPlateforme(ids.admin, etablissement(`test-plateforme-a-${suffixe}`, null));
    const b = await p.creerEtablissementPlateforme(ids.admin, etablissement(`test-plateforme-b-${suffixe}`, 10));
    if (!a.ok || !b.ok) throw new Error("création impossible");
    ids.A = a.valeur.id;
    ids.B = b.valeur.id;
    motDePasseDirectionA = a.valeur.acces.motDePasse;
    ids.directionA = await idDe(a.valeur.acces.connexion);
    ids.directionB = await idDe(b.valeur.acces.connexion);

    const classeA = await classeDe(ids.A);
    const classeB = await classeDe(ids.B);
    ids.vieScolaireA = await creer(ids.A, "VIE_SCOLAIRE", "vie-scolaire-a");
    ids.enseignantA = await creer(ids.A, "ENSEIGNANT", "enseignant-a");
    ids.eleveA = await creer(ids.A, "ELEVE", "eleve-a", classeA);
    ids.parentA = await creer(ids.A, "PARENT", "parent-a");
    ids.eleveB = await creer(ids.B, "ELEVE", "eleve-b", classeB);

    ids.demande = (
      await prisma.demande.create({
        data: { nomEtablissement: `test-plateforme-${suffixe}`, type: "ECOLE", ville: "Test", contactNom: "Test", telephone: "+216 70 000 000", email: email("demande") },
      })
    ).id;
  }, 120_000);

  afterAll(async () => {
    await prisma.demande.deleteMany({ where: { id: ids.demande } });
    await prisma.journalPlateforme.deleteMany({ where: { acteurId: { in: [ids.admin, ids.adminSuspendu] } } });
    await prisma.user.deleteMany({ where: { etablissementId: { in: [ids.A, ids.B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [ids.A, ids.B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [ids.A, ids.B] } } });
    await prisma.user.deleteMany({ where: { id: { in: [ids.admin, ids.adminSuspendu] } } });
    await prisma.$disconnect();
  }, 60_000);

  const comptesDeA = () => [ids.directionA, ids.vieScolaireA, ids.enseignantA, ids.eleveA, ids.parentA];

  it("la création ouvre l'établissement, son année, ses trimestres et un compte de direction à mot de passe provisoire", async () => {
    const etab = await prisma.etablissement.findUniqueOrThrow({
      where: { id: ids.A },
      include: { anneesScolaires: { include: { periodes: true } }, _count: { select: { niveaux: true } } },
    });
    expect(etab).toMatchObject({ langueDefaut: "AR", formule: "GESTION", abonnementStatut: "ACTIF", nbElevesPrevu: 100, pays: "Tunisie" });
    expect(etab.anneesScolaires).toHaveLength(1);
    expect(etab.anneesScolaires[0]).toMatchObject({ libelle: "2026-2027", courante: true });
    expect(etab.anneesScolaires[0].periodes).toHaveLength(3);
    expect(etab._count.niveaux).toBeGreaterThan(0);

    const direction = await prisma.user.findUniqueOrThrow({ where: { id: ids.directionA } });
    expect(direction).toMatchObject({ role: "DIRECTION", doitChangerMdp: true, langue: "AR", etablissementId: ids.A });
    expect(direction.motDePasse).not.toBe(motDePasseDirectionA);
    expect(await bcrypt.compare(motDePasseDirectionA, direction.motDePasse)).toBe(true);
  });

  it("une adresse de direction déjà prise refuse la création, sans rien créer", async () => {
    const avant = await prisma.etablissement.count();
    const doublon = { ...etablissement(`test-plateforme-c-${suffixe}`, null), direction: { nom: "X", prenom: null, email: email(`direction-test-plateforme-a-${suffixe}`) } };
    expect(await p.creerEtablissementPlateforme(ids.admin, doublon)).toEqual({ ok: false, erreur: "emailUtilise" });
    expect(await prisma.etablissement.count()).toBe(avant);
  });

  it("aucune fonction de la console ne répond à un compte d'établissement, à un administrateur suspendu ou à un inconnu", async () => {
    const reglage = { formule: "GESTION" as const, abonnementStatut: "SUSPENDU" as const, abonnementFinLe: null, nbElevesPrevu: null };
    const fiche = { nom: "Piraté", nomAr: null, ville: "X", pays: "X", langueDefaut: "FR" as const };
    for (const intrus of [ids.directionA, ids.vieScolaireA, ids.enseignantA, ids.eleveA, ids.parentA, ids.directionB, ids.adminSuspendu, "inconnu"]) {
      const appels: (() => Promise<unknown>)[] = [
        () => p.tableauDeBord(intrus),
        () => p.statistiquesParEtablissement(intrus),
        () => p.listerDemandes(intrus),
        () => p.compterDemandes(intrus),
        () => p.lireDemande(intrus, ids.demande),
        () => p.mettreAJourDemande(intrus, ids.demande, { statut: "REFUSEE", notes: null }),
        () => p.listerEtablissementsPlateforme(intrus),
        () => p.lireEtablissementPlateforme(intrus, ids.B),
        () => p.creerEtablissementPlateforme(intrus, etablissement(`test-plateforme-intrus-${suffixe}`, null)),
        () => p.modifierEtablissementPlateforme(intrus, ids.B, fiche),
        () => p.reglerAbonnement(intrus, ids.B, reglage),
        () => p.suspendreEtablissement(intrus, ids.B),
        () => p.reactiverEtablissement(intrus, ids.B),
        () => p.ajouterDirection(intrus, ids.B, { nom: "Intrus", prenom: null, email: email("intrus") }),
        () => p.reinitialiserDirection(intrus, ids.B, ids.directionB),
        () => p.changerStatutDirection(intrus, ids.B, ids.directionB, "SUSPENDU"),
        () => p.listerJournal(intrus),
      ];
      for (const appel of appels) await expect(appel()).rejects.toBeInstanceOf(compte.AccesRefuse);
    }
    // Rien n'a bougé.
    expect(await prisma.etablissement.findUniqueOrThrow({ where: { id: ids.B } })).toMatchObject({ abonnementStatut: "ACTIF", ville: "Test" });
    expect(await prisma.demande.findUniqueOrThrow({ where: { id: ids.demande } })).toMatchObject({ statut: "NOUVELLE" });
    expect(await prisma.user.count({ where: { email: email("intrus") } })).toBe(0);
    expect(await prisma.etablissement.count({ where: { nom: `test-plateforme-intrus-${suffixe}` } })).toBe(0);
  });

  it("les statistiques comptent, école par école, les comptes, les connexions et les saisies", async () => {
    const maintenant = new Date();
    await prisma.user.update({ where: { id: ids.eleveA }, data: { derniereConnexionLe: maintenant } });
    await prisma.user.update({ where: { id: ids.enseignantA }, data: { derniereConnexionLe: new Date(maintenant.getTime() - 20 * 86_400_000) } });

    const stats = await p.statistiquesParEtablissement(ids.admin, maintenant);
    const a = stats.etablissements.find((e) => e.id === ids.A);
    const b = stats.etablissements.find((e) => e.id === ids.B);
    // A : direction, vie scolaire, enseignant, élève, parent. Deux se sont déjà connectés, un seul depuis 7 jours.
    expect(a).toMatchObject({ eleves: 1, enseignants: 1, parents: 1, personnel: 2, classes: 1, comptes: 5, dejaConnectes: 2, tauxActivation: 40, connectesRecemment: 1, appels: 0, seances: 0, notes: 0, absences: 0 });
    expect(a?.derniereConnexionLe?.getTime()).toBe(maintenant.getTime());
    // B : la direction et un élève, personne ne s'est connecté. Rien de A n'y est compté.
    expect(b).toMatchObject({ eleves: 1, enseignants: 0, parents: 0, personnel: 1, comptes: 2, dejaConnectes: 0, tauxActivation: 0, connectesRecemment: 0, derniereConnexionLe: null });
    // La plus active passe devant ; l'établissement de démonstration n'y figure pas.
    expect(stats.etablissements.indexOf(a!)).toBeLessThan(stats.etablissements.indexOf(b!));
    const demos = await prisma.etablissement.findMany({ where: { estDemo: true }, select: { id: true } });
    for (const d of demos) expect(stats.etablissements.some((e) => e.id === d.id)).toBe(false);
    expect(stats.totaux.eleves).toBeGreaterThanOrEqual(2);

    // Un compte suspendu ne compte plus.
    await prisma.user.update({ where: { id: ids.parentA }, data: { statut: "SUSPENDU" } });
    const apres = (await p.statistiquesParEtablissement(ids.admin, maintenant)).etablissements.find((e) => e.id === ids.A);
    expect(apres).toMatchObject({ parents: 0, comptes: 4, tauxActivation: 50 });
    await prisma.user.update({ where: { id: ids.parentA }, data: { statut: "ACTIF" } });
  }, 60_000);

  it("le tableau de bord compte les établissements, les élèves actifs et les échéances des 30 jours", async () => {
    const bord = await p.tableauDeBord(ids.admin);
    expect(bord.expirent.find((e) => e.id === ids.B)).toMatchObject({ jours: 10 });
    // A n'a pas d'échéance : il n'est pas annoncé.
    expect(bord.expirent.some((e) => e.id === ids.A)).toBe(false);

    await p.suspendreEtablissement(ids.admin, ids.B);
    const apres = await p.tableauDeBord(ids.admin);
    expect(apres.etablissements).toBe(bord.etablissements);
    expect(apres.ouverts).toBe(bord.ouverts - 1);
    expect(apres.elevesActifs).toBe(bord.elevesActifs - 1);
    expect(apres.expirent.some((e) => e.id === ids.B)).toBe(false);
    expect(await p.reactiverEtablissement(ids.admin, ids.B)).toEqual({ ok: true, valeur: undefined });
  });

  it("un établissement suspendu : aucun de ses comptes ne lit ni n'écrit plus, les autres ne sont pas touchés, rien n'est effacé", async () => {
    const comptesAvant = await prisma.user.count({ where: { etablissementId: ids.A } });
    const classesAvant = await prisma.classe.count({ where: { etablissementId: ids.A } });

    // Avant : tout le monde entre.
    for (const id of comptesDeA()) expect((await compte.chargerCompte(id)).type).toBe("ok");

    expect(await p.suspendreEtablissement(ids.admin, ids.A)).toEqual({ ok: true, valeur: undefined });

    const roles = ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"] as const;
    for (const [i, id] of comptesDeA().entries()) {
      expect(await compte.chargerCompte(id)).toEqual({ type: "etablissementFerme", motif: "SUSPENDU", role: roles[i] });

      // Les gardes de lib/acces.ts, par lesquelles passent toutes les pages, actions et routes.
      session.id = id;
      expect(await acces.utilisateurCourant()).toBeNull(); // lectures des routes API
      expect(await acces.autoriserEcriture()).toBeNull(); // toute écriture
      expect(await acces.autoriserEcriture(roles[i])).toBeNull();
      await expect(acces.exigerConnexion()).rejects.toMatchObject({ digest: expect.stringContaining("/acces-suspendu") });
      await expect(acces.exigerRole(roles[i])).rejects.toMatchObject({ digest: expect.stringContaining("/acces-suspendu") });
    }

    // « Mot de passe oublié » en libre-service : refusé lui aussi, avec le message habituel.
    await prisma.user.update({ where: { id: ids.eleveA }, data: { dateNaissance: new Date("2014-03-05") } });
    const reinit = await import("../lib/reinitialisation-mdp");
    await expect(reinit.demanderReinitMdp({ email: email("eleve-a"), dateNaissance: "2014-03-05" })).rejects.toBeInstanceOf(reinit.ReinitMdpError);
    expect(await prisma.tokenReinitMdp.count({ where: { userId: ids.eleveA } })).toBe(0);

    // L'autre établissement et l'administrateur ne sont pas touchés.
    session.id = ids.eleveB;
    expect(await acces.exigerRole("ELEVE")).toMatchObject({ id: ids.eleveB, etablissementId: ids.B });
    session.id = ids.admin;
    expect(await acces.exigerRole("SUPER_ADMIN")).toMatchObject({ id: ids.admin, etablissementId: null });
    session.id = null;

    // Aucune donnée effacée, aucun compte suspendu individuellement.
    expect(await prisma.user.count({ where: { etablissementId: ids.A } })).toBe(comptesAvant);
    expect(await prisma.user.count({ where: { etablissementId: ids.A, statut: "ACTIF" } })).toBe(comptesAvant);
    expect(await prisma.classe.count({ where: { etablissementId: ids.A } })).toBe(classesAvant);
    expect(await journalDe("ETABLISSEMENT_SUSPENDU", ids.A)).toHaveLength(1);
  });

  it("la réactivation rouvre l'accès, et elle est journalisée", async () => {
    expect(await p.reactiverEtablissement(ids.admin, ids.A)).toEqual({ ok: true, valeur: undefined });
    for (const id of comptesDeA()) expect((await compte.chargerCompte(id)).type).toBe("ok");
    session.id = ids.directionA;
    expect(await acces.autoriserEcriture("DIRECTION")).toMatchObject({ id: ids.directionA });
    session.id = null;
    expect(await journalDe("ETABLISSEMENT_REACTIVE", ids.A)).toHaveLength(1);
    // Et le libre-service refonctionne.
    const reinit = await import("../lib/reinitialisation-mdp");
    expect((await reinit.demanderReinitMdp({ email: email("eleve-a"), dateNaissance: "2014-03-05" })).token).toMatch(/^[0-9a-f]{64}$/);
  });

  it("un abonnement dont la date est passée ferme l'accès tout seul, et ne se réactive pas sans nouvelle date", async () => {
    await prisma.etablissement.update({ where: { id: ids.A }, data: { abonnementStatut: "ACTIF", abonnementFinLe: jourRelatif(-2) } });
    expect(await compte.chargerCompte(ids.eleveA)).toEqual({ type: "etablissementFerme", motif: "EXPIRE", role: "ELEVE" });
    session.id = ids.enseignantA;
    expect(await acces.autoriserEcriture("ENSEIGNANT")).toBeNull();
    session.id = null;

    expect(await p.reactiverEtablissement(ids.admin, ids.A)).toEqual({ ok: false, erreur: "finPassee" });
    const reglage = { formule: "GESTION_AVANCEE" as const, abonnementStatut: "ACTIF" as const, abonnementFinLe: jourRelatif(200), nbElevesPrevu: 120 };
    expect(await p.reglerAbonnement(ids.admin, ids.A, reglage)).toEqual({ ok: true, valeur: undefined });
    expect((await compte.chargerCompte(ids.eleveA)).type).toBe("ok");
    expect(await prisma.etablissement.findUniqueOrThrow({ where: { id: ids.A } })).toMatchObject({ formule: "GESTION_AVANCEE", nbElevesPrevu: 120 });
    // Expiré → ouvert : journalisé comme une réouverture.
    expect(await journalDe("ETABLISSEMENT_REACTIVE", ids.A)).toHaveLength(2);
  });

  it("l'établissement de démonstration n'a pas d'abonnement à régler", async () => {
    await prisma.etablissement.update({ where: { id: ids.B }, data: { estDemo: true } });
    expect(await p.suspendreEtablissement(ids.admin, ids.B)).toEqual({ ok: false, erreur: "demo" });
    await prisma.etablissement.update({ where: { id: ids.B }, data: { estDemo: false } });
  });

  it("l'administrateur n'agit que sur des comptes de direction, dans le bon établissement", async () => {
    const introuvable = { ok: false, erreur: "introuvable" };
    expect(await p.reinitialiserDirection(ids.admin, ids.A, ids.eleveA)).toEqual(introuvable);
    expect(await p.reinitialiserDirection(ids.admin, ids.A, ids.directionB)).toEqual(introuvable);
    expect(await p.changerStatutDirection(ids.admin, ids.A, ids.enseignantA, "SUSPENDU")).toEqual(introuvable);
    expect(await p.changerStatutDirection(ids.admin, ids.A, ids.directionB, "SUSPENDU")).toEqual(introuvable);
    expect(await prisma.user.count({ where: { id: { in: [ids.enseignantA, ids.directionB] }, statut: "ACTIF" } })).toBe(2);
  });

  it("réinitialiser un mot de passe de direction : nouveau mot de passe provisoire, journalisé sans le mot de passe", async () => {
    const r = await p.reinitialiserDirection(ids.admin, ids.A, ids.directionA);
    if (!r.ok) throw new Error(r.erreur);
    const direction = await prisma.user.findUniqueOrThrow({ where: { id: ids.directionA } });
    expect(direction.doitChangerMdp).toBe(true);
    expect(await bcrypt.compare(r.valeur.motDePasse, direction.motDePasse)).toBe(true);
    expect(await bcrypt.compare(motDePasseDirectionA, direction.motDePasse)).toBe(false);

    const lignes = await journalDe("DIRECTION_MDP_REINITIALISE", ids.A);
    expect(lignes).toHaveLength(1);
    expect(lignes[0]).toMatchObject({ cible: email(`direction-test-plateforme-a-${suffixe}`), acteurNom: "Test Admin" });
    const journal = JSON.stringify(await prisma.journalPlateforme.findMany({ where: { acteurId: ids.admin } }));
    expect(journal).not.toContain(r.valeur.motDePasse);
    expect(journal).not.toContain(motDePasseDirectionA);
  });

  it("création, modification, suspension et comptes de direction laissent chacun une ligne au journal", async () => {
    expect(await journalDe("ETABLISSEMENT_CREE", ids.A)).toHaveLength(1);
    expect(await p.modifierEtablissementPlateforme(ids.admin, ids.A, { nom: `test-plateforme-a-${suffixe}`, nomAr: "اختبار", ville: "Tunis", pays: "Tunisie", langueDefaut: "FR" })).toEqual({ ok: true, valeur: undefined });
    expect(await journalDe("ETABLISSEMENT_MODIFIE", ids.A)).toHaveLength(1);

    const ajout = await p.ajouterDirection(ids.admin, ids.A, { nom: "Adjointe", prenom: "Test", email: email("direction-adjointe") });
    expect(ajout.ok).toBe(true);
    expect(await journalDe("DIRECTION_AJOUTEE", ids.A)).toHaveLength(1);
    const adjointe = await idDe(email("direction-adjointe"));
    expect(await p.changerStatutDirection(ids.admin, ids.A, adjointe, "SUSPENDU")).toEqual({ ok: true, valeur: undefined });
    expect(await journalDe("DIRECTION_SUSPENDUE", ids.A)).toHaveLength(1);

    const journal = await p.listerJournal(ids.admin);
    expect(journal[0]).toMatchObject({ action: "DIRECTION_SUSPENDUE", etablissementId: ids.A, cible: email("direction-adjointe") });
    const fiche = await p.lireEtablissementPlateforme(ids.admin, ids.A);
    expect(fiche?.journal.every((l) => l.etablissementId === ids.A)).toBe(true);
    // La fiche de la console ne montre que des comptes de direction.
    expect(fiche?.utilisateurs.map((u) => u.id).sort()).toEqual([ids.directionA, adjointe].sort());
  });

  it("le suivi d'une demande : statut et notes, changement de statut journalisé", async () => {
    expect(await p.mettreAJourDemande(ids.admin, ids.demande, { statut: "CONTACTEE", notes: "Rappeler jeudi" })).toEqual({ ok: true, valeur: undefined });
    expect(await prisma.demande.findUniqueOrThrow({ where: { id: ids.demande } })).toMatchObject({ statut: "CONTACTEE", notes: "Rappeler jeudi" });
    expect((await p.listerDemandes(ids.admin, "CONTACTEE")).some((d) => d.id === ids.demande)).toBe(true);
    expect((await p.listerDemandes(ids.admin, "NOUVELLE")).some((d) => d.id === ids.demande)).toBe(false);
    expect(await prisma.journalPlateforme.count({ where: { acteurId: ids.admin, action: "DEMANDE_MISE_A_JOUR" } })).toBe(1);
    expect(await p.mettreAJourDemande(ids.admin, "inconnue", { statut: "REFUSEE", notes: null })).toEqual({ ok: false, erreur: "introuvable" });
  });
});
