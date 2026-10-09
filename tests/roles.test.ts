import { describe, expect, it } from "vitest";
import { ESPACE_DU_ROLE, ROLES, accueilDuRole, deciderAcces, estCheminProtege, roleDeLEspace } from "../lib/roles";

describe("espaces", () => {
  it("chaque rôle a son propre espace", () => {
    const espaces = ROLES.map(accueilDuRole);
    expect(new Set(espaces).size).toBe(ROLES.length);
  });

  it("reconnaît le rôle propriétaire d'un chemin, sans confondre les préfixes", () => {
    expect(roleDeLEspace("/eleve")).toBe("ELEVE");
    expect(roleDeLEspace("/eleve/notes")).toBe("ELEVE");
    expect(roleDeLEspace("/vie-scolaire/absences")).toBe("VIE_SCOLAIRE");
    expect(roleDeLEspace("/eleves")).toBeNull();
    expect(roleDeLEspace("/administration")).toBeNull();
    expect(roleDeLEspace("/plateforme/etablissements")).toBe("SUPER_ADMIN");
    expect(roleDeLEspace("/plateformes")).toBeNull();
    expect(roleDeLEspace("/")).toBeNull();
  });

  it("les pages publiques ne sont pas protégées", () => {
    for (const chemin of ["/", "/connexion", "/mentions-legales", "/mot-de-passe-oublie", "/acces-suspendu"]) {
      expect(estCheminProtege(chemin)).toBe(false);
      expect(deciderAcces(chemin, null)).toEqual({ type: "autoriser" });
    }
  });
});

describe("deciderAcces", () => {
  it("renvoie un visiteur non connecté vers la connexion pour tout chemin protégé", () => {
    for (const espace of [...Object.values(ESPACE_DU_ROLE), "/profil", "/notifications"]) {
      expect(deciderAcces(espace, null)).toEqual({ type: "connexion" });
      expect(deciderAcces(`${espace}/x`, undefined)).toEqual({ type: "connexion" });
    }
  });

  it("refuse un rôle inconnu ou absent du jeton", () => {
    expect(deciderAcces("/direction", { role: "PROF" })).toEqual({ type: "connexion" });
    expect(deciderAcces("/direction", { role: undefined })).toEqual({ type: "connexion" });
  });

  it("aucun rôle n'entre dans l'espace d'un autre : il est renvoyé vers le sien", () => {
    for (const role of ROLES) {
      for (const autre of ROLES) {
        const decision = deciderAcces(`${ESPACE_DU_ROLE[autre]}/page`, { role });
        if (role === autre) expect(decision).toEqual({ type: "autoriser" });
        else expect(decision).toEqual({ type: "rediriger", vers: ESPACE_DU_ROLE[role] });
      }
    }
  });

  it("le super-admin n'a pas de passe-droit sur les espaces d'établissement", () => {
    expect(deciderAcces("/direction", { role: "SUPER_ADMIN" })).toEqual({ type: "rediriger", vers: "/plateforme" });
    expect(deciderAcces("/eleve", { role: "SUPER_ADMIN" })).toEqual({ type: "rediriger", vers: "/plateforme" });
  });

  it("tout compte connecté accède à son profil et à ses notifications", () => {
    for (const role of ROLES) {
      expect(deciderAcces("/profil", { role })).toEqual({ type: "autoriser" });
      expect(deciderAcces("/notifications", { role })).toEqual({ type: "autoriser" });
    }
  });

  it("un mot de passe provisoire bloque tout sauf le profil", () => {
    for (const role of ROLES) {
      const u = { role, doitChangerMdp: true };
      expect(deciderAcces(ESPACE_DU_ROLE[role], u)).toEqual({ type: "rediriger", vers: "/profil" });
      expect(deciderAcces("/notifications", u)).toEqual({ type: "rediriger", vers: "/profil" });
      expect(deciderAcces("/profil", u)).toEqual({ type: "autoriser" });
    }
  });
});
