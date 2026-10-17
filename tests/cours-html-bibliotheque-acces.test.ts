// Bibliothèque officielle : qui voit une page, sur une base de développement
// (deux établissements jetables, une page de test écrite dans contenu/cours/
// puis effacée). Vérifie que :
//  - une page n'est servie qu'aux établissements à qui elle est ouverte ;
//  - l'élève ne la voit que par un devoir de SA classe, sans le corrigé tant
//    que l'enseignant ne l'a pas rendu visible ;
//  - l'enseignant du cours, la direction et l'administrateur la voient avec le corrigé ;
//  - un élève d'un autre établissement, ou d'une autre classe, n'obtient rien (404).
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { rmSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("bibliothèque officielle : accès aux pages", () => {
  let b: typeof import("../lib/cours-html/bibliotheque");
  let d: typeof import("../lib/studio/devoirs");
  let prisma: (typeof import("../lib/prisma"))["prisma"];
  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const PAGE = `test-acces-${suffixe}`;
  const fichier = path.join(process.cwd(), "contenu", "cours", `${PAGE}.html`);
  const A = `test-biblio-a-${suffixe}`;
  const B = `test-biblio-b-${suffixe}`;
  const ids = { prof: "", collegue: "", direction: "", e1: "", e2: "", eB: "", admin: "", classe: "", classe2: "", classeB: "", matiere: "", cours: "", devoir: "", devoirSansPage: "" };
  const acces = (id: string, role: "SUPER_ADMIN" | "DIRECTION" | "ENSEIGNANT" | "ELEVE", etablissementId: string | null) => ({ id, role, etablissementId, isDemo: false });
  const bloc = { id: "b1", type: "bibliotheque", version: 1, props: { page: PAGE, languePage: "auto", hauteur: 720 } };

  const compte = async (etablissementId: string | null, nom: string, role: "SUPER_ADMIN" | "DIRECTION" | "ENSEIGNANT" | "ELEVE", classeId?: string) =>
    (await prisma.user.create({ data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;

  beforeAll(async () => {
    mkdirSync(path.dirname(fichier), { recursive: true });
    writeFileSync(fichier, `<!doctype html><html><head><title>Page de test</title></head><body><div class="correction">SOLUTION</div></body></html>`);
    b = await import("../lib/cours-html/bibliotheque");
    d = await import("../lib/studio/devoirs");
    prisma = (await import("../lib/prisma")).prisma;
    for (const id of [A, B]) await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    for (const etab of [A, B]) {
      const annee = await prisma.anneeScolaire.create({ data: { etablissementId: etab, libelle: "test", dateDebut: new Date(Date.now() - 60 * 864e5), dateFin: new Date(Date.now() + 200 * 864e5), courante: true } });
      const niveau = await prisma.niveau.create({ data: { etablissementId: etab, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
      const c = await prisma.classe.create({ data: { etablissementId: etab, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } });
      if (etab === A) {
        ids.classe = c.id;
        ids.classe2 = (await prisma.classe.create({ data: { etablissementId: A, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 2" } })).id;
      } else ids.classeB = c.id;
    }
    ids.matiere = (await prisma.matiere.create({ data: { etablissementId: A, code: "NSI", nom: "NSI", nomAr: "NSI" } })).id;
    ids.prof = await compte(A, "prof", "ENSEIGNANT");
    ids.collegue = await compte(A, "collegue", "ENSEIGNANT");
    ids.direction = await compte(A, "direction", "DIRECTION");
    ids.e1 = await compte(A, "e1", "ELEVE", ids.classe);
    ids.e2 = await compte(A, "e2", "ELEVE", ids.classe2);
    ids.eB = await compte(B, "eB", "ELEVE", ids.classeB);
    ids.admin = await compte(null, "admin", "SUPER_ADMIN");
    const cours = await prisma.cours.create({ data: { etablissementId: A, enseignantId: ids.prof, matiereId: ids.matiere, titre: "Arithmétique", statut: "PUBLIE", contenu: [bloc] } });
    ids.cours = cours.id;
    const version = await prisma.versionCours.create({ data: { coursId: cours.id, numero: 1, titre: "Arithmétique", contenu: [bloc] } });
    const sansPage = await prisma.versionCours.create({ data: { coursId: cours.id, numero: 2, titre: "Sans page", contenu: [] } });
    const ouvertLe = new Date(Date.now() - 3600_000);
    ids.devoir = (await prisma.devoirCours.create({ data: { etablissementId: A, coursId: cours.id, versionId: version.id, classeId: ids.classe, ouvertLe, reglages: { mode: "devoir", correction: "apres_correction" } } })).id;
    ids.devoirSansPage = (await prisma.devoirCours.create({ data: { etablissementId: A, coursId: cours.id, versionId: sansPage.id, classeId: ids.classe, ouvertLe } })).id;
  }, 60_000);

  afterAll(async () => {
    rmSync(fichier, { force: true });
    await prisma.user.deleteMany({ where: { OR: [{ etablissementId: { in: [A, B] } }, { id: ids.admin }] } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  const demande = (extra: { devoir?: string; cours?: string }) => ({ page: PAGE, langue: "fr" as const, ...extra });

  it("page fermée à l'établissement : personne ne la voit, sauf l'administrateur", async () => {
    expect(await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ devoir: ids.devoir }))).toBeNull();
    expect(await b.contexteDePage(acces(ids.prof, "ENSEIGNANT", A), demande({ devoir: ids.devoir }))).toBeNull();
    expect((await b.contexteDePage(acces(ids.admin, "SUPER_ADMIN", null), demande({})))?.corrigeAutorise).toBe(true);
    expect(await b.pagesDeLEtablissement(A)).toEqual([]);
  });

  it("seul l'administrateur ouvre une page à un établissement", async () => {
    await expect(b.reglerAcces(ids.direction, [PAGE], [A], true)).rejects.toThrow();
    expect(await b.reglerAcces(ids.admin, [PAGE, "page-inconnue"], [A], true)).toBe(1);
    expect((await b.pagesDeLEtablissement(A)).map((p) => p.id)).toEqual([PAGE]);
    expect(await b.pagesDeLEtablissement(B)).toEqual([]);
  });

  it("élève de la classe : la page sans le corrigé, collage bloqué ; puis corrigé rendu visible par l'enseignant", async () => {
    const avant = await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ devoir: ids.devoir }));
    expect(avant).toMatchObject({ fichier: `${PAGE}.html`, estProf: false, corrigeAutorise: false, collageLibre: false, calculatrice: false });
    expect(await d.reglerPageDuDevoir(A, ids.collegue, ids.devoir, { corrigeVisible: true })).toEqual({ ok: false, erreur: "introuvable" });
    expect(await d.reglerPageDuDevoir(A, ids.prof, ids.devoir, { corrigeVisible: true })).toEqual({ ok: true });
    const apres = await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ devoir: ids.devoir }));
    expect(apres).toMatchObject({ corrigeAutorise: true, collageLibre: true });
    await d.reglerPageDuDevoir(A, ids.prof, ids.devoir, { corrigeVisible: false, collageAutorise: true });
    expect(await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ devoir: ids.devoir }))).toMatchObject({ corrigeAutorise: false, collageLibre: true });
  });

  it("élève d'une autre classe ou d'un autre établissement : rien", async () => {
    expect(await b.contexteDePage(acces(ids.e2, "ELEVE", A), demande({ devoir: ids.devoir }))).toBeNull();
    await b.reglerAcces(ids.admin, [PAGE], [B], true);
    expect(await b.contexteDePage(acces(ids.eB, "ELEVE", B), demande({ devoir: ids.devoir }))).toBeNull();
    expect(await b.contexteDePage(acces(ids.eB, "ELEVE", B), demande({ cours: ids.cours }))).toBeNull();
  });

  it("un devoir qui n'affiche pas la page ne l'ouvre pas", async () => {
    expect(await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ devoir: ids.devoirSansPage }))).toBeNull();
    expect(await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({}))).toBeNull();
  });

  it("enseignant du cours et direction : avec le corrigé ; un collègue sans lien : rien", async () => {
    expect((await b.contexteDePage(acces(ids.prof, "ENSEIGNANT", A), demande({ devoir: ids.devoir })))?.corrigeAutorise).toBe(true);
    expect((await b.contexteDePage(acces(ids.prof, "ENSEIGNANT", A), demande({ cours: ids.cours })))?.estProf).toBe(true);
    expect((await b.contexteDePage(acces(ids.direction, "DIRECTION", A), demande({ devoir: ids.devoir })))?.estProf).toBe(true);
    expect(await b.contexteDePage(acces(ids.collegue, "ENSEIGNANT", A), demande({ devoir: ids.devoir }))).toBeNull();
    expect(await b.contexteDePage(acces(ids.collegue, "ENSEIGNANT", A), demande({ cours: ids.cours }))).toBeNull();
    expect(await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ cours: ids.cours }))).toBeNull();
  });

  it("l'aménagement « calculatrice » de l'élève ajoute la calculatrice ; une page fermée ensuite redevient introuvable", async () => {
    await prisma.amenagementEleve.create({ data: { etablissementId: A, eleveId: ids.e1, type: "CALCULATRICE" } });
    expect((await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ devoir: ids.devoir })))?.calculatrice).toBe(true);
    await b.reglerAcces(ids.admin, [PAGE], [A], false);
    expect(await b.contexteDePage(acces(ids.e1, "ELEVE", A), demande({ devoir: ids.devoir }))).toBeNull();
  });
});
