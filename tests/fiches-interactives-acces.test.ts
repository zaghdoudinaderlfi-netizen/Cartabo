// Documents interactifs : qui écrit, qui remplit, qui relit. Vérifié sur la base
// de développement avec deux établissements jetables (supprimés à la fin). Le
// stockage est simulé : les images de page sont de simples chemins.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

const stockage = { tailles: new Map<string, number>(), retires: [] as string[] };
vi.mock("../lib/cours-stockage", () => ({
  BUCKET_COURS: "test",
  retirerDuStockage: async (chemins: string[]) => void stockage.retires.push(...chemins),
  adresseDEnvoi: async (chemin: string) => `https://stockage.test/envoi/${chemin}`,
  tailleDansLeStockage: async (chemin: string) => stockage.tailles.get(chemin) ?? null,
  adressesDeLecture: async (chemins: string[]) => chemins.map((c) => `https://stockage.test/lecture/${c}`),
}));

describe.skipIf(!baseDisponible)("documents interactifs : périmètre de chaque rôle", () => {
  let f: typeof import("../lib/fiches-interactives");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-fiches-a-${suffixe}`;
  const B = `test-fiches-b-${suffixe}`;
  const jour = new Date();
  const dans = (jours: number) => new Date(jour.getTime() + jours * 24 * 3600 * 1000);

  // A : T1 enseigne M1 aux classes 1 et 2, T2 enseigne M2 à la classe 1. e1 en classe 1, e2 en classe 2, e3 sans classe.
  const a = { classe1: "", classe2: "", m1: "", m2: "", t1: "", t2: "", e1: "", e2: "", e3: "", tous: "", classe2Seule: "", brouillon: "", pages: "" };
  const b = { classe: "", m: "", t: "", e: "", fiche: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const ZONES = [
    { id: "ville", page: 0, type: "champ", x: 100, y: 100, l: 200, h: 40, attendu: "Tunis" },
    { id: "redac", page: 0, type: "texte", x: 100, y: 200, l: 400, h: 120, attendu: "" },
    { id: "vrai", page: 0, type: "case", x: 100, y: 400, l: 40, h: 40, attendu: "oui" },
  ];

  async function compte(etablissementId: string, r: "ENSEIGNANT" | "ELEVE", nom: string, classeId: string | null = null) {
    return (await prisma.user.create({ data: { etablissementId, role: r, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId } })).id;
  }
  async function structure(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test", formule: "GESTION_AVANCEE" } });
    const annee = await prisma.anneeScolaire.create({ data: { etablissementId, libelle: "test", dateDebut: dans(-60), dateFin: dans(200), courante: true } });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    return {
      classe: async (nom: string) => (await prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } })).id,
      matiere: async (code: string) => (await prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } })).id,
    };
  }
  const saisie = (matiereId: string, titre: string, classeIds: string[] = [], html = "<h1>Titre</h1><p>Texte du document.</p>") => ({ matiereId, titre, consigne: "", classeIds, source: "HTML" as const, html });
  async function creer(etablissementId: string, enseignantId: string, s: ReturnType<typeof saisie>, publier = true) {
    const resultat = await f.creerFiche(etablissementId, enseignantId, s);
    if (!resultat.ok) throw new Error(resultat.erreur);
    expect(await f.enregistrerZones(etablissementId, enseignantId, resultat.ficheId, ZONES)).toEqual({ ok: true });
    if (publier) expect(await f.publierFiche(etablissementId, enseignantId, resultat.ficheId, true)).toEqual({ ok: true });
    return resultat.ficheId;
  }
  const titresPour = async (etablissementId: string, eleveId: string) => (await f.fichesDeLEleve(etablissementId, eleveId)).map((x) => x.titre).sort();

  beforeAll(async () => {
    f = await import("../lib/fiches-interactives");
    prisma = (await import("../lib/prisma")).prisma;
    const sa = await structure(A);
    a.classe1 = await sa.classe("7 B 1");
    a.classe2 = await sa.classe("7 B 2");
    a.m1 = await sa.matiere("M1");
    a.m2 = await sa.matiere("M2");
    a.t1 = await compte(A, "ENSEIGNANT", "t1-a");
    a.t2 = await compte(A, "ENSEIGNANT", "t2-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe1);
    a.e2 = await compte(A, "ELEVE", "e2-a", a.classe2);
    a.e3 = await compte(A, "ELEVE", "e3-a");
    await prisma.enseignement.createMany({ data: [{ classeId: a.classe1, matiereId: a.m1, enseignantId: a.t1 }, { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 }, { classeId: a.classe1, matiereId: a.m2, enseignantId: a.t2 }] });
    const sb = await structure(B);
    b.classe = await sb.classe("7 B 1");
    b.m = await sb.matiere("M1");
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
  }, 60_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un enseignant crée un document pour ses classes ; le HTML est nettoyé ; jamais pour un autre ni une autre école", async () => {
    a.tous = await creer(A, a.t1, saisie(a.m1, "Pour tous", [], '<title>Onglet</title><style>p{color:red}</style><h1>Carte</h1><script>alert(1)</script><p onclick="x()">Texte <img src="javascript:alert(1)"><img src="data:image/png;base64,AAAA"></p><iframe src="https://exemple.tn"></iframe>'));
    a.classe2Seule = await creer(A, a.t1, saisie(a.m1, "Pour la classe 2", [a.classe2]));
    a.brouillon = await creer(A, a.t1, saisie(a.m1, "Brouillon"), false);
    b.fiche = await creer(B, b.t, saisie(b.m, "École B"));

    const html = (await f.ficheAModifier(A, a.t1, a.tous))!.html;
    expect(html).toContain("<h1>Carte</h1>");
    expect(html).toContain("data:image/png;base64,AAAA");
    expect(html).not.toMatch(/script|onclick|javascript:|iframe|color:red|Onglet|alert/);

    expect(await f.creerFiche(A, a.t1, saisie(a.m2, "Matière d'un collègue"))).toEqual(introuvable);
    expect(await f.creerFiche(A, a.t2, saisie(a.m2, "Classe où il n'enseigne pas", [a.classe2]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await f.creerFiche(A, a.t1, saisie(a.m1, "Classe d'une autre école", [b.classe]))).toEqual({ ok: false, erreur: "classeInconnue" });
    expect(await f.creerFiche(B, a.t1, saisie(a.m1, "Au nom d'une autre école"))).toEqual(introuvable);
    expect(await f.creerFiche(A, a.t1, saisie(a.m1, "Vide", [], "<script>x</script><p>  </p>"))).toEqual({ ok: false, erreur: "documentVide" });
    expect(await prisma.fiche.count({ where: { etablissementId: { in: [A, B] } } })).toBe(4);
  });

  it("un enseignant ne voit, ne modifie, ne publie et ne supprime que ses propres documents", async () => {
    expect(await f.fichesDeLEnseignant(A, a.t2, a.m1)).toBeNull();
    expect((await f.fichesDeLEnseignant(A, a.t2, a.m2))?.fiches).toEqual([]);
    expect(await f.fichesDeLEnseignant(B, a.t1, a.m1)).toBeNull();
    for (const [etablissementId, intrus] of [[A, a.t2], [B, b.t], [B, a.t1]] as const) {
      expect(await f.ficheAModifier(etablissementId, intrus, a.tous)).toBeNull();
      expect(await f.rendusDeLaFiche(etablissementId, intrus, a.tous)).toBeNull();
      expect(await f.renduDeLEleve(etablissementId, intrus, a.tous, a.e1)).toBeNull();
      expect(await f.enregistrerZones(etablissementId, intrus, a.tous, [])).toEqual(introuvable);
      expect(await f.enregistrerReglages(etablissementId, intrus, { id: a.tous, titre: "Détourné", consigne: "", classeIds: [] })).toEqual(introuvable);
      expect(await f.publierFiche(etablissementId, intrus, a.tous, false)).toEqual(introuvable);
      expect(await f.preparerPage(etablissementId, intrus, a.tous)).toEqual(introuvable);
      expect(await f.annoterRendu(etablissementId, intrus, a.tous, a.e1, { commentaire: "x" })).toEqual(introuvable);
      expect(await f.supprimerFiche(etablissementId, intrus, a.tous)).toEqual(introuvable);
    }
    expect(await f.enregistrerZones(A, a.t1, a.tous, [{ id: "x", page: 0, type: "champ", x: 0, y: 0, l: 10, h: 10 }])).toEqual({ ok: false, erreur: "zonesInvalides" });
    expect((await f.fichesDeLEnseignant(A, a.t1, a.m1))?.fiches.map((x) => [x.titre, x.publie, x.zones]).sort()).toEqual([["Brouillon", false, 3], ["Pour la classe 2", true, 3], ["Pour tous", true, 3]]);
    expect((await f.matieresAvecFiches(A, a.t1)).map((m) => [m.matiere.id, m.fiches, m.publiees])).toEqual([[a.m1, 3, 2]]);
  });

  it("un document « pages » : chaque image reste dans son dossier et sa taille est relue dans le stockage", async () => {
    const cree = await f.creerFiche(A, a.t1, { ...saisie(a.m1, "En pages"), source: "PAGES", html: "" });
    if (!cree.ok) throw new Error(cree.erreur);
    a.pages = cree.ficheId;
    expect(await f.publierFiche(A, a.t1, a.pages, true)).toEqual({ ok: false, erreur: "sansContenu" });
    expect(await f.preparerPage(A, a.t1, a.tous)).toEqual(introuvable); // document en HTML : pas de pages

    const p1 = await f.preparerPage(A, a.t1, a.pages);
    const p2 = await f.preparerPage(A, a.t1, a.pages);
    if (!p1.ok || !p2.ok) throw new Error("refus inattendu");
    expect(p1.chemin.startsWith(`${A}/fiches/${a.pages}/`)).toBe(true);
    const page = (chemin: string) => ({ chemin, largeur: 1400, hauteur: 1980 });
    expect(await f.enregistrerPages(A, a.t1, a.pages, [page(p1.chemin)])).toEqual({ ok: false, erreur: "pageInvalide" }); // rien dans le stockage
    stockage.tailles.set(p1.chemin, 150_000).set(p2.chemin, 150_000);
    expect(await f.enregistrerPages(A, a.t1, a.pages, [page(`${A}/fiches/${a.tous}/123e4567-e89b-42d3-a456-426614174000.webp`)])).toEqual({ ok: false, erreur: "pageInvalide" }); // dossier d'un autre document
    expect(await f.enregistrerPages(A, a.t1, a.pages, [page(p1.chemin), page(p1.chemin)])).toEqual({ ok: false, erreur: "pageInvalide" });
    expect(await f.enregistrerPages(A, a.t1, a.pages, [])).toEqual({ ok: false, erreur: "pageInvalide" });
    expect(await f.enregistrerPages(B, b.t, a.pages, [page(p1.chemin)])).toEqual(introuvable);
    expect(await f.enregistrerPages(A, a.t1, a.pages, [page(p1.chemin), page(p2.chemin)])).toEqual({ ok: true });
    expect(await f.enregistrerZones(A, a.t1, a.pages, [{ ...ZONES[0], page: 1 }])).toEqual({ ok: true });
    expect((await f.ficheAModifier(A, a.t1, a.pages))?.pages.map((p) => p.adresse)).toEqual([p1.chemin, p2.chemin].map((c) => `https://stockage.test/lecture/${c}`));

    // Remplacer les pages par une seule : l'ancienne quitte le stockage, la zone de la page 2 disparaît.
    expect(await f.enregistrerPages(A, a.t1, a.pages, [page(p1.chemin)])).toEqual({ ok: true });
    expect(stockage.retires).toContain(p2.chemin);
    expect((await f.ficheAModifier(A, a.t1, a.pages))?.zones).toEqual([]);
    stockage.tailles.set(p1.chemin, 50_000_000);
    expect(await f.enregistrerPages(A, a.t1, a.pages, [page(p1.chemin)])).toEqual({ ok: false, erreur: "pageInvalide" }); // trop lourde
    expect(await f.supprimerFiche(A, a.t1, a.pages)).toEqual({ ok: true });
    expect(stockage.retires.filter((c) => c === p1.chemin).length).toBeGreaterThanOrEqual(1);
  });

  it("l'élève ne voit que les documents publiés de sa classe, sans les réponses attendues", async () => {
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
    expect(await titresPour(A, a.e2)).toEqual(["Pour la classe 2", "Pour tous"]);
    expect(await titresPour(A, a.e3)).toEqual([]);
    expect(await titresPour(B, b.e)).toEqual(["École B"]);
    expect(await titresPour(B, a.e1)).toEqual([]);
    expect(await titresPour(A, a.t1)).toEqual([]);

    const fiche = await f.fichePourLEleve(A, a.e1, a.tous);
    expect(fiche).toMatchObject({ titre: "Pour tous", rendueLe: null, correction: null, commentaire: "", valeurs: { champs: {}, liens: [], traits: [] } });
    expect(fiche?.zones.map((z) => [z.id, z.attendu])).toEqual([["ville", ""], ["redac", ""], ["vrai", ""]]);
    expect(JSON.stringify(fiche)).not.toContain("Tunis");
    for (const [etablissementId, eleveId, ficheId] of [[A, a.e1, a.brouillon], [A, a.e1, a.classe2Seule], [A, a.e1, b.fiche], [B, b.e, a.tous], [B, a.e1, a.tous], [A, a.e3, a.tous], [A, a.t1, a.tous]] as const) {
      expect(await f.fichePourLEleve(etablissementId, eleveId, ficheId)).toBeNull();
      expect(await f.enregistrerValeurs(etablissementId, eleveId, ficheId, { champs: { ville: "Tunis" } }, true)).toEqual(introuvable);
    }
    expect(await prisma.reponseFiche.count({ where: { etablissementId: { in: [A, B] } } })).toBe(0);
  });

  it("l'élève enregistre, reprend, puis rend son compte rendu ; rendu, il ne se modifie plus et la correction arrive", async () => {
    expect(await f.enregistrerValeurs(A, a.e1, a.tous, { champs: { ville: "Sfax", redac: "Début", inconnue: "x" } }, false)).toEqual({ ok: true, rendue: false });
    let fiche = await f.fichePourLEleve(A, a.e1, a.tous);
    expect(fiche).toMatchObject({ valeurs: { champs: { ville: "Sfax", redac: "Début" } }, rendueLe: null, correction: null });
    expect((await f.fichesDeLEleve(A, a.e1))[0].etat).toBe("enCours");

    expect(await f.enregistrerValeurs(A, a.e1, a.tous, { champs: { ville: " tunis ", redac: "Fini", vrai: true } }, true)).toEqual({ ok: true, rendue: true });
    fiche = await f.fichePourLEleve(A, a.e1, a.tous);
    expect(fiche?.rendueLe).toBeInstanceOf(Date);
    expect(fiche?.correction).toEqual({ justes: 2, total: 2, parZone: { ville: true, vrai: true } });
    expect((await f.fichesDeLEleve(A, a.e1))[0].etat).toBe("rendu");
    expect(await f.enregistrerValeurs(A, a.e1, a.tous, { champs: { ville: "Sousse" } }, false)).toEqual({ ok: false, erreur: "dejaRendue" });
    expect((await f.fichePourLEleve(A, a.e1, a.tous))?.valeurs.champs.ville).toBe("tunis");
    // L'élève de l'autre classe a son propre compte rendu.
    expect(await f.enregistrerValeurs(A, a.e2, a.tous, { champs: { ville: "Bizerte" } }, false)).toEqual({ ok: true, rendue: false });
    expect((await f.fichePourLEleve(A, a.e1, a.tous))?.valeurs.champs.ville).toBe("tunis");
  });

  it("l'enseignant relit les comptes rendus de ses classes, laisse un mot, rouvre", async () => {
    const rendus = await f.rendusDeLaFiche(A, a.t1, a.tous);
    expect(rendus?.fiche).toMatchObject({ zones: 3, corrigees: 2 });
    expect(rendus?.classes.map((c) => [c.id, c.eleves.map((e) => [e.eleve.id, e.etat, e.justes, e.total])])).toEqual([
      [a.classe1, [[a.e1, "rendu", 2, 2]]],
      [a.classe2, [[a.e2, "enCours", 0, 2]]],
    ]);
    const rendu = await f.renduDeLEleve(A, a.t1, a.tous, a.e1);
    expect(rendu).toMatchObject({ commence: true, valeurs: { champs: { ville: "tunis", redac: "Fini", vrai: true } }, correction: { justes: 2, total: 2 } });
    expect(rendu?.fiche.zones.find((z) => z.id === "ville")?.attendu).toBe("Tunis"); // l'enseignant voit la réponse attendue
    expect(await f.renduDeLEleve(A, a.t1, a.tous, b.e)).toBeNull(); // élève d'une autre école
    expect(await f.renduDeLEleve(A, a.t1, a.classe2Seule, a.e1)).toBeNull(); // élève d'une classe non concernée
    expect(await f.annoterRendu(A, a.t1, a.tous, b.e, { commentaire: "x" })).toEqual(introuvable);

    expect(await f.annoterRendu(A, a.t1, a.tous, a.e1, { commentaire: "Très bien." })).toEqual({ ok: true });
    expect((await f.fichePourLEleve(A, a.e1, a.tous))?.commentaire).toBe("Très bien.");
    expect(await f.annoterRendu(A, a.t1, a.tous, a.e2, { commentaire: "À finir." })).toEqual({ ok: true });
    expect((await f.fichePourLEleve(A, a.e2, a.tous))?.commentaire).toBe(""); // pas encore rendu : le mot attend
    expect(await f.annoterRendu(A, a.t1, a.tous, a.e1, { commentaire: "a".repeat(1001) })).toEqual({ ok: false, erreur: "commentaireTropLong" });

    expect(await f.annoterRendu(A, a.t1, a.tous, a.e1, { rouvrir: true })).toEqual({ ok: true });
    expect(await f.fichePourLEleve(A, a.e1, a.tous)).toMatchObject({ rendueLe: null, correction: null });
    expect(await f.enregistrerValeurs(A, a.e1, a.tous, { champs: { ville: "Tunis" } }, true)).toEqual({ ok: true, rendue: true });
  });

  it("un document disparaît chez l'élève en brouillon, si l'enseignant est suspendu ou n'enseigne plus la matière à sa classe", async () => {
    expect(await f.publierFiche(A, a.t1, a.tous, false)).toEqual({ ok: true });
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await f.fichePourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await f.publierFiche(A, a.t1, a.tous, true)).toEqual({ ok: true });
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "SUSPENDU" } });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect(await f.enregistrerValeurs(A, a.e2, a.tous, {}, false)).toEqual(introuvable);
    await prisma.user.update({ where: { id: a.t1 }, data: { statut: "ACTIF" } });
    await prisma.enseignement.deleteMany({ where: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
    expect(await titresPour(A, a.e2)).toEqual([]);
    expect((await f.rendusDeLaFiche(A, a.t1, a.tous))?.classes.map((c) => c.id)).toEqual([a.classe1]);
    expect(await f.renduDeLEleve(A, a.t1, a.tous, a.e2)).toBeNull();
    await prisma.enseignement.create({ data: { classeId: a.classe2, matiereId: a.m1, enseignantId: a.t1 } });
  });

  it("sans la formule « gestion + outils avancés », rien n'est lu ni écrit ; rien n'est effacé", async () => {
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION" } });
    const horsFormule = { ok: false, erreur: "formule" };
    expect(await f.fichesDeLEnseignant(A, a.t1, a.m1)).toBeNull();
    expect(await f.matieresAvecFiches(A, a.t1)).toEqual([]);
    expect(await f.ficheAModifier(A, a.t1, a.tous)).toBeNull();
    expect(await f.rendusDeLaFiche(A, a.t1, a.tous)).toBeNull();
    expect(await f.renduDeLEleve(A, a.t1, a.tous, a.e1)).toBeNull();
    expect(await f.creerFiche(A, a.t1, saisie(a.m1, "Hors formule"))).toEqual(horsFormule);
    expect(await f.enregistrerZones(A, a.t1, a.tous, [])).toEqual(horsFormule);
    expect(await f.publierFiche(A, a.t1, a.tous, false)).toEqual(horsFormule);
    expect(await f.preparerPage(A, a.t1, a.tous)).toEqual(horsFormule);
    expect(await f.annoterRendu(A, a.t1, a.tous, a.e1, { rouvrir: true })).toEqual(horsFormule);
    expect(await f.supprimerFiche(A, a.t1, a.tous)).toEqual(horsFormule);
    expect(await titresPour(A, a.e1)).toEqual([]);
    expect(await f.fichePourLEleve(A, a.e1, a.tous)).toBeNull();
    expect(await f.enregistrerValeurs(A, a.e2, a.tous, {}, false)).toEqual(horsFormule);
    await prisma.etablissement.update({ where: { id: A }, data: { formule: "GESTION_AVANCEE" } });
    expect(await titresPour(A, a.e1)).toEqual(["Pour tous"]);
  });

  it("supprimer un document n'emporte que le sien et ses comptes rendus", async () => {
    expect(await f.supprimerFiche(A, a.t1, a.tous)).toEqual({ ok: true });
    expect(await prisma.reponseFiche.count({ where: { etablissementId: A } })).toBe(0);
    expect(await prisma.fiche.count({ where: { etablissementId: A } })).toBe(2);
    expect(await titresPour(B, b.e)).toEqual(["École B"]);
  });
});
