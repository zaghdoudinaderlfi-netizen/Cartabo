// Fiches d'identifiants à imprimer : une page par personne, en français et en
// arabe sur la même fiche (la personne lit la langue qu'elle préfère).
// Module pur : il construit un document HTML autonome, que le navigateur
// imprime ou enregistre en PDF. Testé dans tests/fiches-regles.test.ts.

export type AccesFiche = { nomComplet: string; connexion: string; motDePasse: string };
export type EnteteFiche = { etablissement: string; etablissementAr: string | null; logoUrl: string | null };

export function echapper(valeur: string): string {
  return valeur.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// Les deux langues figurent sur chaque fiche, quelle que soit la langue de l'interface.
export const TEXTES_FICHE = {
  fr: {
    titre: "Vos identifiants Cartabo",
    identifiant: "Identifiant",
    motDePasse: "Mot de passe provisoire",
    site: "Adresse du site",
    etapes: [
      "Ouvrez l'adresse du site, ou scannez le code avec votre téléphone.",
      "Saisissez votre identifiant et votre mot de passe provisoire.",
      "Choisissez tout de suite votre propre mot de passe : il vous sera demandé à la première connexion.",
    ],
    garde: "Cette fiche est personnelle : ne la prêtez pas. En cas de perte, demandez un nouveau mot de passe à votre établissement.",
  },
  ar: {
    titre: "معرّفاتكم في كرتابو",
    identifiant: "معرّف الدخول",
    motDePasse: "كلمة السر الوقتية",
    site: "عنوان الموقع",
    etapes: [
      "افتحوا عنوان الموقع، أو امسحوا الرمز بهاتفكم.",
      "أدخلوا معرّف الدخول وكلمة السر الوقتية.",
      "اختاروا فورًا كلمة سركم الخاصة: ستُطلب منكم عند أول دخول.",
    ],
    garde: "هذه البطاقة شخصية: لا تُعيروها. عند ضياعها، اطلبوا كلمة سر جديدة من مؤسستكم.",
  },
} as const;

const STYLES = `
@page { size: A4; margin: 16mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Segoe UI", Tahoma, "Noto Sans", "Noto Sans Arabic", "Noto Kufi Arabic", Arial, sans-serif; color: #16201b; font-size: 12pt; line-height: 1.45; }
.fiche { page-break-after: always; break-after: page; padding: 4mm 0; }
.fiche:last-child { page-break-after: auto; break-after: auto; }
.entete { display: flex; align-items: center; gap: 4mm; border-bottom: 1.5pt solid #16201b; padding-bottom: 4mm; margin-bottom: 6mm; }
.entete img { height: 16mm; width: 16mm; object-fit: contain; }
.entete .noms { flex: 1; }
.entete .nom { font-size: 14pt; font-weight: 700; }
.entete .marque { font-size: 10pt; color: #4e5a54; }
.personne { font-size: 20pt; font-weight: 700; margin: 0 0 6mm; }
.acces { display: flex; gap: 6mm; align-items: stretch; margin-bottom: 8mm; }
.cases { flex: 1; display: flex; flex-direction: column; gap: 3mm; }
.case { border: 1pt solid #9aa39e; border-radius: 2mm; padding: 3mm 4mm; }
.libelle { display: flex; justify-content: space-between; gap: 4mm; font-size: 9pt; color: #4e5a54; }
.valeur { font-family: "Consolas", "DejaVu Sans Mono", "Courier New", monospace; font-size: 17pt; font-weight: 700; direction: ltr; text-align: left; letter-spacing: 0.04em; word-break: break-all; }
.valeur.site { font-size: 12pt; letter-spacing: 0; }
.qr { width: 46mm; display: flex; align-items: center; justify-content: center; border: 1pt solid #9aa39e; border-radius: 2mm; padding: 2mm; }
.qr svg { width: 100%; height: auto; display: block; }
.langues { display: flex; gap: 8mm; }
.langue { flex: 1; }
.langue h2 { font-size: 12pt; margin: 0 0 2mm; }
.langue ol { margin: 0; padding-inline-start: 5mm; }
.langue li { margin-bottom: 1.5mm; }
.garde { margin-top: 3mm; font-size: 10pt; color: #4e5a54; }
[dir="rtl"] { text-align: right; }
`;

function ficheHtml(acces: AccesFiche, entete: EnteteFiche | null, adresseConnexion: string, qrSvg: string): string {
  const { fr, ar } = TEXTES_FICHE;
  const ligne = (libelleFr: string, libelleAr: string, valeur: string, classe = "") => `
      <div class="case">
        <div class="libelle"><span>${libelleFr}</span><span dir="rtl" lang="ar">${libelleAr}</span></div>
        <div class="valeur ${classe}">${echapper(valeur)}</div>
      </div>`;
  const consignes = (langue: "fr" | "ar") => {
    const t = TEXTES_FICHE[langue];
    return `
      <div class="langue" lang="${langue}" dir="${langue === "ar" ? "rtl" : "ltr"}">
        <h2>${t.titre}</h2>
        <ol>${t.etapes.map((e) => `<li>${e}</li>`).join("")}</ol>
        <p class="garde">${t.garde}</p>
      </div>`;
  };

  return `
  <section class="fiche">
    <div class="entete">
      ${entete?.logoUrl ? `<img src="${echapper(entete.logoUrl)}" alt="">` : ""}
      <div class="noms">
        ${entete ? `<div class="nom" dir="auto">${echapper(entete.etablissement)}</div>` : ""}
        ${entete?.etablissementAr ? `<div class="nom" dir="rtl" lang="ar">${echapper(entete.etablissementAr)}</div>` : ""}
        <div class="marque">Cartabo</div>
      </div>
    </div>
    <p class="personne" dir="auto">${echapper(acces.nomComplet)}</p>
    <div class="acces">
      <div class="cases">
        ${ligne(fr.identifiant, ar.identifiant, acces.connexion)}
        ${ligne(fr.motDePasse, ar.motDePasse, acces.motDePasse)}
        ${ligne(fr.site, ar.site, adresseConnexion, "site")}
      </div>
      <div class="qr">${qrSvg}</div>
    </div>
    <div class="langues">${consignes("fr")}${consignes("ar")}</div>
  </section>`;
}

/**
 * Document HTML complet, une fiche par page A4. `qrSvg` est le code QR de
 * l'adresse de connexion (le même sur toutes les fiches : il ne contient ni
 * identifiant ni mot de passe).
 */
export function construireFiches(liste: AccesFiche[], options: { entete: EnteteFiche | null; adresseConnexion: string; qrSvg: string }): string {
  const fiches = liste.map((acces) => ficheHtml(acces, options.entete, options.adresseConnexion, options.qrSvg)).join("\n");
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Cartabo — ${TEXTES_FICHE.fr.titre}</title>
<style>${STYLES}</style>
</head>
<body>
${fiches}
</body>
</html>`;
}

// ─── Email d'envoi des identifiants ───

/** Texte bilingue de l'email qui remet ses identifiants à une personne. */
export function emailAcces(acces: AccesFiche, etablissement: string | null, adresseConnexion: string): { sujet: string; texte: string } {
  const { fr, ar } = TEXTES_FICHE;
  const bloc = (t: (typeof TEXTES_FICHE)["fr" | "ar"]) =>
    [
      t.titre,
      "",
      `${t.site} : ${adresseConnexion}`,
      `${t.identifiant} : ${acces.connexion}`,
      `${t.motDePasse} : ${acces.motDePasse}`,
      "",
      ...t.etapes.map((e, i) => `${i + 1}. ${e}`),
    ].join("\n");
  return {
    sujet: `${fr.titre}${etablissement ? ` — ${etablissement}` : ""}`,
    texte: [acces.nomComplet, etablissement ?? "", "", bloc(fr), "", "—", "", bloc(ar)].filter((l, i) => i !== 1 || l).join("\n"),
  };
}
