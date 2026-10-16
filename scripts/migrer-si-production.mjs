// Applique les migrations Prisma pendant le build, mais seulement en production.
// Sur Vercel, un déploiement de prévisualisation (Preview) ou de développement
// ne touche jamais à la base : il pourrait sinon appliquer à la production la
// migration d'une branche pas encore relue.
// Hors de Vercel (build lancé à la main), rien ne change : les migrations sont
// appliquées à la base de DIRECT_URL, comme avant.
import { execSync } from "node:child_process";

const surVercel = Boolean(process.env.VERCEL);
const environnement = process.env.VERCEL_ENV;

if (surVercel && environnement !== "production") {
  console.log(`[migrations] ignorées : déploiement Vercel « ${environnement ?? "inconnu"} », pas la production.`);
} else {
  execSync("prisma migrate deploy", { stdio: "inherit" });
}
