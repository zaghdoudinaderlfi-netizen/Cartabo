-- Feuille d'appel complète : minutes de retard, punition, exclusion, dispense,
-- observation, encouragement, et délégué de classe.
-- Migration additive.
-- CreateEnum
CREATE TYPE "TypeRemarque" AS ENUM ('PUNITION', 'EXCLUSION', 'DISPENSE', 'OBSERVATION', 'ENCOURAGEMENT');

-- AlterTable
ALTER TABLE "Absence" ADD COLUMN "minutes" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "delegue" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "RemarqueAppel" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "appelId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "type" "TypeRemarque" NOT NULL,
    "texte" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RemarqueAppel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RemarqueAppel_appelId_eleveId_type_key" ON "RemarqueAppel"("appelId", "eleveId", "type");

-- CreateIndex
CREATE INDEX "RemarqueAppel_eleveId_idx" ON "RemarqueAppel"("eleveId");

-- CreateIndex
CREATE INDEX "RemarqueAppel_etablissementId_idx" ON "RemarqueAppel"("etablissementId");

-- AddForeignKey
ALTER TABLE "RemarqueAppel" ADD CONSTRAINT "RemarqueAppel_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemarqueAppel" ADD CONSTRAINT "RemarqueAppel_appelId_fkey" FOREIGN KEY ("appelId") REFERENCES "Appel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemarqueAppel" ADD CONSTRAINT "RemarqueAppel_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "RemarqueAppel" ENABLE ROW LEVEL SECURITY;
