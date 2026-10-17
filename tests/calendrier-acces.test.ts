// Calendrier scolaire : isolement entre établissements et chargement des
// fériés, vérifiés sur une base de développement avec deux établissements
// jetables (supprimés à la fin). Sans DATABASE_URL (ou en production), ces
// tests sont passés.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const baseDisponible = !!process.env.DATABASE_URL && !process.env.VERCEL && process.env.NODE_ENV !== "production";

describe.skipIf(!baseDisponible)("calendrier scolaire : isolement et fériés", () => {
  let c: typeof import("../lib/calendrier");
  let edt: typeof import("../lib/edt");
  let prisma: (typeof import("../lib/prisma"))["prisma"];

  const suffixe = `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
  const A = `test-calendrier-a-${suffixe}`;
  const B = `test-calendrier-b-${suffixe}`;
  const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

  beforeAll(async () => {
    c = await import("../lib/calendrier");
    edt = await import("../lib/edt");
    prisma = (await import("../lib/prisma")).prisma;
    for (const id of [A, B]) {
      await prisma.etablissement.create({ data: { id, nom: id, type: "COLLEGE", ville: "Test" } });
      await prisma.anneeScolaire.create({ data: { etablissementId: id, libelle: "2026-2027", dateDebut: d("2026-09-15"), dateFin: d("2027-06-30"), courante: true } });
    }
  }, 60_000);

  afterAll(async () => {
    await prisma.etablissement.deleteMany({ where: { id: { in: [A, B] } } });
    await prisma.$disconnect();
  }, 60_000);

  it("les fériés se chargent une fois, dans l'établissement demandé seulement", async () => {
    const premier = await c.chargerFeries(A, (cle) => cle);
    expect(premier.ok && premier.ajoutes).toBeGreaterThan(8);
    expect(await c.chargerFeries(A, (cle) => cle)).toEqual({ ok: true, ajoutes: 0 });
    expect((await c.lireCalendrier(B))?.jours).toEqual([]);
    const evacuation = (await c.lireCalendrier(A))?.jours.find((j) => j.cle === "evacuation");
    expect(evacuation).toMatchObject({ type: "FERIE", debut: d("2026-10-15"), estime: false });
    // L'appel est bloqué ce jour-là, dans cet établissement seulement ; les appels du jour sont vides.
    expect(await edt.estSansCours(A, d("2026-10-15"))).toBe(true);
    expect(await edt.estSansCours(A, d("2026-10-16"))).toBe(false);
    expect(await edt.estSansCours(B, d("2026-10-15"))).toBe(false);
    expect(await edt.regleDAppel(A, "personne", { classeId: "x", matiereId: "y", date: d("2026-10-15"), heure: 8 })).toBe("jourSansCours");
    expect(await edt.appelsDuJour(A, d("2026-10-15"))).toEqual([]);
  });

  it("vacances : ajoutées dans l'année ; retirées et confirmées seulement par leur établissement", async () => {
    expect(await c.ajouterJourSansCours(A, { type: "VACANCES", debut: d("2026-12-21"), fin: d("2027-01-03"), libelle: "Hiver" })).toEqual({ ok: true });
    expect(await c.ajouterJourSansCours(A, { type: "VACANCES", debut: d("2027-07-01"), fin: d("2027-07-02"), libelle: "Été" })).toEqual({ ok: false, erreur: "horsAnnee" });
    expect((await c.joursSansCoursEntre(A, d("2026-12-28"), d("2027-01-02"))).map((j) => j.libelle)).toContain("Hiver");
    expect(await c.joursSansCoursEntre(B, d("2026-12-28"), d("2027-01-02"))).toEqual([]);

    const fitr = (await c.lireCalendrier(A))!.jours.find((j) => j.cle === "aid-fitr")!;
    expect(fitr.estime).toBe(true);
    expect(await c.confirmerJourSansCours(B, fitr.id, d("2027-03-10"))).toEqual({ ok: false, erreur: "introuvable" });
    expect(await c.confirmerJourSansCours(A, fitr.id, d("2027-03-10"))).toEqual({ ok: true });
    expect((await c.lireCalendrier(A))!.jours.find((j) => j.id === fitr.id)).toMatchObject({ debut: d("2027-03-10"), fin: d("2027-03-11"), estime: false });

    const hiver = (await c.lireCalendrier(A))!.jours.find((j) => j.libelle === "Hiver")!;
    expect(await c.supprimerJourSansCours(B, hiver.id)).toEqual({ ok: false, erreur: "introuvable" });
    expect(await c.supprimerJourSansCours(A, hiver.id)).toEqual({ ok: true });
  });
});
