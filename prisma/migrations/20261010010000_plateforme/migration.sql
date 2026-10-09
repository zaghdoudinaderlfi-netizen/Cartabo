-- CreateEnum
CREATE TYPE "StatutAbonnement" AS ENUM ('ESSAI', 'ACTIF', 'EXPIRE', 'SUSPENDU');

-- CreateEnum
CREATE TYPE "Formule" AS ENUM ('GESTION', 'GESTION_AVANCEE');

-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "abonnementFinLe" DATE,
ADD COLUMN     "abonnementStatut" "StatutAbonnement" NOT NULL DEFAULT 'ACTIF',
ADD COLUMN     "formule" "Formule" NOT NULL DEFAULT 'GESTION',
ADD COLUMN     "langueDefaut" "Langue" NOT NULL DEFAULT 'FR',
ADD COLUMN     "nbElevesPrevu" INTEGER;

-- CreateTable
CREATE TABLE "JournalPlateforme" (
    "id" TEXT NOT NULL,
    "acteurId" TEXT,
    "acteurNom" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "etablissementId" TEXT,
    "etablissementNom" TEXT,
    "cible" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalPlateforme_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JournalPlateforme_createdAt_idx" ON "JournalPlateforme"("createdAt");

-- CreateIndex
CREATE INDEX "JournalPlateforme_etablissementId_idx" ON "JournalPlateforme"("etablissementId");

-- AddForeignKey
ALTER TABLE "JournalPlateforme" ADD CONSTRAINT "JournalPlateforme_acteurId_fkey" FOREIGN KEY ("acteurId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalPlateforme" ADD CONSTRAINT "JournalPlateforme_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "JournalPlateforme" ENABLE ROW LEVEL SECURITY;
