-- La table de suivi des migrations de Prisma vit aussi dans le schéma public :
-- même protection que les autres contre l'API publique de Supabase.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
