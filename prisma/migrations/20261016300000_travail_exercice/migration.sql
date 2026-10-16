-- Exercice joint à un travail du cahier de textes : une leçon, un quiz ou un
-- document interactif. Migration additive : trois colonnes facultatives (nulles
-- pour tous les travaux existants), leurs index et leurs clés étrangères.
-- AlterTable
ALTER TABLE "TravailAFaire" ADD COLUMN     "ficheId" TEXT,
ADD COLUMN     "leconId" TEXT,
ADD COLUMN     "quizId" TEXT;

-- CreateIndex
CREATE INDEX "TravailAFaire_leconId_idx" ON "TravailAFaire"("leconId");

-- CreateIndex
CREATE INDEX "TravailAFaire_quizId_idx" ON "TravailAFaire"("quizId");

-- CreateIndex
CREATE INDEX "TravailAFaire_ficheId_idx" ON "TravailAFaire"("ficheId");

-- AddForeignKey
ALTER TABLE "TravailAFaire" ADD CONSTRAINT "TravailAFaire_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TravailAFaire" ADD CONSTRAINT "TravailAFaire_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TravailAFaire" ADD CONSTRAINT "TravailAFaire_ficheId_fkey" FOREIGN KEY ("ficheId") REFERENCES "Fiche"("id") ON DELETE SET NULL ON UPDATE CASCADE;

