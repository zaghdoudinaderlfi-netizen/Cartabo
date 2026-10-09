-- CreateEnum
CREATE TYPE "StatutDemande" AS ENUM ('NOUVELLE', 'CONTACTEE', 'DEMO_FAITE', 'SIGNEE', 'REFUSEE');

-- CreateTable
CREATE TABLE "Demande" (
    "id" TEXT NOT NULL,
    "nomEtablissement" TEXT NOT NULL,
    "type" "TypeEtablissement" NOT NULL,
    "ville" TEXT NOT NULL,
    "nbEleves" INTEGER,
    "contactNom" TEXT NOT NULL,
    "contactFonction" TEXT,
    "telephone" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "message" TEXT,
    "langue" "Langue" NOT NULL DEFAULT 'FR',
    "statut" "StatutDemande" NOT NULL DEFAULT 'NOUVELLE',
    "notes" TEXT,
    "emailEnvoye" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Demande_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Demande_statut_createdAt_idx" ON "Demande"("statut", "createdAt");


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Demande" ENABLE ROW LEVEL SECURITY;
