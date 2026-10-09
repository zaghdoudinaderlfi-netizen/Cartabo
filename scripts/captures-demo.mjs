// Refait les captures d'écran de la page d'accueil (public/captures/) à partir
// de la démonstration publique, en français et en arabe.
//
// Usage, site lancé (npm run dev) et démonstration en place (npm run seed:demo) :
//   npm i --no-save playwright-core && node scripts/captures-demo.mjs http://localhost:3000
// Chromium : celui de Playwright (npx playwright install chromium), ou CHROMIUM=/chemin/vers/chrome.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";

const site = process.argv[2] ?? "http://localhost:3000";
const dossier = new URL("../public/captures/", import.meta.url).pathname;
mkdirSync(dossier, { recursive: true });

// Un écran par capture : rôle de démonstration, page, et lien à suivre s'il y en a un.
const ECRANS = [
  { nom: "appel", role: "ENSEIGNANT", page: "/enseignant/appel", lien: 'a[href^="/enseignant/appel/"]' },
  { nom: "cahier", role: "ELEVE", page: "/eleve/cahier" },
  { nom: "notes", role: "PARENT", page: "/parent/notes" },
  { nom: "bulletin", role: "ELEVE", page: "/eleve/bulletins" },
];

const navigateur = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
for (const langue of ["fr", "ar"]) {
  for (const ecran of ECRANS) {
    const contexte = await navigateur.newContext({ viewport: { width: 1280, height: 800 }, locale: langue });
    await contexte.addCookies([{ name: "cartabo-langue", value: langue, url: site }]);
    // Fenêtres d'installation et de notifications : déjà vues, elles ne s'ouvrent pas.
    await contexte.addInitScript(() => {
      try {
        sessionStorage.setItem("pwa-install-dismissed", "1");
        localStorage.setItem("lfi-install-prompt-ignore-le", String(Date.now()));
        localStorage.setItem("lfi-push-prompt-masque", "1");
      } catch {}
    });
    const page = await contexte.newPage();
    await page.goto(`${site}/demo`);
    await page.click(`button[name="role"][value="${ecran.role}"]`);
    await page.waitForURL((url) => !url.pathname.startsWith("/demo"));
    await page.goto(site + ecran.page);
    if (ecran.lien) {
      await page.click(ecran.lien);
      await page.waitForURL((url) => url.pathname !== ecran.page);
    }
    await page.waitForLoadState("networkidle");
    // En développement, Next.js affiche sa pastille : elle n'a pas sa place sur une capture.
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    await page.waitForTimeout(800);
    const image = await page.screenshot({ type: "png" });
    await sharp(image).webp({ quality: 82 }).toFile(`${dossier}${ecran.nom}-${langue}.webp`);
    console.log(`${ecran.nom}-${langue}.webp`);
    await contexte.close();
  }
}
await navigateur.close();
