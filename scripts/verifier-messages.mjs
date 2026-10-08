// Vérifie que toutes les langues ont exactement les mêmes clés de traduction.
// Usage : npm run i18n:verifier
import { readFileSync, readdirSync } from "node:fs";

const dossier = new URL("../messages/", import.meta.url);
const cles = (objet, prefixe = "") =>
  Object.entries(objet).flatMap(([cle, valeur]) =>
    valeur && typeof valeur === "object" ? cles(valeur, `${prefixe}${cle}.`) : [`${prefixe}${cle}`]
  );

const langues = Object.fromEntries(
  readdirSync(dossier)
    .filter((f) => f.endsWith(".json"))
    .map((f) => [f.replace(".json", ""), new Set(cles(JSON.parse(readFileSync(new URL(f, dossier), "utf8"))))])
);

const toutes = new Set(Object.values(langues).flatMap((s) => [...s]));
let manquantes = 0;
for (const [langue, presentes] of Object.entries(langues)) {
  for (const cle of toutes) {
    if (!presentes.has(cle)) {
      console.error(`${langue} : clé manquante « ${cle} »`);
      manquantes++;
    }
  }
}

if (manquantes > 0) process.exit(1);
console.log(`${toutes.size} clés, ${Object.keys(langues).join(" et ")} : complet.`);
