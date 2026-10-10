-- Fichiers joints aux leçons (PDF, Word, PowerPoint, images), rangés dans le
-- stockage privé.
-- CreateTable
CREATE TABLE "FichierLecon" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "leconId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "chemin" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierLecon_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FichierLecon_chemin_key" ON "FichierLecon"("chemin");

-- CreateIndex
CREATE INDEX "FichierLecon_etablissementId_idx" ON "FichierLecon"("etablissementId");

-- CreateIndex
CREATE INDEX "FichierLecon_leconId_idx" ON "FichierLecon"("leconId");

-- AddForeignKey
ALTER TABLE "FichierLecon" ADD CONSTRAINT "FichierLecon_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierLecon" ADD CONSTRAINT "FichierLecon_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "FichierLecon" ENABLE ROW LEVEL SECURITY;
