// Messagerie : qui peut écrire à qui, et qui lit quoi, vérifiés sur la base de
// développement avec deux établissements jetables (supprimés à la fin).
// Sans DATABASE_URL (ou en production), ces tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Acces } from "../lib/acces-compte";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("messagerie : destinataires permis et discussions privées", () => {
  let m: typeof import("../lib/messagerie");
  let c: typeof import("../lib/comptes");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-messagerie-a-${suffixe}`;
  const B = `test-messagerie-b-${suffixe}`;
  const email = (nom: string) => `${nom}-${suffixe}@test-messagerie.invalid`;
  const acces: Record<string, Acces> = {};

  async function preparer(etablissementId: string) {
    await prisma.etablissement.create({ data: { id: etablissementId, nom: etablissementId, type: "COLLEGE", ville: "Test" } });
    const annee = await prisma.anneeScolaire.create({
      data: { etablissementId, libelle: "2026-2027", dateDebut: new Date("2026-09-15"), dateFin: new Date("2027-06-30"), courante: true },
    });
    const niveau = await prisma.niveau.create({ data: { etablissementId, cycle: "COLLEGE", code: "C7", nom: "7", nomAr: "7", ordre: 7 } });
    const classe = (nom: string) => prisma.classe.create({ data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, nom } });
    const matiere = await prisma.matiere.create({ data: { etablissementId, code: "MATH", nom: "Maths", nomAr: "Maths" } });
    return { c1: (await classe("7 B 1")).id, c2: (await classe("7 B 2")).id, matiere: matiere.id };
  }

  async function creer(cle: string, etablissementId: string, role: "DIRECTION" | "VIE_SCOLAIRE" | "ENSEIGNANT" | "ELEVE" | "PARENT", classeId: string | null = null) {
    const r = await c.creerCompte(etablissementId, { role, nom: cle, prenom: "Test", nomAr: null, prenomAr: null, email: email(cle), classeId });
    if (!r.ok) throw new Error(r.erreur);
    const u = await prisma.user.findFirstOrThrow({ where: { OR: [{ email: r.valeur.connexion }, { identifiant: r.valeur.connexion }] } });
    acces[cle] = { id: u.id, role, etablissementId, isDemo: false };
  }
  const ids = async (qui: string) => (await m.destinatairesPossibles(acces[qui])).map((u) => u.id);
  const id = (qui: string) => acces[qui].id;
  const saisie = (destinataires: string[], objet = "Objet") => ({ objet, texte: "Bonjour", destinataireIds: destinataires.map(id) });

  beforeAll(async () => {
    m = await import("../lib/messagerie");
    c = await import("../lib/comptes");
    prisma = (await import("../lib/prisma")).prisma;

    const a = await preparer(A);
    const b = await preparer(B);
    await creer("direction", A, "DIRECTION");
    await creer("vieScolaire", A, "VIE_SCOLAIRE");
    await creer("prof", A, "ENSEIGNANT");
    await creer("profAilleurs", A, "ENSEIGNANT");
    await creer("eleve1", A, "ELEVE", a.c1);
    await creer("eleve2", A, "ELEVE", a.c1);
    await creer("eleveAutreClasse", A, "ELEVE", a.c2);
    await creer("parent1", A, "PARENT");
    await creer("parentAutreClasse", A, "PARENT");
    await creer("profB", B, "ENSEIGNANT");
    await creer("eleveB", B, "ELEVE", b.c1);
    await creer("vieScolaireB", B, "VIE_SCOLAIRE");

    await prisma.enseignement.create({ data: { classeId: a.c1, matiereId: a.matiere, enseignantId: id("prof") } });
    await prisma.enseignement.create({ data: { classeId: a.c2, matiereId: a.matiere, enseignantId: id("profAilleurs") } });
    await prisma.enseignement.create({ data: { classeId: b.c1, matiereId: b.matiere, enseignantId: id("profB") } });
    await prisma.lienParentEleve.create({ data: { parentId: id("parent1"), eleveId: id("eleve1") } });
    await prisma.lienParentEleve.create({ data: { parentId: id("parentAutreClasse"), eleveId: id("eleveAutreClasse") } });
  }, 180_000);

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.classe.deleteMany({ where: { etablissementId: { in: [A, B] } } });
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("un élève ne peut écrire qu'à ses enseignants et à la vie scolaire de son établissement", async () => {
    expect((await ids("eleve1")).sort()).toEqual([id("prof"), id("vieScolaire")].sort());
  });

  it("un parent écrit aux enseignants de son enfant, à la vie scolaire et à la direction", async () => {
    expect((await ids("parent1")).sort()).toEqual([id("prof"), id("vieScolaire"), id("direction")].sort());
  });

  it("un enseignant écrit au personnel, aux élèves de ses classes et à leurs parents, pas aux autres classes", async () => {
    expect((await ids("prof")).sort()).toEqual([id("direction"), id("vieScolaire"), id("profAilleurs"), id("eleve1"), id("eleve2"), id("parent1")].sort());
  });

  it("la direction et la vie scolaire écrivent à tout leur établissement, et à lui seul", async () => {
    const direction = await ids("direction");
    expect(direction).toHaveLength(8);
    for (const ailleurs of ["profB", "eleveB", "vieScolaireB"]) expect(direction).not.toContain(id(ailleurs));
    expect(await ids("vieScolaire")).toHaveLength(8);
  });

  it("un compte suspendu n'est plus proposé", async () => {
    await prisma.user.update({ where: { id: id("vieScolaire") }, data: { statut: "SUSPENDU" } });
    expect(await ids("eleve1")).toEqual([id("prof")]);
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["vieScolaire"]))).toEqual({ ok: false, erreur: "destinataireRefuse" });
    await prisma.user.update({ where: { id: id("vieScolaire") }, data: { statut: "ACTIF" } });
  });

  it("une discussion interdite est refusée en entier, et rien n'est créé", async () => {
    const avant = await prisma.discussion.count({ where: { etablissementId: { in: [A, B] } } });
    const refus = { ok: false, erreur: "destinataireRefuse" };
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["eleve2"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["parent1"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["direction"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["profAilleurs"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["profB"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["eleve1"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.parent1, saisie(["parentAutreClasse"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.prof, saisie(["eleveAutreClasse"]))).toEqual(refus);
    expect(await m.ouvrirDiscussion(acces.direction, saisie(["eleveB"]))).toEqual(refus);
    // Un destinataire permis accompagné d'un interdit : rien ne part.
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["prof", "eleve2"]))).toEqual(refus);
    expect(await prisma.discussion.count({ where: { etablissementId: { in: [A, B] } } })).toBe(avant);
  });

  it("un message à plusieurs élèves ouvre une discussion par élève : ils ne se lisent pas entre eux", async () => {
    const r = await m.ouvrirDiscussion(acces.prof, saisie(["eleve1", "eleve2"], "Devoir de lundi"));
    expect(r).toMatchObject({ ok: true, valeur: { nombre: 2 } });

    const pour1 = (await m.listerDiscussions(acces.eleve1)).filter((d) => d.objet === "Devoir de lundi");
    const pour2 = (await m.listerDiscussions(acces.eleve2)).filter((d) => d.objet === "Devoir de lundi");
    expect(pour1).toHaveLength(1);
    expect(pour2).toHaveLength(1);
    expect(pour1[0].id).not.toBe(pour2[0].id);
    expect(pour1[0]).toMatchObject({ nonLu: true, nombre: 1, dernierDeMoi: false, apercu: "Bonjour" });
    expect(pour1[0].autres.map((u) => u.id)).toEqual([id("prof")]);

    // L'élève 2 ne lit pas la discussion de l'élève 1 et n'y répond pas.
    expect(await m.lireDiscussion(acces.eleve2, pour1[0].id)).toBeNull();
    expect(await m.repondre(acces.eleve2, pour1[0].id, "Je m'incruste")).toEqual({ ok: false, erreur: "introuvable" });
    // Ni la direction, ni un compte d'un autre établissement, ni un identifiant inventé.
    expect(await m.lireDiscussion(acces.direction, pour1[0].id)).toBeNull();
    expect(await m.lireDiscussion(acces.profB, pour1[0].id)).toBeNull();
    expect(await m.lireDiscussion({ ...acces.eleve1, etablissementId: B }, pour1[0].id)).toBeNull();
    expect(await m.lireDiscussion(acces.eleve1, "inconnue")).toBeNull();
    expect((await prisma.messageDiscussion.count({ where: { discussionId: pour1[0].id } }))).toBe(1);
  });

  it("ouvrir une discussion la marque lue ; une réponse la rend non lue pour l'autre", async () => {
    const [discussion] = (await m.listerDiscussions(acces.eleve1)).filter((d) => d.objet === "Devoir de lundi");
    expect(await m.compterDiscussionsNonLues(id("eleve1"))).toBe(1);
    // Le nouveau message est aussi annoncé dans la cloche, jusqu'à l'ouverture de la discussion.
    const cloche = () => prisma.notification.count({ where: { destinataireId: id("eleve1"), lien: m.PAGE_DISCUSSION(discussion.id), lu: false } });
    expect(await cloche()).toBe(1);
    const lue = await m.lireDiscussion(acces.eleve1, discussion.id);
    expect(await cloche()).toBe(0);
    expect(lue?.messages.map((x) => x.texte)).toEqual(["Bonjour"]);
    expect(await m.compterDiscussionsNonLues(id("eleve1"))).toBe(0);

    expect(await m.compterDiscussionsNonLues(id("prof"))).toBe(0);
    expect(await m.repondre(acces.eleve1, discussion.id, "Merci monsieur")).toEqual({ ok: true, valeur: undefined });
    expect(await m.compterDiscussionsNonLues(id("prof"))).toBe(1);
    expect(await m.compterDiscussionsNonLues(id("eleve1"))).toBe(0);

    const cotéProf = (await m.listerDiscussions(acces.prof)).find((d) => d.id === discussion.id);
    expect(cotéProf).toMatchObject({ nonLu: true, nombre: 2, dernierDeMoi: false, apercu: "Merci monsieur" });
    // La dernière discussion à avoir bougé passe en tête.
    expect((await m.listerDiscussions(acces.prof))[0].id).toBe(discussion.id);
  });

  it("entre membres du personnel, une seule discussion commune", async () => {
    const r = await m.ouvrirDiscussion(acces.direction, saisie(["vieScolaire", "prof"], "Conseil de classe"));
    expect(r).toMatchObject({ ok: true, valeur: { nombre: 1 } });
    if (!r.ok) return;
    const vue = await m.lireDiscussion(acces.prof, r.valeur.id);
    expect(vue?.participants.map((u) => u.id).sort()).toEqual([id("direction"), id("vieScolaire"), id("prof")].sort());
    expect(await m.repondre(acces.vieScolaire, r.valeur.id, "D'accord")).toEqual({ ok: true, valeur: undefined });
    expect(await m.lireDiscussion(acces.profAilleurs, r.valeur.id)).toBeNull();
  });

  it("l'administration de la plateforme n'a pas de messagerie", async () => {
    const admin: Acces = { id: id("direction"), role: "SUPER_ADMIN", etablissementId: null, isDemo: false };
    expect(await m.destinatairesPossibles(admin)).toEqual([]);
    expect(await m.listerDiscussions(admin)).toEqual([]);
    expect(await m.ouvrirDiscussion(admin, saisie(["prof"]))).toEqual({ ok: false, erreur: "acces" });
  });

  it("un élève, un parent ou la vie scolaire ne joignent pas de fichier, même en forçant le formulaire", async () => {
    const fichier = { nom: "devoir.pdf", extension: "pdf", type: "application/pdf", taille: 1000 };
    const faux = [{ chemin: `${A}/messages/${id("eleve1")}/123e4567-e89b-42d3-a456-426614174000.pdf`, nom: "devoir.pdf" }];
    for (const qui of ["eleve1", "parent1", "vieScolaire"]) {
      expect(await m.preparerEnvoiFichier(acces[qui], fichier)).toEqual({ ok: false, erreur: "fichierRefuse" });
    }
    const [discussion] = (await m.listerDiscussions(acces.eleve1)).filter((d) => d.objet === "Devoir de lundi");
    const avant = await prisma.messageDiscussion.count({ where: { discussionId: discussion.id } });
    expect(await m.repondre(acces.eleve1, discussion.id, "Voici", faux)).toEqual({ ok: false, erreur: "fichierRefuse" });
    expect(await m.ouvrirDiscussion(acces.eleve1, saisie(["prof"]), faux)).toEqual({ ok: false, erreur: "fichierRefuse" });
    expect(await prisma.messageDiscussion.count({ where: { discussionId: discussion.id } })).toBe(avant);
    // Un enseignant ne joint pas un fichier du dossier d'un autre compte.
    expect(await m.repondre(acces.prof, discussion.id, "Voici", faux)).toEqual({ ok: false, erreur: "formulaire" });
    expect(await prisma.fichierMessage.count({ where: { message: { discussionId: discussion.id } } })).toBe(0);
  });

  it("un participant signale un message ; la direction et la vie scolaire le lisent, et lui seul", async () => {
    const [discussion] = (await m.listerDiscussions(acces.eleve1)).filter((d) => d.objet === "Devoir de lundi");
    const messages = (await m.lireDiscussion(acces.prof, discussion.id))!.messages;
    const deLEleve = messages.find((x) => x.auteurId === id("eleve1"))!;
    const duProf = messages.find((x) => x.auteurId === id("prof"))!;

    // Ni son propre message, ni celui d'une discussion où l'on n'est pas.
    expect(await m.signalerMessage(acces.eleve1, deLEleve.id, "")).toEqual({ ok: false, erreur: "sonMessage" });
    expect(await m.signalerMessage(acces.eleve2, deLEleve.id, "")).toEqual({ ok: false, erreur: "introuvable" });
    expect(await m.signalerMessage(acces.direction, deLEleve.id, "")).toEqual({ ok: false, erreur: "introuvable" });
    expect(await m.signalerMessage(acces.profB, deLEleve.id, "")).toEqual({ ok: false, erreur: "introuvable" });

    expect(await m.signalerMessage(acces.prof, deLEleve.id, "Ton déplacé")).toEqual({ ok: true, valeur: undefined });
    expect(await m.signalerMessage(acces.prof, deLEleve.id, "Encore")).toEqual({ ok: false, erreur: "dejaSignale" });
    // L'élève peut aussi signaler le message d'un adulte.
    expect(await m.signalerMessage(acces.eleve1, duProf.id, "")).toEqual({ ok: true, valeur: undefined });

    // Vu de la discussion : chacun ne voit que son propre signalement.
    const vueProf = (await m.lireDiscussion(acces.prof, discussion.id))!.messages;
    expect(vueProf.find((x) => x.id === deLEleve.id)?.signalements).toHaveLength(1);
    expect(vueProf.find((x) => x.id === duProf.id)?.signalements).toHaveLength(0);

    // La direction et la vie scolaire sont prévenues et lisent les deux messages signalés.
    // Deux signalements à quelques secondes d'écart : une seule ligne dans la cloche, qui en compte deux.
    const prevenue = await prisma.notification.findMany({ where: { destinataireId: id("direction"), lien: m.PAGE_SIGNALEMENTS }, select: { nombre: true, titre: true } });
    expect(prevenue).toEqual([{ nombre: 2, titre: "2 messages ont été signalés dans la messagerie." }]);
    for (const qui of ["direction", "vieScolaire"]) {
      const liste = await m.listerSignalements(acces[qui]);
      expect(liste.map((s) => s.message.texte).sort()).toEqual(["Bonjour", "Merci monsieur"]);
      expect(await m.compterSignalementsOuverts(acces[qui])).toBe(2);
    }
    // Personne d'autre, et pas la vie scolaire d'un autre établissement.
    for (const qui of ["prof", "eleve1", "parent1", "vieScolaireB"]) {
      expect(await m.listerSignalements(acces[qui])).toEqual([]);
      expect(await m.compterSignalementsOuverts(acces[qui])).toBe(0);
    }

    // Classer : réservé à la modération de l'établissement, une seule fois.
    const [premier] = await m.listerSignalements(acces.direction);
    expect(await m.classerSignalement(acces.prof, premier.id)).toEqual({ ok: false, erreur: "acces" });
    expect(await m.classerSignalement(acces.vieScolaireB, premier.id)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await m.classerSignalement(acces.vieScolaire, premier.id)).toEqual({ ok: true, valeur: undefined });
    expect(await m.classerSignalement(acces.direction, premier.id)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await m.compterSignalementsOuverts(acces.direction)).toBe(1);
    // Le message signalé n'a pas bougé.
    expect((await m.lireDiscussion(acces.eleve1, discussion.id))!.messages).toHaveLength(2);
  });

  it("une pièce jointe ne se télécharge que par un participant", async () => {
    const [discussion] = (await m.listerDiscussions(acces.eleve1)).filter((d) => d.objet === "Devoir de lundi");
    const message = (await m.lireDiscussion(acces.prof, discussion.id))!.messages[0];
    const fichier = await prisma.fichierMessage.create({ data: { messageId: message.id, nom: "sujet.pdf", chemin: `${A}/messages/${id("prof")}/123e4567-e89b-42d3-a456-426614174000.pdf`, type: "application/pdf", taille: 10 } });
    for (const qui of ["eleve2", "direction", "vieScolaire", "profB", "parent1"]) expect(await m.adresseDuFichierJoint(acces[qui], fichier.id)).toBeNull();
    // Un participant passe le contrôle d'accès (l'adresse dépend ensuite du stockage).
    expect(await m.adresseDuFichierJoint(acces.eleve1, fichier.id)).not.toBeNull();
    expect((await m.lireDiscussion(acces.eleve1, discussion.id))!.messages[0].fichiers.map((f) => f.nom)).toEqual(["sujet.pdf"]);
  });
});
