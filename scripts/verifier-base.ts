// Contrôle de sécurité de la base visée par DIRECT_URL :
//  - affiche le projet visé (pour ne pas se tromper de base) ;
//  - vérifie que toutes les tables du schéma public ont la sécurité au niveau
//    des lignes activée. Sans elle, Supabase expose la table à son API publique.
// Usage : npm run base:verifier
import "dotenv/config";
import { Client } from "pg";

async function main() {
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("DIRECT_URL n'est pas défini.");
  const { hostname, username } = new URL(url);
  console.log(`Base visée : ${username.split(".")[1] ?? username} (${hostname})`);

  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const { rows } = await client.query<{ tablename: string; rowsecurity: boolean }>(
    "select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename"
  );
  await client.end();

  const sansRls = rows.filter((r) => !r.rowsecurity).map((r) => r.tablename);
  if (sansRls.length > 0) {
    console.error(`Tables SANS sécurité au niveau des lignes : ${sansRls.join(", ")}`);
    console.error('Ajouter « ALTER TABLE "…" ENABLE ROW LEVEL SECURITY; » à la migration qui les crée.');
    process.exit(1);
  }
  console.log(`${rows.length} tables, toutes protégées.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
