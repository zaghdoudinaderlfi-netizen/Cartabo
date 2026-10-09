-- Étape 6 : absences et retards. Un appel par classe, jour et heure ; une ligne
-- Absence par élève absent ou en retard.


-- CreateEnum
CREATE TYPE "TypeAbsence" AS ENUM ('ABSENCE', 'RETARD');

-- CreateEnum
CREATE TYPE "StatutJustification" AS ENUM ('NON_JUSTIFIEE', 'JUSTIFIEE');

-- CreateTable
CREATE TABLE "Appel" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "enseignantId" TEXT,
    "date" DATE NOT NULL,
    "heure" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Absence" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "appelId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "type" "TypeAbsence" NOT NULL,
    "statut" "StatutJustification" NOT NULL DEFAULT 'NON_JUSTIFIEE',
    "motif" TEXT,
    "justifieeParId" TEXT,
    "justifieeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Absence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Appel_etablissementId_date_idx" ON "Appel"("etablissementId", "date");

-- CreateIndex
CREATE INDEX "Appel_enseignantId_idx" ON "Appel"("enseignantId");

-- CreateIndex
CREATE UNIQUE INDEX "Appel_classeId_date_heure_key" ON "Appel"("classeId", "date", "heure");

-- CreateIndex
CREATE INDEX "Absence_eleveId_idx" ON "Absence"("eleveId");

-- CreateIndex
CREATE INDEX "Absence_etablissementId_statut_idx" ON "Absence"("etablissementId", "statut");

-- CreateIndex
CREATE UNIQUE INDEX "Absence_appelId_eleveId_key" ON "Absence"("appelId", "eleveId");

-- AddForeignKey
ALTER TABLE "Appel" ADD CONSTRAINT "Appel_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appel" ADD CONSTRAINT "Appel_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appel" ADD CONSTRAINT "Appel_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appel" ADD CONSTRAINT "Appel_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_appelId_fkey" FOREIGN KEY ("appelId") REFERENCES "Appel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Absence" ADD CONSTRAINT "Absence_justifieeParId_fkey" FOREIGN KEY ("justifieeParId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique : l'API publique de Supabase ne
-- lit rien. L'application passe par Prisma et les gardes de lib/acces.ts.
ALTER TABLE "Appel" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Absence" ENABLE ROW LEVEL SECURITY;
