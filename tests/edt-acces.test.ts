// Emploi du temps et appel par créneau, vérifiés sur la base de développement
// avec deux établissements jetables (supprimés à la fin). Sans DATABASE_URL
// (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("emploi du temps : conflits, lecture, appel pendant le cours seulement", () => {
  let e: typeof import("../lib/edt");
  let a: typeof import("../lib/absences");
  let c: typeof import("../lib/comptes");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-edt-a-${suffixe}`;
  const B = `test-edt-b-${suffixe}`;
  const email = (nom: string) => `${nom}-${suffixe}@test-edt.invalid`;
  const ids: Record<string, string> = {};

  // Un samedi : jour 6. À 08:00 UTC il est 09:00 à Tunis.
  const samedi = new Date("2026-10-10T00:00:00Z");
  const aHeureDeTunis = (h: number, m = 0) => new Date(Date.UTC(2026, 9, 10, h - 1, m));

  async function preparer(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId, libelle: "2026-2027", dateDebut: new Date("2026-09-15"), dateFin: new Date("2027-06-30"), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    const matiere = (code: string) => prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } });
    return { c1: (await classe("7 B 1")).id, c2: (await classe("7 B 2")).id, maths: (await matiere("MATH")).id, arabe: (await matiere("ARAB")).id };
  }
  async function creer(cle: string, etablissementId: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT", classeId: string | null = null) {
    const r = await c.creerCompte(etablissementId, { role, nom: cle, prenom: "Test", nomAr: null, prenomAr: null, email: email(cle), classeId });
    if (!r.ok) throw new Error(r.erreur);
    ids[cle] = (await prisma.user.findFirstOrThrow({ where: { OR: [{ email: r.valeur.connexion }, { identifiant: r.valeur.connexion }] } })).id;
  }
  const cours = async (cle: string, classeId: string, matiereId: string, enseignant: string) => {
    ids[cle] = (await prisma.enseignement.create({ data: { classeId, matiereId, enseignantId: ids[enseignant] } })).id;
  };
  const creneau = (enseignement: string, jour: number, heure: number, duree = 1, salle = "") => ({ enseignementId: ids[enseignement], jour, heure, duree, salle });

  beforeAll(async () => {
    e = await import("../lib/edt");
    a = await import("../lib/absences");
    c = await import("../lib/comptes");
    prisma = (await import("../lib/prisma")).prisma;

    const x = await preparer(A);
    const y = await preparer(B);
    Object.assign(ids, { c1: x.c1, c2: x.c2, maths: x.maths, arabe: x.arabe, cB: y.c1, mathsB: y.maths });
    await creer("prof", A, "ENSEIGNANT");
    await creer("profArabe", A, "ENSEIGNANT");
    await creer("profSansEdt", A, "ENSEIGNANT");
    await creer("eleve", A, "ELEVE", x.c1);
    await creer("eleveAutreClasse", A, "ELEVE", x.c2);
    await creer("parent", A, "PARENT");
    await creer("profB", B, "ENSEIGNANT");
    await prisma.lienParentEleve.create({ data: { parentId: ids.parent, eleveId: ids.eleve } });
    await cours("mathsC1", x.c1, x.maths, "prof");
    await cours("mathsC2", x.c2, x.maths, "prof");
    await cours("arabeC1", x.c1, x.arabe, "profArabe");
    await cours("arabeC2", x.c2, x.arabe, "profSansEdt");
    await cours("mathsB", y.c1, y.maths, "profB");
  }, 180_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("la direction place des cours ; la classe, l'enseignant et la salle ne sont jamais pris deux fois", async () => {
    expect(await e.ajouterCreneau(A, creneau("mathsC1", 6, 10, 2, "Salle 1"))).toEqual({ ok: true, valeur: undefined });
    // La classe a déjà cours de 10 h à 12 h.
    expect(await e.ajouterCreneau(A, creneau("arabeC1", 6, 11))).toEqual({ ok: false, erreur: "classeOccupee" });
    // L'enseignant est déjà devant une autre classe.
    expect(await e.ajouterCreneau(A, creneau("mathsC2", 6, 10))).toEqual({ ok: false, erreur: "enseignantOccupe" });
    // La salle est prise, même écrite autrement.
    expect(await e.ajouterCreneau(A, creneau("arabeC2", 6, 11, 1, "salle 1"))).toEqual({ ok: false, erreur: "salleOccupee" });
    // Un cours qui suit, ou un autre jour, passe.
    expect(await e.ajouterCreneau(A, creneau("arabeC1", 6, 12))).toMatchObject({ ok: true });
    expect(await e.ajouterCreneau(A, creneau("mathsC2", 1, 10, 1, "Salle 1"))).toMatchObject({ ok: true });
    // Le cours d'un autre établissement ne se place pas ici.
    expect(await e.ajouterCreneau(A, creneau("mathsB", 2, 8))).toEqual({ ok: false, erreur: "introuvable" });
    expect(await prisma.creneauEdt.count({ where: { etablissementId: A } })).toBe(3);
  });

  it("chacun lit son emploi du temps, et lui seul", async () => {
    expect((await e.edtDeLaClasse(A, ids.c1)).map((x) => x.heure)).toEqual([10, 12]);
    expect((await e.edtDeLEnseignant(A, ids.prof)).map((x) => [x.jour, x.heure])).toEqual([[1, 10], [6, 10]]);
    expect(await e.edtDeLEleve(A, ids.eleve)).toHaveLength(2);
    expect((await e.edtDeLEleve(A, ids.eleveAutreClasse)).map((x) => x.jour)).toEqual([1]);
    expect(await e.edtDeLEnfant(A, ids.parent, ids.eleve)).toHaveLength(2);
    // Un élève qui n'est pas le sien, ou un autre établissement.
    expect(await e.edtDeLEnfant(A, ids.parent, ids.eleveAutreClasse)).toBeNull();
    expect(await e.edtDeLaClasse(B, ids.c1)).toEqual([]);
    expect(await e.edtDeLEleve(B, ids.eleve)).toEqual([]);
    expect(await e.edtDeLEnseignant(B, ids.prof)).toEqual([]);
  });

  it("avec un emploi du temps, l'appel ne se fait que sur son créneau, pendant le cours", async () => {
    const ici = { classeId: ids.c1, matiereId: ids.maths, date: samedi, heure: 10 };
    expect(await e.regleDAppel(A, ids.prof, ici, aHeureDeTunis(9, 30))).toBe("appelPasEncore");
    expect(await e.regleDAppel(A, ids.prof, ici, aHeureDeTunis(9, 56))).toBeNull();
    expect(await e.regleDAppel(A, ids.prof, ici, aHeureDeTunis(11, 30))).toBeNull();
    expect(await e.regleDAppel(A, ids.prof, ici, aHeureDeTunis(12, 10))).toBeNull();
    expect(await e.regleDAppel(A, ids.prof, ici, aHeureDeTunis(12, 20))).toBe("appelVerrouille");
    // Une autre heure, une autre classe ce jour-là, ou le cours d'un collègue : pas dans son emploi du temps.
    expect(await e.regleDAppel(A, ids.prof, { ...ici, heure: 11 }, aHeureDeTunis(11, 5))).toBe("horsEmploiDuTemps");
    expect(await e.regleDAppel(A, ids.prof, { ...ici, classeId: ids.c2 }, aHeureDeTunis(10, 5))).toBe("horsEmploiDuTemps");
    expect(await e.regleDAppel(A, ids.prof, { ...ici, matiereId: ids.arabe, heure: 12 }, aHeureDeTunis(12, 5))).toBe("horsEmploiDuTemps");
    // Le lendemain, l'appel de la veille est verrouillé ; celui d'un jour à venir n'est pas ouvert.
    expect(await e.regleDAppel(A, ids.prof, ici, new Date("2026-10-11T10:00:00Z"))).toBe("appelVerrouille");
    expect(await e.regleDAppel(A, ids.prof, ici, new Date("2026-10-09T10:00:00Z"))).toBe("appelPasEncore");
    // Sans emploi du temps, l'appel reste libre, comme avant.
    expect(await e.regleDAppel(A, ids.profSansEdt, { classeId: ids.c2, matiereId: ids.arabe, date: samedi, heure: 15 }, aHeureDeTunis(9))).toBeNull();
  });

  it("le suivi dit quels appels sont faits, à faire ou non faits ; la vie scolaire corrige un appel verrouillé", async () => {
    const matin = await e.appelsDuJour(A, samedi, {}, aHeureDeTunis(10, 30));
    expect(matin.map((x) => [x.heure, x.suivi])).toEqual([[10, "aFaire"], [12, "aVenir"]]);
    // Vu par l'enseignant : seulement ses cours ; vu d'un autre établissement : rien.
    expect((await e.appelsDuJour(A, samedi, { enseignantId: ids.prof }, aHeureDeTunis(10, 30))).map((x) => x.heure)).toEqual([10]);
    expect(await e.appelsDuJour(B, samedi, {}, aHeureDeTunis(10, 30))).toEqual([]);

    const soir = await e.appelsDuJour(A, samedi, {}, aHeureDeTunis(17));
    expect(soir.map((x) => x.suivi)).toEqual(["nonFait", "nonFait"]);

    // La vie scolaire fait l'appel que l'enseignant n'a pas fait : il devient « fait ».
    const cours = { classeId: ids.c1, matiereId: ids.maths, date: samedi, heure: 10 };
    expect(await a.enregistrerAppelParVieScolaire(A, { ...cours, marques: [{ eleveId: ids.eleve, type: "ABSENCE" }] })).toMatchObject({ ok: true });
    const apres = await e.appelsDuJour(A, samedi, {}, aHeureDeTunis(17));
    expect(apres[0]).toMatchObject({ suivi: "fait", absents: 1, retards: 0 });
    // Elle corrige : l'élève n'était qu'en retard.
    expect(await a.enregistrerAppelParVieScolaire(A, { ...cours, marques: [{ eleveId: ids.eleve, type: "RETARD" }] })).toMatchObject({ ok: true });
    expect((await e.appelsDuJour(A, samedi, {}, aHeureDeTunis(17)))[0]).toMatchObject({ absents: 0, retards: 1 });
    // Minutes de retard et remarques : enregistrées, puis remplacées par la feuille suivante.
    const avecRemarques = { ...cours, marques: [{ eleveId: ids.eleve, type: "RETARD" as const, minutes: 10 }], remarques: [{ eleveId: ids.eleve, type: "PUNITION" as const, texte: "" }, { eleveId: ids.eleve, type: "OBSERVATION" as const, texte: "Sans cahier" }] };
    expect(await a.enregistrerAppelParVieScolaire(A, avecRemarques)).toMatchObject({ ok: true });
    const feuille = await a.lireFeuillePourVieScolaire(A, cours);
    expect(feuille.appel?.absences).toEqual([{ eleveId: ids.eleve, type: "RETARD", minutes: 10 }]);
    expect(feuille.appel?.remarques.map((r) => [r.type, r.texte]).sort()).toEqual([["OBSERVATION", "Sans cahier"], ["PUNITION", ""]]);
    expect(await a.enregistrerAppelParVieScolaire(A, { ...cours, marques: [], remarques: [{ eleveId: ids.eleveAutreClasse, type: "EXCLUSION", texte: "" }] })).toEqual({ ok: false, erreur: "eleveHorsClasse" });
    expect(await a.enregistrerAppelParVieScolaire(A, { ...cours, marques: [], remarques: [{ eleveId: ids.eleve, type: "ENCOURAGEMENT", texte: "Bravo" }] })).toMatchObject({ ok: true });
    expect((await a.lireFeuillePourVieScolaire(A, cours)).appel?.remarques).toEqual([{ eleveId: ids.eleve, type: "ENCOURAGEMENT", texte: "Bravo" }]);

    // Cases témoins de l'emploi du temps de l'enseignant : l'appel est fait, le cahier pas encore.
    const lundi = new Date(samedi.getTime() - 5 * 86_400_000);
    const cleAppel = `6-10-${ids.c1}-${ids.maths}`;
    const cleCahier = `6-${ids.c1}-${ids.maths}`;
    const avant = await e.suiviDeLaSemaine(A, ids.prof, lundi);
    expect([avant.appels.has(cleAppel), avant.cahiers.has(cleCahier)]).toEqual([true, false]);
    await prisma.seance.create({ data: { etablissementId: A, classeId: ids.c1, matiereId: ids.maths, enseignantId: ids.prof, date: samedi, contenu: "Fractions" } });
    expect((await e.suiviDeLaSemaine(A, ids.prof, lundi)).cahiers.has(cleCahier)).toBe(true);
    // Ni la semaine suivante, ni un autre établissement.
    expect((await e.suiviDeLaSemaine(A, ids.prof, new Date(lundi.getTime() + 7 * 86_400_000))).appels.size).toBe(0);
    expect((await e.suiviDeLaSemaine(B, ids.prof, lundi)).appels.size).toBe(0);
    // Ni un élève d'une autre classe, ni un cours qui n'existe pas, ni un autre établissement.
    expect(await a.enregistrerAppelParVieScolaire(A, { ...cours, marques: [{ eleveId: ids.eleveAutreClasse, type: "ABSENCE" }] })).toEqual({ ok: false, erreur: "eleveHorsClasse" });
    expect(await a.enregistrerAppelParVieScolaire(B, { ...cours, marques: [] })).toEqual({ ok: false, erreur: "introuvable" });
  });

  it("un créneau ne se retire que dans son établissement", async () => {
    const [premier] = await e.edtDeLaClasse(A, ids.c1);
    expect(await e.supprimerCreneau(B, premier.id)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await e.lireCreneau(B, premier.id)).toBeNull();
    expect(await e.supprimerCreneau(A, premier.id)).toEqual({ ok: true, valeur: undefined });
    expect(await e.edtDeLaClasse(A, ids.c1)).toHaveLength(1);
  });
});
