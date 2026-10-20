-- CreateEnum
CREATE TYPE "TypeFichierSource" AS ENUM ('PDF', 'DOCX', 'IMAGE', 'VIDEO', 'LIEN');

-- CreateEnum
CREATE TYPE "StatutConversion" AS ENUM ('EN_ATTENTE', 'EN_COURS', 'TERMINEE', 'ERREUR');

-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "conversionIa" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "quotaConversionsMois" INTEGER NOT NULL DEFAULT 100;

-- CreateTable
CREATE TABLE "FichierSource" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "coursId" TEXT,
    "conversionId" TEXT,
    "envoyeParId" TEXT NOT NULL,
    "type" "TypeFichierSource" NOT NULL,
    "nom" TEXT NOT NULL,
    "chemin" TEXT,
    "url" TEXT,
    "taille" INTEGER,
    "nbPages" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversionIa" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "coursId" TEXT,
    "demandeParId" TEXT NOT NULL,
    "statut" "StatutConversion" NOT NULL DEFAULT 'EN_ATTENTE',
    "erreur" TEXT,
    "tokensLus" INTEGER NOT NULL DEFAULT 0,
    "tokensEcrits" INTEGER NOT NULL DEFAULT 0,
    "coutUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "modele" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "commenceLe" TIMESTAMP(3),
    "termineLe" TIMESTAMP(3),

    CONSTRAINT "ConversionIa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsommationIa" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "mois" TEXT NOT NULL,
    "nbConversions" INTEGER NOT NULL DEFAULT 0,
    "coutUsd" DECIMAL(10,4) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsommationIa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FichierSource_etablissementId_idx" ON "FichierSource"("etablissementId");

-- CreateIndex
CREATE INDEX "FichierSource_coursId_idx" ON "FichierSource"("coursId");

-- CreateIndex
CREATE INDEX "FichierSource_conversionId_idx" ON "FichierSource"("conversionId");

-- CreateIndex
CREATE INDEX "ConversionIa_etablissementId_createdAt_idx" ON "ConversionIa"("etablissementId", "createdAt");

-- CreateIndex
CREATE INDEX "ConversionIa_statut_idx" ON "ConversionIa"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "ConsommationIa_etablissementId_mois_key" ON "ConsommationIa"("etablissementId", "mois");

-- AddForeignKey
ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_conversionId_fkey" FOREIGN KEY ("conversionId") REFERENCES "ConversionIa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierSource" ADD CONSTRAINT "FichierSource_envoyeParId_fkey" FOREIGN KEY ("envoyeParId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversionIa" ADD CONSTRAINT "ConversionIa_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversionIa" ADD CONSTRAINT "ConversionIa_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversionIa" ADD CONSTRAINT "ConversionIa_demandeParId_fkey" FOREIGN KEY ("demandeParId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsommationIa" ADD CONSTRAINT "ConsommationIa_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

