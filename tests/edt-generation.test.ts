// Générateur d'emploi du temps, vérifié sur la base de développement avec deux
// établissements jetables (supprimés à la fin). Sans DATABASE_URL (ou en
// production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("générateur d'emploi du temps : réglages, proposition, application, cloisonnement", () => {
  let g: typeof import("../lib/edt-generation");
  let e: typeof import("../lib/edt");
  let c: typeof import("../lib/comptes");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-gen-a-${suffixe}`;
  const B = `test-gen-b-${suffixe}`;
  const ids: Record<string, string> = {};

  async function preparer(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId, libelle: "2026-2027", dateDebut: new Date("2026-09-15"), dateFin: new Date("2027-06-30"), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    const matiere = (code: string) => prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } });
    return { c1: (await classe("7 B 1")).id, c2: (await classe("7 B 2")).id, maths: (await matiere("MATH")).id, arabe: (await matiere("ARAB")).id };
  }
  async function prof(cle: string, etablissementId: string) {
    const r = await c.creerCompte(etablissementId, { role: "ENSEIGNANT", nom: cle, prenom: "Test", nomAr: null, prenomAr: null, email: `${cle}-${suffixe}@test-gen.invalid`, classeId: null });
    if (!r.ok) throw new Error(r.erreur);
    ids[cle] = (await prisma.user.findFirstOrThrow({ where: { OR: [{ email: r.valeur.connexion }, { identifiant: r.valeur.connexion }] } })).id;
  }
  const cours = async (cle: string, classeId: string, matiereId: string, enseignant: string) => {
    ids[cle] = (await prisma.enseignement.create({ data: { classeId, matiereId, enseignantId: ids[enseignant] } })).id;
  };

  beforeAll(async () => {
    g = await import("../lib/edt-generation");
    e = await import("../lib/edt");
    c = await import("../lib/comptes");
    prisma = (await import("../lib/prisma")).prisma;
    const x = await preparer(A);
    const y = await preparer(B);
    Object.assign(ids, { c1: x.c1, c2: x.c2, cB: y.c1 });
    await prof("profMaths", A);
    await prof("profArabe", A);
    await prof("profB", B);
    await cours("mathsC1", x.c1, x.maths, "profMaths");
    await cours("arabeC1", x.c1, x.arabe, "profArabe");
    await cours("mathsC2", x.c2, x.maths, "profMaths");
    await cours("arabeC2", x.c2, x.arabe, "profArabe");
    await cours("mathsB", y.c1, y.maths, "profB");
  }, 180_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("le cadre de la semaine est propre à chaque établissement", async () => {
    expect((await g.lireCadreEdt(A)).jours).toEqual([1, 2, 3, 4, 5, 6]);
    await g.enregistrerCadreEdt(A, { jours: [1, 2, 3, 4, 5], debut: 8, fin: 17, pauseDebut: 12, pauseFin: 13, apresMidisLibres: [3], maxParJour: 7 });
    expect(await g.lireCadreEdt(A)).toEqual({ jours: [1, 2, 3, 4, 5], debut: 8, fin: 17, pauseDebut: 12, pauseFin: 13, apresMidisLibres: [3], maxParJour: 7 });
    expect((await g.lireCadreEdt(B)).jours).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("les heures d'une classe ne s'enregistrent que pour ses cours, et se copient au niveau", async () => {
    // Le cours d'une autre classe et celui d'un autre établissement sont ignorés.
    expect(await g.enregistrerVolumes(A, ids.c1, [{ id: ids.mathsC1, heures: 4, seance: 2 }, { id: ids.arabeC1, heures: 5, seance: 1 }, { id: ids.mathsC2, heures: 9, seance: 1 }, { id: ids.mathsB, heures: 9, seance: 1 }])).toBe(2);
    expect(await g.enregistrerVolumes(B, ids.c1, [{ id: ids.mathsC1, heures: 9, seance: 1 }])).toBe(0);
    expect((await g.volumesDeLaClasse(A, ids.c1)).map((x) => [x.heuresHebdo, x.seanceEdt]).sort()).toEqual([[4, 2], [5, 1]]);
    expect(await g.volumesDeLaClasse(B, ids.c1)).toEqual([]);
    expect((await prisma.enseignement.findUniqueOrThrow({ where: { id: ids.mathsB } })).heuresHebdo).toBe(0);

    expect(await g.copierVolumesAuNiveau(B, ids.c1)).toBe(0);
    expect(await g.copierVolumesAuNiveau(A, ids.c1)).toBe(1);
    expect((await g.volumesDeLaClasse(A, ids.c2)).map((x) => [x.heuresHebdo, x.seanceEdt]).sort()).toEqual([[4, 2], [5, 1]]);
    expect((await prisma.enseignement.findUniqueOrThrow({ where: { id: ids.mathsB } })).heuresHebdo).toBe(0);
  });

  it("les indisponibilités ne se règlent que pour un enseignant de l'établissement", async () => {
    expect(await g.enregistrerIndisponibilites(B, ids.profMaths, [{ jour: 1, heure: 8 }])).toBe(false);
    expect(await g.enregistrerIndisponibilites(A, ids.profMaths, [{ jour: 1, heure: 8 }, { jour: 1, heure: 9 }, { jour: 1, heure: 8 }])).toBe(true);
    expect(await g.indisponibilitesDe(A, ids.profMaths)).toHaveLength(2);
    expect(await g.indisponibilitesDe(B, ids.profMaths)).toEqual([]);
    expect((await g.enseignantsDuGenerateur(A)).map((x) => [x.heures, x.indisponibles]).sort()).toEqual([[10, 0], [8, 2]].sort());
    expect((await g.enseignantsDuGenerateur(B)).map((x) => x.heures)).toEqual([0]);
  });

  it("la proposition n'écrit rien ; l'appliquer place les cours autour de ceux posés à la main", async () => {
    // Un cours placé à la main : il reste, et ses deux heures ne sont plus à placer.
    expect(await e.ajouterCreneau(A, { enseignementId: ids.mathsC1, jour: 2, heure: 8, duree: 2, salle: "" })).toMatchObject({ ok: true });
    const donnees = await g.proposerEdt(A, { graine: 1, mode: "completer" });
    expect(donnees.proposition.heuresAPlacer).toBe(18 - 2);
    expect(donnees.proposition.nonPlaces).toEqual([]);
    expect(donnees.alertes).toEqual([]);
    expect(await prisma.creneauEdt.count({ where: { etablissementId: A } })).toBe(1);
    // L'autre établissement n'a aucune heure renseignée : rien à proposer.
    expect((await g.proposerEdt(B, { graine: 1, mode: "completer" })).proposition.places).toEqual([]);

    const resultat = await g.appliquerEdt(A, { graine: 1, mode: "completer" });
    expect(resultat).toEqual({ places: donnees.proposition.places.length, nonPlaces: 0 });
    const creneaux = await prisma.creneauEdt.findMany({ where: { etablissementId: A }, select: { enseignementId: true, jour: true, heure: true, duree: true, genere: true } });
    expect(creneaux.reduce((somme, x) => somme + x.duree, 0)).toBe(18);
    expect(creneaux.filter((x) => !x.genere)).toEqual([{ enseignementId: ids.mathsC1, jour: 2, heure: 8, duree: 2, genere: false }]);
    // Cadre et indisponibilités respectés : pas de samedi, pas de mercredi après-midi, pas le lundi de 8 h à 10 h pour les mathématiques.
    expect(creneaux.every((x) => x.jour <= 5 && x.heure + x.duree <= 17 && !(x.heure < 13 && x.heure + x.duree > 12) && !(x.jour === 3 && x.heure >= 12))).toBe(true);
    expect(creneaux.some((x) => [ids.mathsC1, ids.mathsC2].includes(x.enseignementId) && x.jour === 1 && x.heure < 10)).toBe(false);
    expect(await prisma.creneauEdt.count({ where: { etablissementId: B } })).toBe(0);
    // Tout est placé : une nouvelle proposition n'a plus rien à faire.
    expect((await g.proposerEdt(A, { graine: 1, mode: "completer" })).proposition.heuresAPlacer).toBe(0);
  });

  it("refaire remplace les cours générés, effacer les retire ; le cours posé à la main reste", async () => {
    expect((await g.proposerEdt(A, { graine: 2, mode: "refaire" })).proposition.heuresAPlacer).toBe(16);
    await g.appliquerEdt(A, { graine: 2, mode: "refaire" });
    expect((await prisma.creneauEdt.findMany({ where: { etablissementId: A }, select: { duree: true } })).reduce((somme, x) => somme + x.duree, 0)).toBe(18);
    // Depuis un autre établissement, rien ne s'efface.
    expect(await g.effacerCoursGeneres(B)).toBe(0);
    expect(await g.effacerCoursGeneres(A)).toBeGreaterThan(0);
    expect(await prisma.creneauEdt.findMany({ where: { etablissementId: A }, select: { enseignementId: true, genere: true } })).toEqual([{ enseignementId: ids.mathsC1, genere: false }]);
  });
});
