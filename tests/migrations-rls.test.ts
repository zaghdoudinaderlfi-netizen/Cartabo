import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Toute table créée par une migration doit avoir la sécurité ligne par ligne
// (RLS) activée : sinon l'API publique de Supabase la rend lisible et
// modifiable par quiconque connaît l'adresse du projet (alerte Supabase
// « rls_disabled_in_public », oubli du 20 octobre 2026).
describe("migrations : RLS sur chaque table", () => {
  it("chaque CREATE TABLE a son ENABLE ROW LEVEL SECURITY", () => {
    const dossier = "prisma/migrations";
    const sql = readdirSync(dossier, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => readFileSync(`${dossier}/${d.name}/migration.sql`, "utf8"))
      .join("\n");
    const creees = [...sql.matchAll(/CREATE TABLE "([A-Za-z_]+)"/g)].map((m) => m[1]);
    const protegees = new Set([...sql.matchAll(/ALTER TABLE "([A-Za-z_]+)" ENABLE ROW LEVEL SECURITY/g)].map((m) => m[1]));
    expect(creees.length).toBeGreaterThan(50);
    expect(creees.filter((t) => !protegees.has(t))).toEqual([]);
  });
});
