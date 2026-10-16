// Garde-fou statique : toute page d'un espace, toute Server Action et toute
// route API passe par le contrôle d'accès du serveur (lib/acces.ts). Un
// fichier ajouté sans garde fait échouer ce test, avant d'atteindre un navigateur.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const racine = new URL("../", import.meta.url).pathname;

function fichiers(dossier: string, garder: (chemin: string) => boolean): string[] {
  return readdirSync(join(racine, dossier)).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(join(racine, chemin)).isDirectory()) return fichiers(chemin, garder);
    return garder(chemin) ? [chemin] : [];
  });
}
const lire = (chemin: string) => readFileSync(join(racine, chemin), "utf8");

/** Corps de chaque fonction exportée d'un fichier (du mot « export » au suivant). */
function fonctionsExportees(source: string): { nom: string; corps: string }[] {
  const morceaux = source.split(/^export (?:default )?async function /m).slice(1);
  return morceaux.map((m) => ({ nom: m.slice(0, m.indexOf("(")), corps: m }));
}

// Ouverts à un visiteur par nature : ils ne lisent aucune donnée d'établissement.
const ACTIONS_PUBLIQUES = new Set([
  "app/actions.ts", // déconnexion
  "app/support-visiteur-actions.ts", // message d'un visiteur au support : champ piège et limite par adresse IP
  "app/connexion/actions.ts",
  "app/demo/actions.ts",
  "app/demande-actions.ts", // formulaire de la page d'accueil
  "app/mot-de-passe-oublie/actions.ts", // vérifie le compte dans lib/reinitialisation-mdp.ts
]);
// La tâche planifiée n'a pas de compte : elle présente le secret CRON_SECRET (vérifié plus bas).
// Le visiteur de l'accueil n'a pas de compte non plus : il présente le jeton de son fil de support (cookie), et ne lit que ce fil.
const ROUTES_PUBLIQUES = new Set(["app/api/auth/[...nextauth]/route.ts", "app/api/demo/quitter/route.ts", "app/api/cron/rappels-devoirs/route.ts", "app/api/support/visiteur/route.ts"]);

describe("contrôle d'accès côté serveur, partout", () => {
  it("chaque page d'un espace appelle elle-même une garde de rôle ou de connexion", () => {
    const pages = fichiers("app/(espace)", (c) => c.endsWith("page.tsx"));
    expect(pages.length).toBeGreaterThan(30);
    const sansGarde = pages.filter((p) => !/await exiger(Role|Connexion)\(/.test(lire(p)));
    expect(sansGarde).toEqual([]);
  });

  it("chaque page de la console exige le rôle d'administrateur de la plateforme, et son layout aussi", () => {
    const pages = fichiers("app/(espace)/plateforme", (c) => c.endsWith("page.tsx") || c.endsWith("layout.tsx"));
    expect(pages.length).toBeGreaterThanOrEqual(7);
    expect(pages.filter((p) => !lire(p).includes('exigerRole("SUPER_ADMIN")'))).toEqual([]);
  });

  it("chaque Server Action passe par une garde", () => {
    const actions = fichiers("app", (c) => /\.tsx?$/.test(c)).filter((c) => /^"use server"/.test(lire(c)) && !ACTIONS_PUBLIQUES.has(c));
    expect(actions.length).toBeGreaterThan(8);
    const sansGarde: string[] = [];
    for (const fichier of actions) {
      const source = lire(fichier);
      // Fonctions du fichier qui appellent la garde : les actions passent par elles ou l'appellent directement.
      const relais = [...source.matchAll(/^async function (\w+)[\s\S]*?(?=^(?:export )?(?:async )?function |\Z)/gm)]
        .filter((m) => m[0].includes("autoriserEcriture("))
        .map((m) => m[1]);
      for (const { nom, corps } of fonctionsExportees(source)) {
        // exigerConnexion / exigerRole : gardes de page, valables aussi pour une action qui redirige.
        const garde = /autoriserEcriture\(|await exiger(Role|Connexion)\(/.test(corps) || relais.some((r) => new RegExp(`\\b${r}\\s*(<[^>]*>)?\\(`).test(corps));
        if (!garde) sansGarde.push(`${fichier} : ${nom}`);
      }
    }
    expect(sansGarde).toEqual([]);
  });

  it("les actions de la console n'acceptent que l'administrateur de la plateforme", () => {
    const source = lire("app/(espace)/plateforme/actions.ts");
    const gardes = source.match(/autoriserEcriture\([^)]*\)/g) ?? [];
    expect(gardes.length).toBeGreaterThan(0);
    expect(gardes.every((g) => g === 'autoriserEcriture("SUPER_ADMIN")')).toBe(true);
  });

  it("chaque fonction de lib/plateforme.ts revérifie l'appelant en base", () => {
    const fonctions = fonctionsExportees(lire("lib/plateforme.ts"));
    expect(fonctions.length).toBeGreaterThanOrEqual(15);
    expect(fonctions.filter((f) => !f.corps.includes("exigerAdminPlateforme(acteurId)")).map((f) => f.nom)).toEqual([]);
  });

  it("chaque route API relit le compte en base", () => {
    const routes = fichiers("app/api", (c) => c.endsWith("route.ts")).filter((c) => !ROUTES_PUBLIQUES.has(c));
    expect(routes.length).toBeGreaterThanOrEqual(3);
    expect(routes.filter((r) => !lire(r).includes("await utilisateurCourant()"))).toEqual([]);
  });

  it("la tâche planifiée refuse tout appel sans son secret", () => {
    const route = lire("app/api/cron/rappels-devoirs/route.ts");
    expect(route).toContain("process.env.CRON_SECRET");
    expect(route).toMatch(/if \(!secret \|\| request\.headers\.get\("authorization"\) !== `Bearer \$\{secret\}`\)/);
  });

  it("personne ne lit la session en court-circuitant lib/acces.ts", () => {
    // auth() ne dit rien du statut du compte ni de l'abonnement de son établissement.
    const autorises = new Set(["app/page.tsx", "app/connexion/page.tsx", "app/ecole/[adresse]/page.tsx", "app/api/demo/quitter/route.ts"]);
    const directs = [...fichiers("app", (c) => /\.tsx?$/.test(c)), ...fichiers("components", (c) => /\.tsx?$/.test(c))].filter(
      (c) => /\bawait auth\(\)/.test(lire(c)) && !autorises.has(c)
    );
    expect(directs).toEqual([]);
  });
});
