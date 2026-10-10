-- Pièces jointes des séances du cahier de textes, rangées dans le stockage privé.
-- CreateTable
CREATE TABLE "FichierSeance" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "seanceId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "chemin" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierSeance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FichierSeance_chemin_key" ON "FichierSeance"("chemin");

-- CreateIndex
CREATE INDEX "FichierSeance_etablissementId_idx" ON "FichierSeance"("etablissementId");

-- CreateIndex
CREATE INDEX "FichierSeance_seanceId_idx" ON "FichierSeance"("seanceId");

-- AddForeignKey
ALTER TABLE "FichierSeance" ADD CONSTRAINT "FichierSeance_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierSeance" ADD CONSTRAINT "FichierSeance_seanceId_fkey" FOREIGN KEY ("seanceId") REFERENCES "Seance"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "FichierSeance" ENABLE ROW LEVEL SECURITY;
