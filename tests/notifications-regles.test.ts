import { describe, expect, it } from "vitest";
import { estPrioritaire, jourDe, libelleCompteur, preferenceParDefaut, prioriteMax, titreAvecCompteur, typeDeLaPage } from "@/lib/notifications-regles";

describe("préférences par défaut", () => {
  it("affiche toujours dans l'application", () => {
    expect(preferenceParDefaut("NOTE", "NORMALE", "ELEVE").inApp).toBe(true);
  });
  it("envoie un push pour les messages, les absences et les annonces urgentes seulement", () => {
    expect(preferenceParDefaut("MESSAGE", "NORMALE", "ELEVE").push).toBe(true);
    // Cours en direct qui commence (urgent) : sur le téléphone ; une leçon publiée (normale) : non.
    expect(preferenceParDefaut("COURS", "URGENTE", "ELEVE").push).toBe(true);
    expect(preferenceParDefaut("COURS", "NORMALE", "ELEVE").push).toBe(false);
    expect(preferenceParDefaut("ABSENCE", "URGENTE", "PARENT").push).toBe(true);
    expect(preferenceParDefaut("ANNONCE", "URGENTE", "PARENT").push).toBe(true);
    expect(preferenceParDefaut("ANNONCE", "IMPORTANTE", "PARENT").push).toBe(false);
    expect(preferenceParDefaut("NOTE", "NORMALE", "ELEVE").push).toBe(false);
  });
  it("n'envoie un email que pour l'absence, au parent", () => {
    expect(preferenceParDefaut("ABSENCE", "URGENTE", "PARENT").email).toBe(true);
    expect(preferenceParDefaut("ABSENCE", "URGENTE", "ELEVE").email).toBe(false);
    expect(preferenceParDefaut("MESSAGE", "NORMALE", "PARENT").email).toBe(false);
  });
});

describe("affichage", () => {
  it("écrit « 9+ » au-delà de neuf", () => {
    expect(libelleCompteur(9)).toBe("9");
    expect(libelleCompteur(10)).toBe("9+");
  });
  it("met le compteur dans le titre de l'onglet, sans l'empiler", () => {
    expect(titreAvecCompteur("Cartabo", 3)).toBe("(3) Cartabo");
    expect(titreAvecCompteur("(3) Cartabo", 12)).toBe("(9+) Cartabo");
    expect(titreAvecCompteur("(9+) Cartabo", 0)).toBe("Cartabo");
  });
  it("range les dates par jour", () => {
    const maintenant = new Date(2026, 9, 11, 9, 0);
    expect(jourDe(new Date(2026, 9, 11, 0, 5), maintenant)).toBe("aujourdhui");
    expect(jourDe(new Date(2026, 9, 10, 23, 55), maintenant)).toBe("hier");
    expect(jourDe(new Date(2026, 9, 6, 12, 0), maintenant)).toBe("semaine");
    expect(jourDe(new Date(2026, 9, 1, 12, 0), maintenant)).toBe("avant");
  });
  it("garde en bandeau les urgentes et les annonces importantes", () => {
    expect(estPrioritaire("ABSENCE", "URGENTE")).toBe(true);
    expect(estPrioritaire("ANNONCE", "IMPORTANTE")).toBe(true);
    expect(estPrioritaire("BULLETIN", "IMPORTANTE")).toBe(false);
  });
  it("garde la plus forte priorité d'un regroupement", () => {
    expect(prioriteMax("NORMALE", "URGENTE")).toBe("URGENTE");
    expect(prioriteMax("IMPORTANTE", "NORMALE")).toBe("IMPORTANTE");
  });
  it("reconnaît la page d'un module", () => {
    expect(typeDeLaPage("/eleve/notes")).toBe("NOTE");
    expect(typeDeLaPage("/parent/cahier/123")).toBe("DEVOIR");
    expect(typeDeLaPage("/eleve")).toBeNull();
    expect(typeDeLaPage("/messages")).toBeNull();
  });
});
