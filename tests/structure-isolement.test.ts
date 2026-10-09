// Isolement entre établissements, vérifié sur la vraie base de développement :
// deux établissements jetables A et B sont créés, et chaque fonction de
// lib/structure.ts appelée au nom de A doit ignorer ou refuser ce qui
// appartient à B. Tout est supprimé à la fin.
//
// Sans DATABASE_URL (ou en production), ces tests sont passés et non exécutés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parserDate } from "../lib/structure-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";
const d = (iso: string) => parserDate(iso)!;

describe.skipIf(!baseDisponible)("isolement entre établissements", () => {
  let s: typeof import("../lib/structure");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const A = `test-isolement-a-${suffixe}`;
  const B = `test-isolement-b-${suffixe}`;

  // Identifiants de B, que A va tenter d'utiliser.
  const b = { annee: "", periode: "", niveau: "", niveauLycee: "", section: "", classe: "", matiere: "", enseignant: "", enseignement: "" };
  // Identifiants de A.
  const a = { annee: "", niveau: "", classe: "", matiere: "", enseignant: "" };

  async function preparer(etablissementId: string, nomClasse: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "GROUPE_SCOLAIRE", ville: "Test" } });
    expect(await s.creerAnneeScolaire(etablissementId, { dateDebut: d("2026-09-15"), dateFin: d("2027-06-30") })).toEqual({ ok: true });
    expect(await s.definirNiveauxOuverts(etablissementId, ["C7", "L2"])).toEqual({ ok: true });
    expect(await s.definirSectionsOuvertes(etablissementId, ["SCIENCES"])).toEqual({ ok: true });
    expect(await s.creerMatiere(etablissementId, { code: "MATHS", nom: "Mathématiques", nomAr: "الرياضيات" })).toEqual({ ok: true });

    const [annee] = await s.listerAnnees(etablissementId);
    const niveaux = await s.listerNiveaux(etablissementId);
    const [section] = await s.listerSections(etablissementId);
    const [matiere] = await s.listerMatieres(etablissementId);
    const niveau = niveaux.find((n) => n.code === "C7")!;
    expect(await s.creerClasse(etablissementId, { anneeScolaireId: annee.id, niveauId: niveau.id, sectionId: null, nom: nomClasse })).toEqual({ ok: true });
    const [classe] = await s.listerClasses(etablissementId, annee.id);
    const enseignant = await prisma.user.create({
      data: { etablissementId, role: "ENSEIGNANT", nom: "Test", motDePasse: "!", identifiant: `enseignant-${etablissementId}` },
    });
    return { annee, niveau, niveauLycee: niveaux.find((n) => n.code === "L2")!, section, matiere, classe, enseignant };
  }

  beforeAll(async () => {
    s = await import("../lib/structure");
    prisma = (await import("../lib/prisma")).prisma;

    const dansA = await preparer(A, "7 B 1");
    Object.assign(a, { annee: dansA.annee.id, niveau: dansA.niveau.id, classe: dansA.classe.id, matiere: dansA.matiere.id, enseignant: dansA.enseignant.id });

    const dansB = await preparer(B, "7 B 1");
    expect(await s.ajouterEnseignement(B, { classeId: dansB.classe.id, matiereId: dansB.matiere.id, enseignantId: dansB.enseignant.id })).toEqual({ ok: true });
    expect(await s.enregistrerProgramme(B, { niveauId: dansB.niveau.id, sectionId: null }, [{ matiereId: dansB.matiere.id, coefficient: 3 }])).toEqual({ ok: true });
    const enseignement = await prisma.enseignement.findFirstOrThrow({ where: { classeId: dansB.classe.id } });
    Object.assign(b, {
      annee: dansB.annee.id,
      periode: dansB.annee.periodes[0].id,
      niveau: dansB.niveau.id,
      niveauLycee: dansB.niveauLycee.id,
      section: dansB.section.id,
      classe: dansB.classe.id,
      matiere: dansB.matiere.id,
      enseignant: dansB.enseignant.id,
      enseignement: enseignement.id,
    });
  }, 60_000);

  afterAll(async () => {
    // Les classes retiennent l'année et le niveau (onDelete: Restrict) : elles partent d'abord.
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  const introuvable = { ok: false, erreur: "introuvable" };

  it("les listes de A ne contiennent rien de B", async () => {
    const idsB = new Set(Object.values(b));
    const listes = [
      await s.listerAnnees(A),
      await s.listerNiveaux(A),
      await s.listerSections(A),
      await s.listerMatieres(A),
      await s.listerEnseignants(A),
      await s.listerClasses(A, a.annee),
    ];
    for (const liste of listes) {
      expect(liste.length).toBeGreaterThan(0);
      for (const element of liste) expect(idsB.has(element.id)).toBe(false);
    }
    // Même en demandant explicitement l'année de B.
    expect(await s.listerClasses(A, b.annee)).toEqual([]);
    expect(await s.lireClasse(A, b.classe)).toBeNull();
    expect((await s.lireProgramme(A, b.niveau, null)).size).toBe(0);
    expect((await s.lireProgramme(B, b.niveau, null)).get(b.matiere)).toBe(3);
  });

  it("A ne peut pas modifier le calendrier de B", async () => {
    expect(await s.definirAnneeCourante(A, b.annee)).toEqual(introuvable);
    expect(await s.supprimerAnneeScolaire(A, b.annee)).toEqual(introuvable);
    expect(await s.modifierPeriode(A, b.periode, { dateDebut: d("2026-09-20"), dateFin: d("2026-10-20") })).toEqual(introuvable);
    const periode = await prisma.periode.findUniqueOrThrow({ where: { id: b.periode } });
    expect(periode.dateDebut).toEqual(d("2026-09-15"));
  });

  it("A ne peut pas créer une classe avec l'année, le niveau ou la section de B", async () => {
    expect(await s.creerClasse(A, { anneeScolaireId: b.annee, niveauId: a.niveau, sectionId: null, nom: "X" })).toEqual(introuvable);
    expect(await s.creerClasse(A, { anneeScolaireId: a.annee, niveauId: b.niveau, sectionId: null, nom: "X" })).toEqual(introuvable);
    expect(await s.creerClasse(A, { anneeScolaireId: a.annee, niveauId: a.niveau, sectionId: b.section, nom: "X" })).toEqual(introuvable);
    expect(await prisma.classe.count({ where: { nom: "X", etablissementId: { in: [A, B] } } })).toBe(0);
  });

  it("A ne peut ni supprimer la classe ou la matière de B, ni toucher à ses enseignements", async () => {
    expect(await s.supprimerClasse(A, b.classe)).toEqual(introuvable);
    expect(await s.supprimerMatiere(A, b.matiere)).toEqual(introuvable);
    expect(await s.retirerEnseignement(A, b.enseignement)).toEqual(introuvable);
    expect(await prisma.enseignement.count({ where: { id: b.enseignement } })).toBe(1);
    expect(await prisma.matiere.count({ where: { id: b.matiere } })).toBe(1);
  });

  it("A ne peut pas croiser ses classes, matières et enseignants avec ceux de B", async () => {
    expect(await s.ajouterEnseignement(A, { classeId: b.classe, matiereId: a.matiere, enseignantId: a.enseignant })).toEqual(introuvable);
    expect(await s.ajouterEnseignement(A, { classeId: a.classe, matiereId: b.matiere, enseignantId: a.enseignant })).toEqual(introuvable);
    expect(await s.ajouterEnseignement(A, { classeId: a.classe, matiereId: a.matiere, enseignantId: b.enseignant })).toEqual({
      ok: false,
      erreur: "enseignantInvalide",
    });
    expect(await prisma.enseignement.count({ where: { classeId: a.classe } })).toBe(0);
  });

  it("A ne peut pas écrire les coefficients de B, ni utiliser ses matières", async () => {
    expect(await s.enregistrerProgramme(A, { niveauId: b.niveau, sectionId: null }, [{ matiereId: a.matiere, coefficient: 9 }])).toEqual(introuvable);
    expect(await s.enregistrerProgramme(A, { niveauId: a.niveau, sectionId: null }, [{ matiereId: b.matiere, coefficient: 9 }])).toEqual(introuvable);
    expect(await s.enregistrerProgramme(A, { niveauId: a.niveau, sectionId: b.section }, [{ matiereId: a.matiere, coefficient: 9 }])).toEqual(introuvable);
    expect((await s.lireProgramme(B, b.niveau, null)).get(b.matiere)).toBe(3);
    expect(await prisma.programme.count({ where: { etablissementId: A } })).toBe(0);
  });

  it("fermer les niveaux de A ne touche pas ceux de B", async () => {
    // Le niveau C7 de A a une classe : refus, rien ne change.
    expect(await s.definirNiveauxOuverts(A, [])).toEqual({ ok: false, erreur: "niveauAvecClasses" });
    expect(await s.definirNiveauxOuverts(A, ["C7"])).toEqual({ ok: true });
    expect((await s.listerNiveaux(A)).map((n) => n.code)).toEqual(["C7"]);
    expect((await s.listerNiveaux(B)).map((n) => n.code)).toEqual(["C7", "L2"]);
  });

  it("règles propres à un établissement", async () => {
    // Une seule année courante.
    expect(await s.creerAnneeScolaire(B, { dateDebut: d("2027-09-15"), dateFin: d("2028-06-30") })).toEqual({ ok: true });
    expect(await s.creerAnneeScolaire(B, { dateDebut: d("2027-09-10"), dateFin: d("2028-06-25") })).toEqual({ ok: false, erreur: "anneeExistante" });
    const nouvelle = (await s.listerAnnees(B)).find((x) => x.libelle === "2027-2028")!;
    expect(nouvelle.courante).toBe(false);
    expect(nouvelle.periodes).toHaveLength(3);
    expect(await s.definirAnneeCourante(B, nouvelle.id)).toEqual({ ok: true });
    expect((await s.listerAnnees(B)).filter((x) => x.courante).map((x) => x.id)).toEqual([nouvelle.id]);
    // Une année qui a des classes ne se supprime pas ; une année vide, si.
    expect(await s.supprimerAnneeScolaire(B, b.annee)).toEqual({ ok: false, erreur: "anneeAvecClasses" });
    expect(await s.definirAnneeCourante(B, b.annee)).toEqual({ ok: true });
    expect(await s.supprimerAnneeScolaire(B, nouvelle.id)).toEqual({ ok: true });

    // Section réservée au lycée, nom de classe unique dans l'année.
    expect(await s.creerClasse(B, { anneeScolaireId: b.annee, niveauId: b.niveau, sectionId: b.section, nom: "Y" })).toEqual({ ok: false, erreur: "sectionHorsLycee" });
    expect(await s.creerClasse(B, { anneeScolaireId: b.annee, niveauId: b.niveauLycee, sectionId: b.section, nom: "2 Sc 1" })).toEqual({ ok: true });
    expect(await s.creerClasse(B, { anneeScolaireId: b.annee, niveauId: b.niveau, sectionId: null, nom: "7 B 1" })).toEqual({ ok: false, erreur: "classeExistante" });
    expect(await s.definirSectionsOuvertes(B, [])).toEqual({ ok: false, erreur: "sectionAvecClasses" });

    // Coefficients : sans section et avec section sont deux programmes distincts ; null retire.
    expect(await s.enregistrerProgramme(B, { niveauId: b.niveauLycee, sectionId: b.section }, [{ matiereId: b.matiere, coefficient: 4 }])).toEqual({ ok: true });
    expect(await s.enregistrerProgramme(B, { niveauId: b.niveauLycee, sectionId: null }, [{ matiereId: b.matiere, coefficient: 2 }])).toEqual({ ok: true });
    expect(await s.enregistrerProgramme(B, { niveauId: b.niveauLycee, sectionId: null }, [{ matiereId: b.matiere, coefficient: 2.5 }])).toEqual({ ok: true });
    expect((await s.lireProgramme(B, b.niveauLycee, b.section)).get(b.matiere)).toBe(4);
    expect((await s.lireProgramme(B, b.niveauLycee, null)).get(b.matiere)).toBe(2.5);
    expect(await prisma.programme.count({ where: { niveauId: b.niveauLycee } })).toBe(2);
    expect(await s.enregistrerProgramme(B, { niveauId: b.niveauLycee, sectionId: null }, [{ matiereId: b.matiere, coefficient: null }])).toEqual({ ok: true });
    expect((await s.lireProgramme(B, b.niveauLycee, null)).size).toBe(0);

    // Enseignement en double, puis classe avec élève.
    expect(await s.ajouterEnseignement(B, { classeId: b.classe, matiereId: b.matiere, enseignantId: b.enseignant })).toEqual({ ok: false, erreur: "enseignementExistant" });
    await prisma.user.create({ data: { etablissementId: B, role: "ELEVE", nom: "Élève", motDePasse: "!", classeId: b.classe, identifiant: `eleve-${B}` } });
    expect(await s.supprimerClasse(B, b.classe)).toEqual({ ok: false, erreur: "classeAvecEleves" });
    expect(await s.ajouterMatieresCourantes(B)).toBeGreaterThan(10);
    expect(await s.ajouterMatieresCourantes(B)).toBe(0);
  });
});
