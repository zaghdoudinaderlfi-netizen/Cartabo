// Pages HTML des enseignants (niveau B) : qui obtient la page d'un bloc, sur une
// base de développement (deux établissements jetables). Vérifie que :
//  - seul un bloc « Page HTML » avec les outils de Cartabo est servi ;
//  - l'élève ne la voit que par un devoir de SA classe, l'enseignant par son cours ;
//  - un fichier rangé hors du dossier de l'établissement n'est jamais lu.
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("pages HTML des enseignants : accès", () => {
  let b: typeof import("../lib/cours-html/bibliotheque");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-pagehtml-a-${suffixe}`;
  const B = `test-pagehtml-b-${suffixe}`;
  const ids = { prof: "", collegue: "", e1: "", e2: "", eB: "", cours: "", devoir: "" };
  const acces = (id: string, role: "DIRECTION" | "ENSEIGNANT" | "ELEVE", etablissementId: string) => ({ id, role, etablissementId, isDemo: false });

  beforeAll(async () => {
    b = await import("../lib/cours-html/bibliotheque");
    prisma = (await import("../lib/prisma")).prisma;
    const classes: Record<string, string[]> = {};
    for (const etab of [A, B]) {
      await prisma.etablissement.create({ data: { id: etab, nom: etab, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
      const annee = await prisma.anneeScolaire.create({ data: { etablissementId: etab, libelle: "test", dateDebut: new Date(Date.now() - 60 * 864e5), dateFin: new Date(Date.now() + 200 * 864e5), courante: true } });
      const niveau = await prisma.niveau.create({ data: { etablissementId: etab, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
      classes[etab] = [];
      for (const nom of ["7 B 1", "7 B 2"]) classes[etab].push((await prisma.classe.create({ data: { etablissementId: etab, anneeScolaireId: annee.id, niveauId: niveau.id, nom } })).id);
    }
    const compte = async (etablissementId: string, nom: string, role: "ENSEIGNANT" | "ELEVE", classeId?: string) =>
      (await prisma.user.create({ data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;
    ids.prof = await compte(A, "prof", "ENSEIGNANT");
    ids.collegue = await compte(A, "collegue", "ENSEIGNANT");
    ids.e1 = await compte(A, "e1", "ELEVE", classes[A][0]);
    ids.e2 = await compte(A, "e2", "ELEVE", classes[A][1]);
    ids.eB = await compte(B, "eB", "ELEVE", classes[B][0]);
    const matiere = (await prisma.matiere.create({ data: { etablissementId: A, code: "SVT", nom: "SVT", nomAr: "SVT" } })).id;
    const cours = await prisma.cours.create({ data: { etablissementId: A, enseignantId: ids.prof, matiereId: matiere, titre: "Cellule", statut: "PUBLIE", contenu: [] } });
    ids.cours = cours.id;
    const contenu = [
      { id: "outille", type: "html", version: 1, props: { chemin: `studio/${A}/${cours.id}/page.html`, titre: "", hauteur: 600, note: false, outils: true } },
      { id: "brut", type: "html", version: 1, props: { chemin: `studio/${A}/${cours.id}/brut.html`, titre: "", hauteur: 600, note: false } },
      { id: "ailleurs", type: "html", version: 1, props: { chemin: `studio/${B}/autre/page.html`, titre: "", hauteur: 600, note: false, outils: true } },
    ];
    await prisma.cours.update({ where: { id: cours.id }, data: { contenu } });
    const version = await prisma.versionCours.create({ data: { coursId: cours.id, numero: 1, titre: "Cellule", contenu } });
    ids.devoir = (await prisma.devoirCours.create({ data: { etablissementId: A, coursId: cours.id, versionId: version.id, classeId: classes[A][0], ouvertLe: new Date(Date.now() - 3600_000), reglages: { mode: "devoir", correction: "apres_correction" } } })).id;
    await prisma.copieEleve.create({ data: { etablissementId: A, devoirId: ids.devoir, eleveId: ids.e1 } });
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("élève de la classe : la page outillée, sans corrigé, avec son travail ouvert", async () => {
    const c = await b.contexteDePageEnseignant(acces(ids.e1, "ELEVE", A), { bloc: "outille", devoir: ids.devoir });
    expect(c).toMatchObject({ chemin: `studio/${A}/${ids.cours}/page.html`, estProf: false, corrigeAutorise: false });
    expect(c?.eleve).toMatchObject({ devoirId: ids.devoir, modifiable: true, depot: "ouvert" });
  });

  it("bloc sans les outils, fichier hors de l'établissement : rien", async () => {
    expect(await b.contexteDePageEnseignant(acces(ids.e1, "ELEVE", A), { bloc: "brut", devoir: ids.devoir })).toBeNull();
    expect(await b.contexteDePageEnseignant(acces(ids.e1, "ELEVE", A), { bloc: "ailleurs", devoir: ids.devoir })).toBeNull();
    expect(await b.contexteDePageEnseignant(acces(ids.e1, "ELEVE", A), { bloc: "inconnu", devoir: ids.devoir })).toBeNull();
  });

  it("autre classe, autre établissement, collègue sans lien : rien ; l'enseignant et son studio : avec le corrigé", async () => {
    expect(await b.contexteDePageEnseignant(acces(ids.e2, "ELEVE", A), { bloc: "outille", devoir: ids.devoir })).toBeNull();
    expect(await b.contexteDePageEnseignant(acces(ids.eB, "ELEVE", B), { bloc: "outille", devoir: ids.devoir })).toBeNull();
    expect(await b.contexteDePageEnseignant(acces(ids.collegue, "ENSEIGNANT", A), { bloc: "outille", cours: ids.cours })).toBeNull();
    expect(await b.contexteDePageEnseignant(acces(ids.e1, "ELEVE", A), { bloc: "outille", cours: ids.cours })).toBeNull();
    expect((await b.contexteDePageEnseignant(acces(ids.prof, "ENSEIGNANT", A), { bloc: "outille", cours: ids.cours }))?.corrigeAutorise).toBe(true);
    expect((await b.contexteDePageEnseignant(acces(ids.prof, "ENSEIGNANT", A), { bloc: "outille", devoir: ids.devoir }))?.estProf).toBe(true);
  });
});
