import { describe, expect, it } from "vitest";
import { TEXTES_FICHE, construireFiches, emailAcces } from "../lib/fiches-regles";

const liste = [
  { nomComplet: "Yassine Mansouri", connexion: "ymansouri", motDePasse: "4821-9035" },
  { nomComplet: "ليلى بن علي", connexion: "leila@exemple.tn", motDePasse: "abcd-efgh-jkmn" },
];
const options = {
  entete: { etablissement: "Collège Les Jasmins", etablissementAr: "إعدادية الياسمين", logoUrl: "https://exemple.tn/logo.png" },
  adresseConnexion: "https://cartabo.exemple/connexion",
  qrSvg: '<svg data-qr="1"></svg>',
};

describe("fiches d'identifiants à imprimer", () => {
  it("une fiche par personne, chacune sur sa page", () => {
    const html = construireFiches(liste, options);
    expect(html.match(/<section class="fiche">/g)).toHaveLength(2);
    expect(html).toContain("page-break-after: always");
    expect(html.startsWith("<!doctype html>")).toBe(true);
  });

  it("chaque fiche porte le nom, l'identifiant, le mot de passe provisoire, l'adresse du site, le code QR et les consignes", () => {
    const [, premiere, seconde] = construireFiches(liste, options).split('<section class="fiche">');
    for (const [fiche, acces] of [[premiere, liste[0]], [seconde, liste[1]]] as const) {
      expect(fiche).toContain(acces.nomComplet);
      expect(fiche).toContain(acces.connexion);
      expect(fiche).toContain(acces.motDePasse);
      expect(fiche).toContain("https://cartabo.exemple/connexion");
      expect(fiche).toContain('<svg data-qr="1"></svg>');
      expect(fiche).toContain("Collège Les Jasmins");
      expect(fiche).toContain("إعدادية الياسمين");
    }
    // La fiche de l'un ne contient rien de l'autre.
    expect(premiere).not.toContain(liste[1].motDePasse);
    expect(seconde).not.toContain(liste[0].motDePasse);
  });

  it("est en français ET en arabe, quelle que soit la langue de l'interface", () => {
    const html = construireFiches(liste.slice(0, 1), options);
    for (const langue of ["fr", "ar"] as const) {
      expect(html).toContain(TEXTES_FICHE[langue].titre);
      expect(html).toContain(TEXTES_FICHE[langue].identifiant);
      expect(html).toContain(TEXTES_FICHE[langue].motDePasse);
      for (const etape of TEXTES_FICHE[langue].etapes) expect(html).toContain(etape);
    }
    expect(html).toContain('lang="ar" dir="rtl"');
  });

  it("neutralise le HTML glissé dans un nom, un identifiant ou le nom de l'établissement", () => {
    const html = construireFiches([{ nomComplet: '<script>alert("x")</script>', connexion: "a&b<c>", motDePasse: "1234-5678" }], {
      ...options,
      entete: { etablissement: "<img src=x onerror=alert(1)>", etablissementAr: null, logoUrl: 'x" onerror="alert(1)' },
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain('onerror="alert(1)"');
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(html).toContain("a&amp;b&lt;c&gt;");
  });

  it("sans établissement (compte de direction créé par la plateforme), la fiche reste complète", () => {
    const html = construireFiches(liste.slice(0, 1), { ...options, entete: null });
    expect(html).toContain("ymansouri");
    expect(html).not.toContain("<img");
  });

  it("l'email d'envoi reprend les mêmes informations, dans les deux langues", () => {
    const { sujet, texte } = emailAcces(liste[0], "Collège Les Jasmins", options.adresseConnexion);
    expect(sujet).toBe("Vos identifiants Cartabo — Collège Les Jasmins");
    for (const attendu of ["Yassine Mansouri", "ymansouri", "4821-9035", options.adresseConnexion, TEXTES_FICHE.ar.titre, TEXTES_FICHE.ar.motDePasse]) expect(texte).toContain(attendu);
  });
});
