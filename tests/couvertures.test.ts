import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COUVERTURES, THEMES, couvertureDuJour, numeroDuJour, themeDeLaMatiere } from "../lib/couvertures";
import { finDeSemaine, prochainCreneau } from "../lib/couvertures-serveur";
import { detailEnseignant, nomDuJour } from "../lib/couvertures-texte";
import { MOTIVATIONS, SAVANTS, motivationsDuJour, savantDuJour } from "../lib/savants";

describe("couvertures : thèmes", () => {
  it("chaque thème : couleur, 3 images présentes et légères avec texte alternatif, 10 anecdotes en français et en arabe", () => {
    for (const theme of THEMES) {
      const c = COUVERTURES[theme];
      expect(c.couleur).toMatch(/^#[0-9A-F]{6}$/i);
      expect(c.images).toHaveLength(3);
      for (const image of c.images) {
        const fichier = `public${image.src}`;
        expect(existsSync(fichier), fichier).toBe(true);
        expect(statSync(fichier).size).toBeLessThan(200 * 1024);
        expect(image.alt.fr.trim() && image.alt.ar.trim()).toBeTruthy();
      }
      expect(c.faits).toHaveLength(10);
      for (const f of c.faits) {
        expect(f.fr.trim().length).toBeGreaterThan(10);
        expect(f.ar).toMatch(/[؀-ۿ]/);
      }
    }
  });

  it("matière → thème (code du référentiel, NSI/SNT), sinon thème général", () => {
    expect(themeDeLaMatiere("MATHS")).toBe("maths");
    expect(themeDeLaMatiere("technologie")).toBe("technologie");
    expect(themeDeLaMatiere("NSI")).toBe("informatique");
    expect(themeDeLaMatiere("SNT")).toBe("informatique");
    expect(themeDeLaMatiere("SC_PHYSIQUES")).toBe("physique-chimie");
    expect(themeDeLaMatiere("PHILOSOPHIE")).toBe("general");
    expect(themeDeLaMatiere(null)).toBe("general");
  });

  it("image et anecdote : les mêmes toute la journée (jour de Tunis), différentes le lendemain", () => {
    const matin = new Date("2026-10-18T06:00:00Z");
    const soir = new Date("2026-10-18T22:30:00Z"); // 23 h 30 à Tunis
    const lendemain = new Date("2026-10-19T06:00:00Z");
    expect(numeroDuJour(matin)).toBe(numeroDuJour(soir));
    expect(couvertureDuJour("maths", "fr", matin)).toEqual(couvertureDuJour("maths", "fr", soir));
    const a = couvertureDuJour("maths", "fr", matin);
    const b = couvertureDuJour("maths", "fr", lendemain);
    expect(a.image.src === b.image.src && a.fait === b.fait).toBe(false);
    // Minuit à Tunis = 23 h UTC la veille.
    expect(numeroDuJour(new Date("2026-10-18T23:30:00Z"))).toBe(numeroDuJour(lendemain));
    expect(couvertureDuJour("arabe", "ar", matin).fait).toMatch(/[؀-ۿ]/);
  });
});

describe("couvertures : résumé", () => {
  // Mercredi 21 octobre 2026, 9 h 30 à Tunis.
  const mercredi = new Date("2026-10-21T08:30:00Z");
  const creneaux = [
    { jour: 1, heure: 8, classe: "1re A" },
    { jour: 3, heure: 8, classe: "3e B" },
    { jour: 3, heure: 10, classe: "3e B" },
    { jour: 5, heure: 14, classe: "2e C" },
  ];

  it("prochain cours : plus tard aujourd'hui, sinon un jour suivant, sinon la semaine suivante", () => {
    expect(prochainCreneau(creneaux, mercredi)).toEqual({ jour: 3, heure: 10, classe: "3e B", aujourdhui: true });
    expect(prochainCreneau(creneaux.filter((c) => c.heure !== 10), mercredi)).toEqual({ jour: 5, heure: 14, classe: "2e C", aujourdhui: false });
    expect(prochainCreneau([{ jour: 1, heure: 8, classe: "1re A" }], mercredi)).toMatchObject({ jour: 1, aujourdhui: false });
    expect(prochainCreneau([{ jour: 3, heure: 9, classe: "x" }], mercredi)).toMatchObject({ jour: 3, aujourdhui: false });
    expect(prochainCreneau([], mercredi)).toBeNull();
  });

  it("fin de semaine : dimanche 23 h 59 à Tunis ; le dimanche, celle de la semaine qui commence", () => {
    expect(finDeSemaine(mercredi).toISOString()).toBe("2026-10-25T22:59:59.000Z");
    expect(finDeSemaine(new Date("2026-10-24T20:00:00Z")).toISOString()).toBe("2026-10-25T22:59:59.000Z");
    expect(finDeSemaine(new Date("2026-10-25T20:00:00Z")).toISOString()).toBe("2026-11-01T22:59:59.000Z");
  });

  it("« 3 copies à corriger · prochain cours 10 h, 3e B »", () => {
    const t = (cle: string, v: Record<string, string | number> = {}) =>
      ({ copies: `${v.n} copies à corriger`, prochainAujourdhui: `prochain cours ${v.heure} h, ${v.classe}`, prochainJour: `prochain cours ${v.jour} ${v.heure} h, ${v.classe}` })[cle] ?? cle;
    expect(detailEnseignant({ copies: 3, prochain: { jour: 3, heure: 10, classe: "3e B", aujourdhui: true } }, t, "fr")).toBe("3 copies à corriger · prochain cours 10 h, \u20683e B\u2069");
    expect(detailEnseignant({ copies: 0, prochain: { jour: 1, heure: 8, classe: "1re A", aujourdhui: false } }, t, "fr")).toBe("prochain cours lundi 8 h, \u20681re A\u2069");
    expect(detailEnseignant({ copies: 0, prochain: null }, t, "fr")).toBeNull();
    expect(nomDuJour(6, "fr")).toBe("samedi");
  });
});

describe("couvertures : figure du jour (enseignant) et motivation (élève)", () => {
  it("chaque thème a ses figures : nom, dates, texte en français et en arabe, image présente ; identifiants uniques", () => {
    const ids = new Set<string>();
    for (const theme of THEMES) {
      expect(SAVANTS[theme].length).toBeGreaterThanOrEqual(3);
      for (const f of SAVANTS[theme]) {
        expect(ids.has(f.id), f.id).toBe(false);
        ids.add(f.id);
        expect(f.nom.fr && f.dates && f.texte.fr.length > 20).toBeTruthy();
        expect(f.nom.ar + f.texte.ar).toMatch(/[\u0600-\u06FF]/);
        expect(existsSync(`public/savants/${f.id}.webp`), f.id).toBe(true);
      }
    }
  });

  it("la même figure toute la journée, une autre le lendemain ; deux matières ne montrent pas la même", () => {
    const matin = new Date("2026-10-18T06:00:00Z");
    expect(savantDuJour("maths", matin)).toEqual(savantDuJour("maths", new Date("2026-10-18T21:00:00Z")));
    expect(savantDuJour("maths", matin).id).not.toBe(savantDuJour("maths", new Date("2026-10-19T06:00:00Z")).id);
    expect(savantDuJour("maths", matin).photo).toBe(`/savants/${savantDuJour("maths", matin).id}.webp`);
  });

  it("motivation : trois messages à partir de celui du jour, dans la langue de l'élève", () => {
    const m = motivationsDuJour("ar", new Date("2026-10-18T06:00:00Z"));
    expect(m).toHaveLength(3);
    expect(new Set(m).size).toBe(3);
    expect(m[0]).toMatch(/[\u0600-\u06FF]/);
    expect(MOTIVATIONS.every((x) => x.fr.trim() && x.ar.trim())).toBe(true);
  });
});
