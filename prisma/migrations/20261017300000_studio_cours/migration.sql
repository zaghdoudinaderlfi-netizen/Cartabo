-- Studio de création de cours (docs/studio/) : cours en blocs, versions publiées,
-- devoirs donnés aux classes, copies des élèves et leurs fichiers ; réglages de
-- lecture de l'élève et outils activés par l'établissement.
-- Migration additive : deux types énumérés, cinq tables nouvelles, deux colonnes
-- avec valeur par défaut ou facultatives. Rien n'est supprimé ni renommé.
-- CreateEnum
CREATE TYPE "StatutCours" AS ENUM ('BROUILLON', 'PUBLIE', 'ARCHIVE');

-- CreateEnum
CREATE TYPE "StatutCopie" AS ENUM ('EN_COURS', 'RENDUE', 'CORRIGEE');

-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "outilsStudio" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "preferencesLecture" JSONB;

-- CreateTable
CREATE TABLE "Cours" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "niveauId" TEXT,
    "titre" TEXT NOT NULL,
    "titreAr" TEXT,
    "langue" "Langue" NOT NULL DEFAULT 'FR',
    "statut" "StatutCours" NOT NULL DEFAULT 'BROUILLON',
    "contenu" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersionCours" (
    "id" TEXT NOT NULL,
    "coursId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "titre" TEXT NOT NULL,
    "titreAr" TEXT,
    "contenu" JSONB NOT NULL,
    "publieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VersionCours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DevoirCours" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "coursId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,
    "ouvertLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateLimite" TIMESTAMP(3),
    "reglages" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DevoirCours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CopieEleve" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "devoirId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "statut" "StatutCopie" NOT NULL DEFAULT 'EN_COURS',
    "reponses" JSONB NOT NULL DEFAULT '{}',
    "note" DOUBLE PRECISION,
    "noteMax" DOUBLE PRECISION,
    "commentaire" TEXT NOT NULL DEFAULT '',
    "renduLe" TIMESTAMP(3),
    "corrigeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CopieEleve_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FichierCopie" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "copieId" TEXT NOT NULL,
    "blocId" TEXT NOT NULL,
    "chemin" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierCopie_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Cours_etablissementId_idx" ON "Cours"("etablissementId");

-- CreateIndex
CREATE INDEX "Cours_enseignantId_statut_idx" ON "Cours"("enseignantId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "VersionCours_coursId_numero_key" ON "VersionCours"("coursId", "numero");

-- CreateIndex
CREATE INDEX "DevoirCours_etablissementId_idx" ON "DevoirCours"("etablissementId");

-- CreateIndex
CREATE INDEX "DevoirCours_classeId_ouvertLe_idx" ON "DevoirCours"("classeId", "ouvertLe");

-- CreateIndex
CREATE INDEX "DevoirCours_coursId_idx" ON "DevoirCours"("coursId");

-- CreateIndex
CREATE INDEX "CopieEleve_etablissementId_idx" ON "CopieEleve"("etablissementId");

-- CreateIndex
CREATE INDEX "CopieEleve_eleveId_idx" ON "CopieEleve"("eleveId");

-- CreateIndex
CREATE UNIQUE INDEX "CopieEleve_devoirId_eleveId_key" ON "CopieEleve"("devoirId", "eleveId");

-- CreateIndex
CREATE INDEX "FichierCopie_etablissementId_idx" ON "FichierCopie"("etablissementId");

-- CreateIndex
CREATE INDEX "FichierCopie_copieId_idx" ON "FichierCopie"("copieId");

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cours" ADD CONSTRAINT "Cours_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionCours" ADD CONSTRAINT "VersionCours_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevoirCours" ADD CONSTRAINT "DevoirCours_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevoirCours" ADD CONSTRAINT "DevoirCours_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevoirCours" ADD CONSTRAINT "DevoirCours_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "VersionCours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DevoirCours" ADD CONSTRAINT "DevoirCours_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CopieEleve" ADD CONSTRAINT "CopieEleve_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CopieEleve" ADD CONSTRAINT "CopieEleve_devoirId_fkey" FOREIGN KEY ("devoirId") REFERENCES "DevoirCours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CopieEleve" ADD CONSTRAINT "CopieEleve_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierCopie" ADD CONSTRAINT "FichierCopie_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierCopie" ADD CONSTRAINT "FichierCopie_copieId_fkey" FOREIGN KEY ("copieId") REFERENCES "CopieEleve"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Cours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VersionCours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DevoirCours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CopieEleve" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FichierCopie" ENABLE ROW LEVEL SECURITY;
