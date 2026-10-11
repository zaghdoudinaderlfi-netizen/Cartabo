// Refait les fichiers du logo (public/brand/, icônes de l'application, favicon)
// à partir du dessin du symbole. Le même dessin est dans components/ui/logo.tsx :
// si l'un change, changer l'autre, puis lancer `node scripts/generer-marque.mjs`.
import { copyFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const VERT = "#1F4D3A";
const CRAIE = "#F6F1E7";
const CUIR = "#E3793B";

// Le cartable, sur une grille de 96 : poignée, rabat, corps, fermoir.
const symbole = (couleur, fermoir = CUIR) =>
  `<path d="M37 24 V20 a8 8 0 0 1 8 -8 h6 a8 8 0 0 1 8 8 V24" fill="none" stroke="${couleur}" stroke-width="7" stroke-linecap="round"/>` +
  `<path d="M28 22 H68 a14 14 0 0 1 14 14 V45 a12 12 0 0 1 -12 12 H26 a12 12 0 0 1 -12 -12 V36 a14 14 0 0 1 14 -14 z" fill="${couleur}"/>` +
  `<path d="M14 57.04 A17 17 0 0 0 26 62 H70 A17 17 0 0 0 82 57.04 V76 a14 14 0 0 1 -14 14 H28 a14 14 0 0 1 -14 -14 z" fill="${couleur}"/>` +
  `<rect x="41" y="49" width="14" height="22" rx="7" fill="${fermoir}"/>`;

const svg = (contenu, viewBox = "0 0 96 96") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${contenu}</svg>\n`;

// Icône de l'application : le symbole craie sur un carré vert tableau.
// `echelle` : part du carré occupée par la grille du symbole (plus petite pour l'icône « maskable », rognée par Android).
function icone({ rayon, echelle }) {
  const cote = 512 * echelle;
  const marge = (512 - cote) / 2;
  return svg(`<rect width="512" height="512" rx="${rayon}" fill="${VERT}"/><g transform="translate(${marge} ${marge - 4}) scale(${cote / 96})">${symbole(CRAIE)}</g>`, "0 0 512 512");
}

// Favicon : le symbole seul, cadré au plus près pour rester lisible à 16 px.
const favicon = svg(symbole(VERT), "7 6 82 88");

const png = (source, taille, fichier) => sharp(Buffer.from(source), { density: 600 }).resize(taille, taille).png().toFile(fichier);

writeFileSync("public/brand/cartabo-symbole.svg", svg(symbole(VERT)));
writeFileSync("public/brand/cartabo-symbole-blanc.svg", svg(symbole("#FFFFFF", VERT)));
writeFileSync("public/brand/cartabo-symbole-noir.svg", svg(symbole("#16201B", "#FFFFFF")));
writeFileSync("public/brand/cartabo-icone-app.svg", icone({ rayon: 112, echelle: 0.62 }));
writeFileSync("public/cartabo-icon.svg", icone({ rayon: 112, echelle: 0.62 }));
writeFileSync("public/brand/favicon.svg", favicon);
writeFileSync("app/icon.svg", favicon);

await png(svg(symbole(VERT)), 512, "public/brand/cartabo-symbole-512.png");
await png(favicon, 32, "public/brand/favicon-32.png");
await png(icone({ rayon: 112, echelle: 0.62 }), 192, "public/brand/icon-192.png");
await png(icone({ rayon: 112, echelle: 0.62 }), 512, "public/brand/icon-512.png");
await png(icone({ rayon: 0, echelle: 0.6 }), 180, "public/brand/apple-touch-icon.png");
await png(icone({ rayon: 0, echelle: 0.5 }), 512, "public/icon-512-maskable.png");
// Notifications push : l'icône de l'application, et le badge Android (symbole blanc
// sur fond transparent ; Android n'en garde que la silhouette, le fermoir est donc évidé).
await png(icone({ rayon: 112, echelle: 0.62 }), 192, "public/icons/notifications/notification-icon-192.png");
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="7 6 82 88"><mask id="m"><rect x="0" y="0" width="96" height="96" fill="#fff"/><rect x="39" y="47" width="18" height="26" rx="9" fill="#000"/></mask><g mask="url(#m)">${symbole("#FFFFFF", "#FFFFFF")}</g></svg>`;
await png(badge, 96, "public/icons/notifications/badge-96.png");
for (const fichier of ["icon-192.png", "icon-512.png", "apple-touch-icon.png"]) copyFileSync(`public/brand/${fichier}`, `public/${fichier}`);

// favicon.ico : deux images PNG (16 et 32 px) dans un conteneur ICO.
const images = await Promise.all([16, 32].map(async (taille) => ({ taille, donnees: await sharp(Buffer.from(favicon), { density: 600 }).resize(taille, taille).png().toBuffer() })));
const entete = Buffer.alloc(6 + 16 * images.length);
entete.writeUInt16LE(1, 2);
entete.writeUInt16LE(images.length, 4);
let position = entete.length;
images.forEach(({ taille, donnees }, i) => {
  const debut = 6 + 16 * i;
  entete.writeUInt8(taille, debut);
  entete.writeUInt8(taille, debut + 1);
  entete.writeUInt16LE(1, debut + 4);
  entete.writeUInt16LE(32, debut + 6);
  entete.writeUInt32LE(donnees.length, debut + 8);
  entete.writeUInt32LE(position, debut + 12);
  position += donnees.length;
});
const ico = Buffer.concat([entete, ...images.map((i) => i.donnees)]);
writeFileSync("public/brand/favicon.ico", ico);
writeFileSync("app/favicon.ico", ico);
console.log("Logo : fichiers refaits.");
