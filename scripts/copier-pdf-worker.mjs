// Copie dans public/vendor/ le « worker » de pdf.js (lecture des PDF dans le
// navigateur, pour les documents interactifs), à la version installée. Version
// « legacy » : elle embarque les polyfills des fonctions JavaScript récentes
// (Map.getOrInsertComputed…) absentes des navigateurs de quelques mois.
// Lancé avant `next dev` et `next build`.
import { copyFileSync, mkdirSync } from "node:fs";

const cible = new URL("../public/vendor/", import.meta.url);
mkdirSync(cible, { recursive: true });
copyFileSync(new URL("../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), new URL("pdf.worker.min.mjs", cible));
console.log("[pdf] worker copié dans public/vendor/");
