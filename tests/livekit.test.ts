import { afterEach, describe, expect, it, vi } from "vitest";
import { TokenVerifier } from "livekit-server-sdk";
import { adresseApi, droitsLiveKit, estProf, identiteLiveKit, lireReglagesSalle, reglageLiveKit, salleLiveKit, userIdDe } from "../lib/livekit-regles";
import { jetonLiveKit } from "../lib/livekit";

const ENV = { LIVEKIT_URL: "wss://essai.livekit.cloud", LIVEKIT_API_KEY: "cle-essai", LIVEKIT_API_SECRET: "secret-essai-assez-long-pour-hs256-0123456789" };

describe("classe virtuelle (LiveKit)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("n'est proposée que si les trois réglages sont posés, avec une adresse wss://", () => {
    expect(reglageLiveKit({})).toBeNull();
    expect(reglageLiveKit({ ...ENV, LIVEKIT_API_SECRET: " " })).toBeNull();
    expect(reglageLiveKit({ ...ENV, LIVEKIT_URL: "https://essai.livekit.cloud" })).toBeNull();
    expect(reglageLiveKit({ ...ENV, LIVEKIT_URL: " wss://essai.livekit.cloud/ " })).toEqual({ url: "wss://essai.livekit.cloud", cle: "cle-essai", secret: ENV.LIVEKIT_API_SECRET });
    expect(adresseApi("wss://essai.livekit.cloud")).toBe("https://essai.livekit.cloud");
  });

  it("identités : le rôle en tête, l'identifiant Cartabo retrouvé", () => {
    expect(salleLiveKit("c1")).toBe("cartabo-c1");
    expect(estProf(identiteLiveKit("prof", "u1"))).toBe(true);
    expect(estProf(identiteLiveKit("eleve", "prof-u1"))).toBe(false);
    expect(userIdDe(identiteLiveKit("eleve", "u9"))).toBe("u9");
  });

  it("l'élève ne publie que son micro, sa caméra et ses réponses, sans administrer la salle ; personne n'enregistre", () => {
    const eleve = droitsLiveKit("eleve", "cartabo-c1");
    expect(eleve).toMatchObject({ room: "cartabo-c1", roomAdmin: false, canPublishData: true, roomRecord: false, sources: ["microphone", "camera"] });
    const prof = droitsLiveKit("prof", "cartabo-c1");
    expect(prof).toMatchObject({ roomAdmin: true, roomRecord: false, sources: null });
  });

  it("en salle d'attente, l'élève ne voit, n'entend et n'envoie rien ; les réglages de la salle se lisent sans planter", () => {
    expect(droitsLiveKit("eleve", "cartabo-c1", true)).toMatchObject({ canSubscribe: false, canPublish: false, canPublishData: false, roomAdmin: false });
    expect(droitsLiveKit("prof", "cartabo-c1", true)).toMatchObject({ canSubscribe: true, roomAdmin: true });
    expect(lireReglagesSalle('{"attente":true}')).toEqual({ attente: true });
    expect(lireReglagesSalle("pas du json")).toEqual({ attente: false });
    expect(lireReglagesSalle(undefined)).toEqual({ attente: false });
  });

  it("le jeton signé ne vaut que pour la salle du cours, trois heures au plus", async () => {
    for (const [k, v] of Object.entries(ENV)) vi.stubEnv(k, v);
    const acces = await jetonLiveKit("c1", { role: "eleve", userId: "u1", nom: "Lina" });
    expect(acces).toMatchObject({ url: ENV.LIVEKIT_URL, identite: "eleve-u1" });
    const claims = await new TokenVerifier(ENV.LIVEKIT_API_KEY, ENV.LIVEKIT_API_SECRET).verify(acces!.jeton);
    expect(claims.sub).toBe("eleve-u1");
    expect(claims.name).toBe("Lina");
    expect(claims.video).toMatchObject({ room: "cartabo-c1", roomJoin: true, roomAdmin: false, canPublishData: true });
    expect(claims.video?.canPublishSources).toEqual(["microphone", "camera"]);
    expect((claims.exp as number) - (claims.nbf as number)).toBeLessThanOrEqual(3 * 3600);
    await expect(new TokenVerifier(ENV.LIVEKIT_API_KEY, "autre-secret-assez-long-0123456789abcdef").verify(acces!.jeton)).rejects.toThrow();
  });

  it("sans réglage, aucun jeton", async () => {
    vi.stubEnv("LIVEKIT_URL", "");
    expect(await jetonLiveKit("c1", { role: "prof", userId: "u1", nom: "M. Prof" })).toBeNull();
  });
});
