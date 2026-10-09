// Captures « avant / après » du chantier d'identité visuelle (docs/design-cartabo.md) :
// accueil, connexion et un tableau de bord par rôle, toujours les mêmes écrans.
//
// Usage, site lancé et démonstration en place :
//   npm i --no-save playwright-core
//   node scripts/captures-design.mjs http://localhost:3000 docs/design/avant
// Le tableau de bord de la plateforme demande SEED_DEV_PASSWORD (compte admin@cartabo-dev.invalid).
import "dotenv/config";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";

const site = process.argv[2] ?? "http://localhost:3000";
const dossier = process.argv[3] ?? "docs/design/apres";
mkdirSync(dossier, { recursive: true });

const navigateur = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });

async function ouvrir(langue = "fr", viewport = { width: 1280, height: 900 }) {
  const contexte = await navigateur.newContext({ viewport });
  await contexte.addCookies([{ name: "cartabo-langue", value: langue, url: site }]);
  // Fenêtres d'installation et de notifications : déjà vues, elles ne s'ouvrent pas.
  await contexte.addInitScript(() => {
    try {
      sessionStorage.setItem("pwa-install-dismissed", "1");
      localStorage.setItem("lfi-install-prompt-ignore-le", String(Date.now()));
      localStorage.setItem("lfi-push-prompt-masque", "1");
    } catch {}
  });
  return contexte.newPage();
}

async function prendre(page, nom) {
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.waitForTimeout(700);
  await sharp(await page.screenshot()).webp({ quality: 80 }).toFile(`${dossier}/${nom}.webp`);
  console.log(nom);
}

async function demo(page, role) {
  await page.goto(`${site}/demo`);
  await page.click(`button[name="role"][value="${role}"]`);
  await page.waitForURL((url) => !url.pathname.startsWith("/demo"));
}

const TELEPHONE = { width: 390, height: 800 };

const visiteur = await ouvrir();
await visiteur.goto(`${site}/`);
await prendre(visiteur, "accueil");
await visiteur.goto(`${site}/connexion`);
await prendre(visiteur, "connexion");

const visiteurArabe = await ouvrir("ar", TELEPHONE);
await visiteurArabe.goto(`${site}/`);
await prendre(visiteurArabe, "accueil-ar-telephone");

for (const [role, nom] of [["DIRECTION", "direction"], ["VIE_SCOLAIRE", "vie-scolaire"], ["ENSEIGNANT", "enseignant"], ["ELEVE", "eleve"], ["PARENT", "parent"]]) {
  const page = await ouvrir();
  await demo(page, role);
  await prendre(page, `tableau-de-bord-${nom}`);
  await page.context().close();
}

const eleveArabe = await ouvrir("ar", TELEPHONE);
await demo(eleveArabe, "ELEVE");
await prendre(eleveArabe, "tableau-de-bord-eleve-ar-telephone");

if (process.env.SEED_DEV_PASSWORD) {
  const admin = await ouvrir();
  await admin.goto(`${site}/connexion?espace=direction`);
  await admin.fill('[name="email"]', "admin@cartabo-dev.invalid");
  await admin.fill('[name="password"]', process.env.SEED_DEV_PASSWORD);
  await admin.locator('input[name="appareil"]').first().check({ force: true });
  await admin.click('button[type="submit"]');
  await admin.waitForURL((url) => url.pathname.startsWith("/plateforme"));
  await prendre(admin, "tableau-de-bord-plateforme");
}

await navigateur.close();
