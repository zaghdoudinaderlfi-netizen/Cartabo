-- Calendrier scolaire : jours fériés et vacances d'une année scolaire.
-- Migration additive : un type énuméré et une table nouvelle, rien d'autre ne change.
-- CreateEnum
CREATE TYPE "TypeJourSansCours" AS ENUM ('FERIE', 'VACANCES');

-- CreateTable
CREATE TABLE "JourSansCours" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "anneeScolaireId" TEXT NOT NULL,
    "type" "TypeJourSansCours" NOT NULL,
    "debut" DATE NOT NULL,
    "fin" DATE NOT NULL,
    "libelle" TEXT NOT NULL,
    "cle" TEXT,
    "estime" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JourSansCours_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JourSansCours_etablissementId_idx" ON "JourSansCours"("etablissementId");

-- CreateIndex
CREATE INDEX "JourSansCours_anneeScolaireId_debut_idx" ON "JourSansCours"("anneeScolaireId", "debut");

-- AddForeignKey
ALTER TABLE "JourSansCours" ADD CONSTRAINT "JourSansCours_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JourSansCours" ADD CONSTRAINT "JourSansCours_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "JourSansCours" ENABLE ROW LEVEL SECURITY;
