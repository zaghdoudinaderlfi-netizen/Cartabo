import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Les tests d'isolement écrivent dans la base de développement : un fichier à la fois.
    fileParallelism: false,
  },
  resolve: {
    alias: {
      // Même alias que tsconfig.json, pour tester lib/acces.ts (qui importe « @/auth »).
      "@": fileURLToPath(new URL("./", import.meta.url)).replace(/\/$/, ""),
      // « server-only » refuse de se charger hors de Next.js : neutralisé pour
      // tester les modules serveur (lib/structure.ts).
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
});
