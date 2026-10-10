// Dresse la liste des affiches de la page de connexion à partir du dossier
// public/connexion/affiches/ (voir son LISEZ-MOI.md) et l'écrit dans
// lib/affiches.generated.json. Lancé avant `next dev` et `next build`.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const dossier = new URL("../public/connexion/affiches/", import.meta.url);
const IMAGES = /\.(jpe?g|png|webp|gif|svg)$/i;
const VIDEOS = /\.(mp4|webm)$/i;
const COULEURS = ["vert", "bleu", "violet", "rose", "orange", "or", "turquoise", "rouge"];
const JOUR = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const fichiers = readdirSync(dossier).filter((f) => IMAGES.test(f) || VIDEOS.test(f)).sort((a, b) => a.localeCompare(b, "fr"));
const adresse = (fichier) => `/connexion/affiches/${encodeURIComponent(fichier)}`;
const texte = (bloc) => (bloc && typeof bloc.titre === "string" && bloc.titre.trim() ? { surtitre: String(bloc.surtitre ?? "").trim(), titre: bloc.titre.trim(), texte: String(bloc.texte ?? "").trim() } : null);

let decrites = [];
try {
  decrites = JSON.parse(readFileSync(new URL("affiches.json", dossier), "utf8"));
  if (!Array.isArray(decrites)) throw new Error("affiches.json doit contenir une liste");
} catch (e) {
  if (e.code !== "ENOENT") {
    console.error(`[affiches] affiches.json illisible : ${e.message}`);
    process.exit(1);
  }
}

const utilises = new Set();
const affiches = [];
for (const [rang, a] of decrites.entries()) {
  const fr = texte(a.fr);
  if (!fr) {
    console.error(`[affiches] affiche n° ${rang + 1} : il manque « fr.titre ».`);
    process.exit(1);
  }
  let image = null;
  if (a.image) {
    if (!fichiers.includes(a.image) || !IMAGES.test(a.image)) {
      console.error(`[affiches] affiche n° ${rang + 1} : l'image « ${a.image} » n'est pas dans le dossier.`);
      process.exit(1);
    }
    utilises.add(a.image);
    image = adresse(a.image);
  }
  affiches.push({
    id: `texte-${rang + 1}`,
    type: "texte",
    couleur: COULEURS.includes(a.couleur) ? a.couleur : "vert",
    icone: typeof a.icone === "string" ? a.icone : "etoile",
    fr,
    ar: texte(a.ar),
    media: image,
    credit: image && typeof a.credit === "string" && a.credit.trim() ? a.credit.trim() : null,
    du: JOUR.test(a.du ?? "") ? a.du : null,
    au: JOUR.test(a.au ?? "") ? a.au : null,
  });
}
for (const f of fichiers) {
  if (utilises.has(f)) continue;
  affiches.push({ id: `fichier-${f}`, type: VIDEOS.test(f) ? "video" : "image", couleur: "vert", icone: "etoile", fr: null, ar: null, media: adresse(f), credit: null, du: null, au: null });
}

writeFileSync(new URL("../lib/affiches.generated.json", import.meta.url), JSON.stringify(affiches, null, 2) + "\n");
console.log(`[affiches] ${affiches.length} affiches (${affiches.filter((a) => a.type !== "texte").length} fichiers déposés).`);
