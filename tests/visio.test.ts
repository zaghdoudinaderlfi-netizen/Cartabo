import { createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { contenuDuJeton, reglageVisio, salleDuCours } from "../lib/visio-regles";

vi.mock("server-only", () => ({}));

describe("visio intégrée (JaaS)", () => {
  it("n'est proposée que si les trois réglages sont posés ; la clé sur une ligne retrouve ses retours", () => {
    expect(reglageVisio({})).toBeNull();
    expect(reglageVisio({ JAAS_APP_ID: "app", JAAS_KEY_ID: "app/cle" })).toBeNull();
    expect(reglageVisio({ JAAS_APP_ID: " app ", JAAS_KEY_ID: "app/cle", JAAS_PRIVATE_KEY: "-----BEGIN-----\\nabc\\n-----END-----" })).toEqual({ appId: "app", cleId: "app/cle", clePrivee: "-----BEGIN-----\nabc\n-----END-----" });
  });

  it("le jeton ne vaut que pour la salle du cours, trois heures, et seul l'enseignant y est modérateur", () => {
    const maintenant = new Date("2026-10-10T10:00:00Z");
    const salle = salleDuCours("cours123");
    const eleve = contenuDuJeton("app", salle, { id: "u1", nom: "Yassine", moderateur: false }, maintenant);
    expect(eleve).toMatchObject({ aud: "jitsi", iss: "chat", sub: "app", room: "cartabo-cours123" });
    expect(eleve.room).not.toBe("*");
    expect(eleve.exp - eleve.iat).toBe(3 * 3600);
    expect(eleve.context.user).toMatchObject({ id: "u1", name: "Yassine", moderator: false });
    expect(contenuDuJeton("app", salle, { id: "p1", nom: "Prof", moderateur: true }, maintenant).context.user.moderator).toBe(true);
    // Ni enregistrement, ni diffusion, ni appel téléphonique.
    expect(Object.values(eleve.context.features).every((v) => v === false)).toBe(true);
  });

  it("le jeton est signé avec la clé privée de l'application, et vérifiable avec sa clé publique", async () => {
    const { signerJeton } = await import("../lib/visio");
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const jeton = signerJeton({ cleId: "app/cle", clePrivee: privateKey }, contenuDuJeton("app", "cartabo-x", { id: "u", nom: "N", moderateur: false }));
    const [entete, corps, signature] = jeton.split(".");
    expect(JSON.parse(Buffer.from(entete, "base64url").toString())).toEqual({ alg: "RS256", kid: "app/cle", typ: "JWT" });
    expect(JSON.parse(Buffer.from(corps, "base64url").toString()).room).toBe("cartabo-x");
    expect(createVerify("RSA-SHA256").update(`${entete}.${corps}`).verify(publicKey, Buffer.from(signature, "base64url"))).toBe(true);
    // Un jeton retouché ne passe plus.
    const faux = Buffer.from(JSON.stringify({ room: "*" })).toString("base64url");
    expect(createVerify("RSA-SHA256").update(`${entete}.${faux}`).verify(publicKey, Buffer.from(signature, "base64url"))).toBe(false);
  });
});
