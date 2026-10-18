// Pages de la bibliothèque, travail de l'élève, sur une base de développement
// (un établissement jetable). Vérifie que :
//  - une sauvegarde de l'élève ne peut pas écrire le groupe ni les fichiers ;
//  - le dépôt en groupe n'est possible que si l'enseignant l'a permis, avec des
//    camarades de la même classe ; chaque coéquipier reçoit la même copie (et
//    les mêmes fichiers), rendue ; un coéquipier qui a déjà rendu garde la sienne ;
//  - la rubrique « Difficultés » donne les noms.
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("bibliothèque officielle : travail de l'élève, dépôt en groupe", () => {
  let d: typeof import("../lib/studio/devoirs");
  let st: typeof import("../lib/studio/statistiques");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-travail-a-${suffixe}`;
  const ids = { prof: "", e1: "", e2: "", e3: "", autre: "", classe: "", devoir: "" };
  const bloc = { id: "b1", type: "bibliotheque", version: 1, props: { page: "page-test", languePage: "auto", hauteur: 720 } };

  const eleve = async (nom: string, prenom: string, classeId: string) =>
    (await prisma.user.create({ data: { etablissementId: A, role: "ELEVE", nom, prenom, motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;

  beforeAll(async () => {
    d = await import("../lib/studio/devoirs");
    st = await import("../lib/studio/statistiques");
    prisma = (await import("../lib/prisma")).prisma;
    await prisma.etablissement.create({ data: { id: A, nom: A, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId: A, libelle: "test", dateDebut: new Date(Date.now() - 60 * 864e5), dateFin: new Date(Date.now() + 200 * 864e5), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId: A, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    ids.classe = (await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } })).id;
    const autreClasse = (await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 2" } })).id;
    const matiere = (await prisma.matiere.create({ data: { etablissementId: A, code: "NSI", nom: "NSI", nomAr: "NSI" } })).id;
    ids.prof = (await prisma.user.create({ data: { etablissementId: A, role: "ENSEIGNANT", nom: "prof", prenom: "Test", motDePasse: "inutilisable", identifiant: `prof-${suffixe}` } })).id;
    ids.e1 = await eleve("Mansouri", "Yassine", ids.classe);
    ids.e2 = await eleve("Trabelsi", "Lina", ids.classe);
    ids.e3 = await eleve("Gharbi", "Sami", ids.classe);
    ids.autre = await eleve("Ben Ali", "Rim", autreClasse);
    const cours = await prisma.cours.create({ data: { etablissementId: A, enseignantId: ids.prof, matiereId: matiere, titre: "Variables", statut: "PUBLIE", contenu: [bloc] } });
    const version = await prisma.versionCours.create({ data: { coursId: cours.id, numero: 1, titre: "Variables", contenu: [bloc] } });
    ids.devoir = (await prisma.devoirCours.create({ data: { etablissementId: A, coursId: cours.id, versionId: version.id, classeId: ids.classe, ouvertLe: new Date(Date.now() - 3600_000), reglages: { mode: "devoir", correction: "apres_correction" } } })).id;
    for (const e of [ids.e1, ids.e2]) await d.devoirPourEleve(A, e, ids.devoir, true);
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: A } });
    await prisma.classe.deleteMany({ where: { etablissementId: A } });
    await prisma.etablissement.deleteMany({ where: { id: A } });
    await prisma.$disconnect();
  }, 60_000);

  const reponsesDe = async (eleveId: string) => (await prisma.copieEleve.findUnique({ where: { devoirId_eleveId: { devoirId: ids.devoir, eleveId } }, select: { reponses: true, statut: true } }));

  it("une sauvegarde de l'élève garde ses exercices, avis et difficultés, mais pas un groupe ni des fichiers inventés", async () => {
    const r = await d.enregistrerReponses(A, ids.e1, ids.devoir, { b1: { exercices: { ex1: "x = 3" }, avis: "NEGATIF", difficultes: ["2. Boucles"], groupe: [{ id: ids.e3, nom: "pirate" }], groupeDe: { id: ids.e2, nom: "pirate" }, fichiers: [{ id: "f", nom: "faux.pdf", taille: 1 }] } });
    expect(r).toEqual({ ok: true });
    expect((await reponsesDe(ids.e1))?.reponses).toEqual({ b1: { exercices: { ex1: "x = 3" }, avis: "NEGATIF", difficultes: ["2. Boucles"] } });
  });

  it("la rubrique « Difficultés » donne les noms", async () => {
    const copie = await reponsesDe(ids.e1);
    const liste = st.difficultes([bloc], [{ id: ids.e1, nom: "Yassine Mansouri", copie: { statut: "EN_COURS", reponses: copie!.reponses, note: null, noteMax: null, renduLe: null } }]);
    expect(liste).toEqual([
      { blocId: "b1", partie: null, eleves: [{ id: ids.e1, nom: "Yassine Mansouri" }] },
      { blocId: "b1", partie: "2. Boucles", eleves: [{ id: ids.e1, nom: "Yassine Mansouri" }] },
    ]);
  });

  it("dépôt en groupe refusé tant que l'enseignant ne l'a pas permis, et hors de la classe", async () => {
    expect(await d.rendreCopie(A, ids.e1, ids.devoir, { blocId: "b1", coequipiers: [ids.e3] })).toEqual({ ok: false, erreur: "classe" });
    expect(await d.reglerPageDuDevoir(A, ids.prof, ids.devoir, { groupe: true })).toEqual({ ok: true });
    expect(await d.rendreCopie(A, ids.e1, ids.devoir, { blocId: "b1", coequipiers: [ids.autre] })).toEqual({ ok: false, erreur: "classe" });
    expect(await d.rendreCopie(A, ids.e1, ids.devoir, { blocId: "autre-bloc", coequipiers: [ids.e3] })).toEqual({ ok: false, erreur: "classe" });
    expect((await reponsesDe(ids.e1))?.statut).toBe("EN_COURS");
  });

  it("dépôt en groupe : même copie et mêmes fichiers pour le coéquipier ; celui qui a déjà rendu garde la sienne", async () => {
    await d.enregistrerReponses(A, ids.e2, ids.devoir, { b1: { exercices: { ex1: "travail de Lina" } } });
    expect((await d.rendreCopie(A, ids.e2, ids.devoir)).ok).toBe(true);
    const copie1 = await prisma.copieEleve.findUniqueOrThrow({ where: { devoirId_eleveId: { devoirId: ids.devoir, eleveId: ids.e1 } }, select: { id: true } });
    await prisma.fichierCopie.create({ data: { etablissementId: A, copieId: copie1.id, blocId: "b1", chemin: `copies/${A}/${ids.devoir}/${ids.e1}/cr.pdf`, nom: "cr.pdf", taille: 10, type: "application/pdf" } });

    const r = await d.rendreCopie(A, ids.e1, ids.devoir, { blocId: "b1", coequipiers: [ids.e2, ids.e3] });
    expect(r).toEqual({ ok: true, ignores: ["Lina Trabelsi"] });
    const auteur = await reponsesDe(ids.e1);
    expect(auteur?.statut).toBe("RENDUE");
    expect((auteur?.reponses as Record<string, { groupe?: unknown }>).b1.groupe).toEqual([{ id: ids.e3, nom: "Sami Gharbi" }]);
    const sami = await prisma.copieEleve.findUniqueOrThrow({ where: { devoirId_eleveId: { devoirId: ids.devoir, eleveId: ids.e3 } }, select: { statut: true, reponses: true, fichiers: { select: { nom: true, chemin: true } } } });
    expect(sami.statut).toBe("RENDUE");
    expect((sami.reponses as Record<string, unknown>).b1).toEqual({ exercices: { ex1: "x = 3" }, groupeDe: { id: ids.e1, nom: "Yassine Mansouri" } });
    expect(sami.fichiers).toEqual([{ nom: "cr.pdf", chemin: `copies/${A}/${ids.devoir}/${ids.e1}/cr.pdf` }]);
    const lina = await reponsesDe(ids.e2);
    expect((lina?.reponses as Record<string, { exercices?: unknown }>).b1.exercices).toEqual({ ex1: "travail de Lina" });
    expect(await d.rendreCopie(A, ids.e1, ids.devoir)).toEqual({ ok: false, erreur: "dejaRendu" });
  });
});
