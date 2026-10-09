// Bulletins : calcul sur des données réelles, isolement entre établissements
// et périmètre de chaque rôle, vérifiés sur la base de développement avec deux
// établissements jetables (supprimés à la fin). Sans DATABASE_URL (ou en
// production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aujourdHui } from "../lib/absences-regles";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("bulletins : calcul, isolement et périmètre des rôles", () => {
  let bu: typeof import("../lib/bulletins");
  let n: typeof import("../lib/notes");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-bulletins-a-${suffixe}`;
  const B = `test-bulletins-b-${suffixe}`;
  const JOUR_MS = 24 * 3600 * 1000;
  const jour = aujourdHui();
  const dans = (jours: number) => new Date(jour.getTime() + jours * JOUR_MS);

  // A : une classe, trois élèves, maths (coefficient 4) et arabe (pas de
  // coefficient au programme, donc 1). P1 est le parent de e1.
  const a = { classe: "", periode: "", niveau: "", maths: "", arabe: "", t: "", e1: "", e2: "", e3: "", p1: "", p2: "", synthese: "", controle: "" };
  const b = { classe: "", periode: "", m: "", t: "", e: "", p: "", type: "", mention: "" };
  const introuvable = { ok: false, erreur: "introuvable" };
  const OK = { ok: true };
  const note = (eleveId: string, valeur: number) => ({ eleveId, valeur, absent: false });

  async function compte(etablissementId: string, role: "ENSEIGNANT" | "ELEVE" | "PARENT", nom: string, classeId: string | null = null) {
    const u = await prisma.user.create({
      data: { etablissementId, role, nom, prenom: "Test", motDePasse: "inutilisable", identifiant: `${nom}-${suffixe}`, classeId },
    });
    return u.id;
  }

  async function structure(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({
      data: {
        etablissementId,
        libelle: "test",
        dateDebut: dans(-60),
        dateFin: dans(200),
        courante: true,
        periodes: { create: [{ nom: "T1", ordre: 1, dateDebut: dans(-60), dateFin: dans(30) }] },
      },
      include: { periodes: true },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = await prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom: "7 B 1" } });
    const matiere = (code: string) => prisma.matiere.create({ data: { etablissementId, code, nom: code, nomAr: code } });
    return { classe: classe.id, periode: annee.periodes[0].id, niveau: niveau.id, matiere };
  }

  async function evaluer(etablissementId: string, enseignantId: string, classeId: string, matiereId: string, titre: string, typeId: string | null, bareme: number, notes: ReturnType<typeof note>[]) {
    const r = await n.creerEvaluation(etablissementId, enseignantId, { classeId, matiereId, titre, date: jour, bareme, typeId });
    if (!r.ok) throw new Error(r.erreur);
    const s = await n.enregistrerNotes(etablissementId, enseignantId, r.valeur.id, notes);
    if (!s.ok) throw new Error(s.erreur);
  }

  beforeAll(async () => {
    bu = await import("../lib/bulletins");
    n = await import("../lib/notes");
    prisma = (await import("../lib/prisma")).prisma;

    const sa = await structure(A);
    Object.assign(a, { classe: sa.classe, periode: sa.periode, niveau: sa.niveau });
    a.maths = (await sa.matiere("MATHS")).id;
    a.arabe = (await sa.matiere("ARABE")).id;
    await prisma.programme.create({ data: { etablissementId: A, niveauId: a.niveau, matiereId: a.maths, coefficient: 4 } });
    a.t = await compte(A, "ENSEIGNANT", "t-a");
    a.e1 = await compte(A, "ELEVE", "e1-a", a.classe);
    a.e2 = await compte(A, "ELEVE", "e2-a", a.classe);
    a.e3 = await compte(A, "ELEVE", "e3-a", a.classe);
    a.p1 = await compte(A, "PARENT", "p1-a");
    a.p2 = await compte(A, "PARENT", "p2-a");
    await prisma.enseignement.createMany({ data: [a.maths, a.arabe].map((matiereId) => ({ classeId: a.classe, matiereId, enseignantId: a.t })) });
    await prisma.lienParentEleve.createMany({ data: [{ parentId: a.p1, eleveId: a.e1 }, { parentId: a.p2, eleveId: a.e2 }] });

    const sb = await structure(B);
    Object.assign(b, { classe: sb.classe, periode: sb.periode });
    b.m = (await sb.matiere("MATHS")).id;
    b.t = await compte(B, "ENSEIGNANT", "t-b");
    b.e = await compte(B, "ELEVE", "e-b", b.classe);
    b.p = await compte(B, "PARENT", "p-b");
    await prisma.enseignement.create({ data: { classeId: b.classe, matiereId: b.m, enseignantId: b.t } });
    await prisma.lienParentEleve.create({ data: { parentId: b.p, eleveId: b.e } });

    // Réglages de A : contrôle (poids 1), synthèse (poids 2), deux mentions.
    expect(await bu.creerType(A, { nom: "Contrôle", nomAr: null, poids: 1 })).toEqual(OK);
    expect(await bu.creerType(A, { nom: "Synthèse", nomAr: null, poids: 2 })).toEqual(OK);
    expect(await bu.creerType(A, { nom: "Synthèse", nomAr: null, poids: 3 })).toEqual({ ok: false, erreur: "typeExistant" });
    expect(await bu.creerMention(A, { seuil: 10, nom: "Passable", nomAr: null })).toEqual(OK);
    expect(await bu.creerMention(A, { seuil: 14, nom: "Bien", nomAr: null })).toEqual(OK);
    expect(await bu.creerMention(A, { seuil: 14, nom: "Autre", nomAr: null })).toEqual({ ok: false, erreur: "mentionExistante" });
    const types = await bu.listerTypes(A);
    a.controle = types.find((x) => x.nom === "Contrôle")!.id;
    a.synthese = types.find((x) => x.nom === "Synthèse")!.id;
    expect(await bu.creerType(B, { nom: "Type de B", nomAr: null, poids: 5 })).toEqual(OK);
    expect(await bu.creerMention(B, { seuil: 0, nom: "Mention de B", nomAr: null })).toEqual(OK);
    b.type = (await bu.listerTypes(B))[0].id;
    b.mention = (await bu.lireReglages(B)).mentions[0].id;

    // Maths : contrôle (e1 10, e2 16, e3 12) et synthèse (e1 16, e2 10 ; e3 absent).
    await evaluer(A, a.t, a.classe, a.maths, "Contrôle 1", a.controle, 20, [note(a.e1, 10), note(a.e2, 16), note(a.e3, 12)]);
    await evaluer(A, a.t, a.classe, a.maths, "Synthèse 1", a.synthese, 20, [note(a.e1, 16), note(a.e2, 10)]);
    // Arabe : une évaluation sur 10, sans type (e1 8, e2 6 ; e3 non noté).
    await evaluer(A, a.t, a.classe, a.arabe, "Dictée", null, 10, [note(a.e1, 8), note(a.e2, 6)]);
    await evaluer(B, b.t, b.classe, b.m, "Contrôle de B", b.type, 20, [note(b.e, 5)]);
  }, 120_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("les moyennes suivent les poids et les coefficients réglés par l'établissement", async () => {
    const calcul = await bu.calculerBulletinsDeLaClasse(A, a.classe, a.periode);
    const de = (eleveId: string) => calcul!.bulletins.find((x) => x.eleve.id === eleveId)!;
    const moyennes = (eleveId: string) => Object.fromEntries(de(eleveId).lignes.map((l) => [l.matiere.nom, [l.coefficient, l.moyenne]]));

    // e1 : maths (10 + 2 × 16) / 3 = 14 ; arabe 8/10 = 16 ; générale (14 × 4 + 16 × 1) / 5 = 14,4.
    expect(moyennes(a.e1)).toEqual({ ARABE: [1, 16], MATHS: [4, 14] });
    expect(de(a.e1).moyenne).toBe(14.4);
    expect(de(a.e1).mention?.nom).toBe("Bien");
    // e2 : maths (16 + 2 × 10) / 3 = 12 ; arabe 12 ; générale 12.
    expect(de(a.e2).moyenne).toBe(12);
    expect(de(a.e2).mention?.nom).toBe("Passable");
    // e3 : absent à la synthèse, non noté en arabe : seule sa note de contrôle compte.
    expect(moyennes(a.e3)).toEqual({ ARABE: [1, null], MATHS: [4, 12] });
    expect(de(a.e3).moyenne).toBe(12);
    expect(calcul!.effectif).toBe(3);
  });

  it("le rang n'apparaît que si l'établissement l'a choisi", async () => {
    const sans = await bu.calculerBulletinsDeLaClasse(A, a.classe, a.periode);
    expect(sans!.avecRang).toBe(false);
    expect(sans!.bulletins.every((x) => x.rang === null)).toBe(true);

    expect(await bu.definirRang(A, true)).toEqual(OK);
    const avec = await bu.calculerBulletinsDeLaClasse(A, a.classe, a.periode);
    // e1 premier ; e2 et e3 ex æquo, deuxièmes.
    expect(Object.fromEntries(avec!.bulletins.map((x) => [x.eleve.id, x.rang]))).toEqual({ [a.e1]: 1, [a.e2]: 2, [a.e3]: 2 });
    expect((await bu.lireReglages(B)).avecRang).toBe(false);
  });

  it("changer le poids d'un type change la moyenne ; supprimer le type ramène ses évaluations au poids 1", async () => {
    expect(await bu.modifierType(A, a.synthese, { nom: "Synthèse", nomAr: null, poids: 1 })).toEqual(OK);
    const egal = await bu.lireBulletin(A, a.e1, a.periode);
    // Maths (10 + 16) / 2 = 13.
    expect(egal!.bulletin.lignes.find((l) => l.matiere.nom === "MATHS")!.moyenne).toBe(13);
    expect(await bu.modifierType(A, a.synthese, { nom: "Synthèse", nomAr: null, poids: 3 })).toEqual(OK);
    // Maths (10 + 3 × 16) / 4 = 14,5.
    expect((await bu.lireBulletin(A, a.e1, a.periode))!.bulletin.lignes.find((l) => l.matiere.nom === "MATHS")!.moyenne).toBe(14.5);
    expect(await bu.supprimerType(A, a.synthese)).toEqual(OK);
    expect((await bu.lireBulletin(A, a.e1, a.periode))!.bulletin.lignes.find((l) => l.matiere.nom === "MATHS")!.moyenne).toBe(13);
    expect(await prisma.evaluation.count({ where: { etablissementId: A } })).toBe(3);
  });

  it("A ne lit ni ne règle rien de B", async () => {
    expect(await bu.calculerBulletinsDeLaClasse(A, b.classe, b.periode)).toBeNull();
    expect(await bu.calculerBulletinsDeLaClasse(A, a.classe, b.periode)).toBeNull();
    expect(await bu.lireBulletin(A, b.e, b.periode)).toBeNull();
    expect(await bu.lireBulletin(A, a.e1, b.periode)).toBeNull();
    expect(await bu.modifierType(A, b.type, { nom: "Détourné", nomAr: null, poids: 9 })).toEqual(introuvable);
    expect(await bu.supprimerType(A, b.type)).toEqual(introuvable);
    expect(await bu.supprimerMention(A, b.mention)).toEqual(introuvable);
    expect(await bu.definirCloture(A, b.periode, true)).toEqual(introuvable);
    expect((await bu.listerTypes(A)).some((x) => x.id === b.type)).toBe(false);
    expect((await bu.listerPeriodes(A)).map((p) => p.id)).toEqual([a.periode]);
    expect(await prisma.typeEvaluation.findUniqueOrThrow({ where: { id: b.type } })).toMatchObject({ nom: "Type de B", poids: 5 });
    expect((await prisma.periode.findUniqueOrThrow({ where: { id: b.periode } })).cloturee).toBe(false);
    // Un enseignant de A ne peut pas donner à son évaluation un type de B.
    expect(await n.creerEvaluation(A, a.t, { classeId: a.classe, matiereId: a.maths, titre: "X", date: jour, bareme: 20, typeId: b.type })).toEqual(introuvable);
  });

  it("l'élève et le parent ne lisent un bulletin qu'après la clôture, et seulement le leur", async () => {
    // Trimestre ouvert : rien n'est publié.
    expect(await bu.listerBulletinsPublies(A, a.e1)).toEqual([]);
    expect(await bu.lireBulletinDeLEleve(A, a.e1, a.periode)).toBeNull();
    expect(await bu.lireBulletinDeLEnfant(A, a.p1, a.e1, a.periode)).toBeNull();
    // La direction, elle, le lit déjà.
    expect(await bu.lireBulletin(A, a.e1, a.periode)).not.toBeNull();

    expect(await bu.definirCloture(A, a.periode, true)).toEqual(OK);
    expect((await bu.listerBulletinsPublies(A, a.e1)).map((p) => p.id)).toEqual([a.periode]);
    expect((await bu.lireBulletinDeLEleve(A, a.e1, a.periode))?.bulletin.eleve.id).toBe(a.e1);
    expect((await bu.lireBulletinDeLEnfant(A, a.p1, a.e1, a.periode))?.bulletin.moyenne).toBe(13.6);

    // Parent d'un autre élève de la même classe, parent d'une autre école, élève d'une autre école.
    for (const autre of [a.e2, a.e3, b.e]) {
      expect(await bu.lireBulletinDeLEnfant(A, a.p1, autre, a.periode)).toBeNull();
      expect(await bu.listerBulletinsPubliesDeLEnfant(A, a.p1, autre)).toEqual([]);
    }
    expect(await bu.lireBulletinDeLEnfant(A, b.p, b.e, b.periode)).toBeNull();
    expect(await bu.lireBulletinDeLEleve(A, b.e, b.periode)).toBeNull();
    expect(await bu.lireBulletinDeLEleve(B, b.e, b.periode)).toBeNull();
  });

  it("un trimestre clôturé fige les notes ; rouvert, il retire les bulletins", async () => {
    const evaluation = await prisma.evaluation.findFirstOrThrow({ where: { etablissementId: A, titre: "Contrôle 1" } });
    expect(await n.enregistrerNotes(A, a.t, evaluation.id, [note(a.e1, 0)])).toEqual({ ok: false, erreur: "periodeCloturee" });
    expect(await bu.definirCloture(A, a.periode, false)).toEqual(OK);
    expect(await bu.listerBulletinsPublies(A, a.e1)).toEqual([]);
    expect(await bu.lireBulletinDeLEleve(A, a.e1, a.periode)).toBeNull();
  });

  it("les absences et les retards du trimestre figurent sur le bulletin", async () => {
    const appel = await prisma.appel.create({ data: { etablissementId: A, classeId: a.classe, matiereId: a.maths, date: jour, heure: 8 } });
    await prisma.absence.createMany({
      data: [
        { etablissementId: A, appelId: appel.id, eleveId: a.e1, type: "ABSENCE" },
        { etablissementId: A, appelId: appel.id, eleveId: a.e2, type: "RETARD" },
      ],
    });
    const calcul = await bu.calculerBulletinsDeLaClasse(A, a.classe, a.periode);
    expect(calcul!.bulletins.map((x) => [x.absences, x.retards])).toEqual([[1, 0], [0, 1], [0, 0]]);
  });
});
