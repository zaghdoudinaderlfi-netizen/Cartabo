import { describe, expect, it } from "vitest";
import { accesOuvert, etatAbonnement, expireBientot, joursRestants } from "../lib/abonnement-regles";

// 15 octobre 2026, midi à Tunis.
const maintenant = new Date("2026-10-15T11:00:00.000Z");
const jour = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("abonnement : état réel et accès", () => {
  it("essai et actif ouvrent l'accès ; suspendu et expiré le ferment", () => {
    expect(accesOuvert({ abonnementStatut: "ESSAI", abonnementFinLe: null }, maintenant)).toBe(true);
    expect(accesOuvert({ abonnementStatut: "ACTIF", abonnementFinLe: null }, maintenant)).toBe(true);
    expect(accesOuvert({ abonnementStatut: "SUSPENDU", abonnementFinLe: null }, maintenant)).toBe(false);
    expect(accesOuvert({ abonnementStatut: "EXPIRE", abonnementFinLe: null }, maintenant)).toBe(false);
  });

  it("le dernier jour d'accès est compris ; le lendemain, l'abonnement est expiré sans que personne n'y touche", () => {
    const dernierJour = { abonnementStatut: "ACTIF" as const, abonnementFinLe: jour("2026-10-15") };
    expect(joursRestants(dernierJour, maintenant)).toBe(0);
    expect(etatAbonnement(dernierJour, maintenant)).toBe("ACTIF");

    const hier = { abonnementStatut: "ACTIF" as const, abonnementFinLe: jour("2026-10-14") };
    expect(joursRestants(hier, maintenant)).toBe(-1);
    expect(etatAbonnement(hier, maintenant)).toBe("EXPIRE");
    expect(accesOuvert(hier, maintenant)).toBe(false);
    expect(etatAbonnement({ abonnementStatut: "ESSAI", abonnementFinLe: jour("2026-10-01") }, maintenant)).toBe("EXPIRE");
  });

  it("une suspension l'emporte sur une date de fin encore lointaine", () => {
    expect(etatAbonnement({ abonnementStatut: "SUSPENDU", abonnementFinLe: jour("2027-06-30") }, maintenant)).toBe("SUSPENDU");
  });

  it("le jour courant est celui de la Tunisie, pas celui du serveur", () => {
    // 23 h 30 UTC le 14 : il est déjà 0 h 30 le 15 à Tunis.
    const nuit = new Date("2026-10-14T23:30:00.000Z");
    expect(etatAbonnement({ abonnementStatut: "ACTIF", abonnementFinLe: jour("2026-10-14") }, nuit)).toBe("EXPIRE");
  });

  it("signale les abonnements ouverts qui expirent dans les 30 jours, eux seulement", () => {
    expect(expireBientot({ abonnementStatut: "ACTIF", abonnementFinLe: jour("2026-11-14") }, maintenant)).toBe(true);
    expect(expireBientot({ abonnementStatut: "ACTIF", abonnementFinLe: jour("2026-11-15") }, maintenant)).toBe(false);
    expect(expireBientot({ abonnementStatut: "ACTIF", abonnementFinLe: null }, maintenant)).toBe(false);
    expect(expireBientot({ abonnementStatut: "SUSPENDU", abonnementFinLe: jour("2026-10-20") }, maintenant)).toBe(false);
    expect(expireBientot({ abonnementStatut: "ACTIF", abonnementFinLe: jour("2026-10-10") }, maintenant)).toBe(false);
  });
});
