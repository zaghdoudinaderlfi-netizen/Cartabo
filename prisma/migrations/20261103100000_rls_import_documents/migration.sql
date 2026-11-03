-- Sécurité ligne par ligne (RLS) oubliée sur les tables de l'import de documents
-- (migration 20261020100000) : comme toutes les autres tables du schéma public,
-- elles ne doivent pas être lisibles par l'API publique de Supabase. Cartabo y
-- accède par Prisma (propriétaire des tables), que la RLS ne bloque pas.
ALTER TABLE "FichierSource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConversionIa" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConsommationIa" ENABLE ROW LEVEL SECURITY;
