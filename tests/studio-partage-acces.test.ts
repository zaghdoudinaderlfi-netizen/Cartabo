// Studio : partage entre collègues, co-édition et modèles, sur une base de
// développement (deux établissements jetables). Sans DATABASE_URL (ou en
// production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("studio : partage, co-édition, modèles", () => {
  let s: typeof import("../lib/studio/cours");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-partage-a-${suffixe}`;
  const B = `test-partage-b-${suffixe}`;
  const ids = { auteur: "", collegue: "", autre: "", horsEtab: "", matiere: "", cours: "" };
  const traduire = async () => (cle: string) => cle;
  const compte = async (etablissementId: string, nom: string) => (await prisma.user.create({ data: { etablissementId, role: "ENSEIGNANT", nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}` } })).id;

  beforeAll(async () => {
    s = await import("../lib/studio/cours");
    prisma = (await import("../lib/prisma")).prisma;
    for (const id of [A, B]) await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: A, libelle: "test", dateDebut: new Date(Date.now() - 60 * 864e5), dateFin: new Date(Date.now() + 200 * 864e5), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: A, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } });
    ids.matiere = (await prisma.matiere.create({ data: { etablissementId: A, code: "SNT", nom: "SNT", nomAr: "SNT" } })).id;
    ids.auteur = await compte(A, "auteur");
    ids.collegue = await compte(A, "collegue");
    ids.autre = await compte(A, "autre");
    ids.horsEtab = await compte(B, "hors");
    await prisma.enseignement.create({ data: { classeId: classe.id, matiereId: ids.matiere, enseignantId: ids.auteur } });
    const cree = await s.creerCours(A, ids.auteur, { matiereId: ids.matiere, niveauId: null, titre: "Réseaux", langue: "FR", modele: "seance" }, traduire);
    if (!cree.ok) throw new Error("création");
    ids.cours = cree.valeur.id;
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un cours privé ne se lit ni ne se copie par un collègue", async () => {
    expect(await s.coursEnLecture(A, ids.collegue, ids.cours)).toBeNull();
    expect(await s.dupliquerCours(A, ids.collegue, ids.cours, "(copie)")).toEqual({ ok: false, erreur: "introuvable" });
  });

  it("partagé : un collègue le lit et le copie, sans modifier l'original ; hors établissement, rien", async () => {
    expect(await s.reglerPartage(A, ids.collegue, ids.cours, { partage: "ETABLISSEMENT", estModele: true })).toEqual({ ok: false, erreur: "introuvable" });
    expect(await s.reglerPartage(A, ids.auteur, ids.cours, { partage: "ETABLISSEMENT", estModele: true })).toEqual({ ok: true, valeur: undefined });
    const avant = await prisma.cours.findUniqueOrThrow({ where: { id: ids.cours }, select: { contenu: true, updatedAt: true, titre: true } });
    expect((await s.coursEnLecture(A, ids.collegue, ids.cours))?.modifiable).toBe(false);
    expect(await s.coursPourStudio(A, ids.collegue, ids.cours)).toBeNull();
    const copie = await s.dupliquerCours(A, ids.collegue, ids.cours, "(copie)");
    if (!copie.ok) throw new Error("copie");
    const nouvelle = await prisma.cours.findUniqueOrThrow({ where: { id: copie.valeur.id }, select: { enseignantId: true, partage: true, estModele: true } });
    expect(nouvelle).toEqual({ enseignantId: ids.collegue, partage: "PRIVE", estModele: false });
    expect(await prisma.cours.findUniqueOrThrow({ where: { id: ids.cours }, select: { contenu: true, updatedAt: true, titre: true } })).toEqual(avant);
    expect((await s.modelesDisponibles(A, ids.collegue)).map((m) => m.id)).toContain(ids.cours);
    expect(await s.coursEnLecture(B, ids.horsEtab, ids.cours)).toBeNull();
  });

  it("co-édition : l'invité enregistre, mais ne publie pas ; l'invitation se retire", async () => {
    expect(await s.reglerCoEditeur(A, ids.auteur, ids.cours, ids.horsEtab, true)).toEqual({ ok: false, erreur: "introuvable" });
    expect((await s.reglerCoEditeur(A, ids.auteur, ids.cours, ids.autre, true)).ok).toBe(true);
    const ouvert = await s.coursPourStudio(A, ids.autre, ids.cours);
    expect(ouvert?.proprietaire).toBe(false);
    const enregistre = await s.enregistrerCours(A, ids.autre, { coursId: ids.cours, titre: "Réseaux (revu)", titreAr: null, langue: "FR", contenu: ouvert!.contenu, base: ouvert!.updatedAt.toISOString() });
    expect(enregistre.ok).toBe(true);
    expect((await s.publierCours(A, ids.autre, ids.cours)).ok).toBe(false);
    await s.reglerCoEditeur(A, ids.auteur, ids.cours, ids.autre, false);
    expect(await s.coursPourStudio(A, ids.autre, ids.cours)).toBeNull();
  });
});
