// Aménagements et calculatrice par matière, vérifiés sur la base de
// développement avec deux établissements jetables (supprimés à la fin).
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("aménagements : validés par un enseignant de la classe, calculatrice réglée par la direction", () => {
  let am: typeof import("../lib/amenagements");
  let st: typeof import("../lib/structure");
  let c: typeof import("../lib/comptes");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-amenagements-a-${suffixe}`;
  const B = `test-amenagements-b-${suffixe}`;
  const email = (nom: string) => `${nom}-${suffixe}@test-amenagements.invalid`;
  const ids: Record<string, string> = {};

  async function preparer(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId, libelle: "2026-2027", dateDebut: new Date("2026-09-15"), dateFin: new Date("2027-06-30"), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    return { c1: (await classe("7 B 1")).id, c2: (await classe("7 B 2")).id };
  }
  async function creer(cle: string, etablissementId: string, role: "ENSEIGNANT" | "ELEVE", classeId: string | null = null) {
    const r = await c.creerCompte(etablissementId, { role, nom: cle, prenom: "Test", nomAr: null, prenomAr: null, email: email(cle), classeId });
    if (!r.ok) throw new Error(r.erreur);
    ids[cle] = (await prisma.user.findFirstOrThrow({ where: { OR: [{ email: r.valeur.connexion }, { identifiant: r.valeur.connexion }] } })).id;
  }

  beforeAll(async () => {
    am = await import("../lib/amenagements");
    st = await import("../lib/structure");
    c = await import("../lib/comptes");
    prisma = (await import("../lib/prisma")).prisma;

    const a = await preparer(A);
    const b = await preparer(B);
    expect(await st.creerMatiere(A, { code: "MATHS", nom: "Maths", nomAr: "Maths" })).toEqual({ ok: true });
    expect(await st.creerMatiere(A, { code: "ARABE", nom: "Arabe", nomAr: "Arabe" })).toEqual({ ok: true });
    const matieres = await prisma.matiere.findMany({ where: { etablissementId: A } });
    ids.maths = matieres.find((m) => m.code === "MATHS")!.id;
    ids.arabe = matieres.find((m) => m.code === "ARABE")!.id;
    await creer("prof", A, "ENSEIGNANT");
    await creer("collegue", A, "ENSEIGNANT");
    await creer("profAilleurs", A, "ENSEIGNANT");
    await creer("eleve", A, "ELEVE", a.c1);
    await creer("eleveAutreClasse", A, "ELEVE", a.c2);
    await creer("profB", B, "ENSEIGNANT");
    await creer("eleveB", B, "ELEVE", b.c1);
    await prisma.enseignement.create({ data: { classeId: a.c1, matiereId: ids.maths, enseignantId: ids.prof } });
    await prisma.enseignement.create({ data: { classeId: a.c1, matiereId: ids.arabe, enseignantId: ids.collegue } });
    await prisma.enseignement.create({ data: { classeId: a.c2, matiereId: ids.arabe, enseignantId: ids.profAilleurs } });
  }, 180_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("une matière scientifique naît avec la calculatrice ; la direction la règle, dans son établissement seulement", async () => {
    expect(await am.calculatriceDeLaMatiere(A, ids.maths)).toBe(true);
    expect(await am.calculatriceDeLaMatiere(A, ids.arabe)).toBe(false);
    // Vue d'un autre établissement, la matière n'existe pas.
    expect(await am.calculatriceDeLaMatiere(B, ids.maths)).toBe(false);
    expect(await am.reglerCalculatrice(B, ids.arabe, true)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await am.calculatriceDeLaMatiere(A, ids.arabe)).toBe(false);

    expect(await am.reglerCalculatrice(A, ids.arabe, true)).toEqual({ ok: true });
    expect(await am.calculatriceDeLaMatiere(A, ids.arabe)).toBe(true);
    expect(await am.reglerCalculatrice(A, ids.maths, false)).toEqual({ ok: true });
    expect(await am.calculatriceDeLaMatiere(A, ids.maths)).toBe(false);
  });

  it("un enseignant valide les aménagements des élèves de ses classes, et d'eux seuls", async () => {
    expect(await am.reglerAmenagements(A, ids.prof, ids.eleve, ["CALCULATRICE", "TEMPS_MAJORE"])).toEqual({ ok: true });
    expect((await am.amenagementsDeLEleve(A, ids.eleve)).sort()).toEqual(["CALCULATRICE", "TEMPS_MAJORE"]);

    // Ni un élève d'une autre classe, ni d'un autre établissement, ni au nom d'un autre établissement.
    const refus = { ok: false, erreur: "introuvable" };
    expect(await am.reglerAmenagements(A, ids.prof, ids.eleveAutreClasse, ["CALCULATRICE"])).toEqual(refus);
    expect(await am.reglerAmenagements(A, ids.prof, ids.eleveB, ["CALCULATRICE"])).toEqual(refus);
    expect(await am.reglerAmenagements(B, ids.profB, ids.eleve, [])).toEqual(refus);
    expect(await am.reglerAmenagements(A, ids.profAilleurs, ids.eleve, [])).toEqual(refus);
    expect(await am.amenagementsDeLEleve(A, ids.eleveAutreClasse)).toEqual([]);
    expect(await am.amenagementsDeLEleve(B, ids.eleve)).toEqual([]);
    expect((await am.amenagementsDeLEleve(A, ids.eleve)).sort()).toEqual(["CALCULATRICE", "TEMPS_MAJORE"]);
  });

  it("un collègue de la classe voit les aménagements, en ajoute, en retire ; celui qu'il garde reste au nom de qui l'a validé", async () => {
    const classes = await am.elevesEtAmenagements(A, ids.collegue);
    expect(classes).toHaveLength(1);
    const eleve = classes[0].eleves.find((e) => e.id === ids.eleve)!;
    expect(eleve.amenagements.map((a) => [a.type, a.validePar?.nom])).toEqual([["CALCULATRICE", "prof"], ["TEMPS_MAJORE", "prof"]]);

    expect(await am.reglerAmenagements(A, ids.collegue, ids.eleve, ["TEMPS_MAJORE", "ORDINATEUR"])).toEqual({ ok: true });
    const apres = (await am.elevesEtAmenagements(A, ids.prof))[0].eleves.find((e) => e.id === ids.eleve)!;
    expect(apres.amenagements.map((a) => [a.type, a.validePar?.nom])).toEqual([["TEMPS_MAJORE", "prof"], ["ORDINATEUR", "collegue"]]);
    // Un enseignant ne voit que ses classes.
    expect((await am.elevesEtAmenagements(A, ids.profAilleurs)).flatMap((k) => k.eleves.map((e) => e.id))).toEqual([ids.eleveAutreClasse]);
    expect(await am.elevesEtAmenagements(B, ids.prof)).toEqual([]);

    expect(await am.reglerAmenagements(A, ids.prof, ids.eleve, [])).toEqual({ ok: true });
    expect(await am.amenagementsDeLEleve(A, ids.eleve)).toEqual([]);
  });
});
