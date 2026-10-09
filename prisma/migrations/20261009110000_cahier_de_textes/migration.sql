-- Étape 7 : cahier de textes. Une séance par cours et par jour, avec le
-- travail donné aux élèves.

-- CreateTable
CREATE TABLE "Seance" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "enseignantId" TEXT,
    "date" DATE NOT NULL,
    "contenu" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Seance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TravailAFaire" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "seanceId" TEXT NOT NULL,
    "pourLe" DATE NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "TravailAFaire_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Seance_classeId_date_idx" ON "Seance"("classeId", "date");

-- CreateIndex
CREATE INDEX "Seance_etablissementId_idx" ON "Seance"("etablissementId");

-- CreateIndex
CREATE INDEX "TravailAFaire_seanceId_idx" ON "TravailAFaire"("seanceId");

-- CreateIndex
CREATE INDEX "TravailAFaire_etablissementId_pourLe_idx" ON "TravailAFaire"("etablissementId", "pourLe");

-- AddForeignKey
ALTER TABLE "Seance" ADD CONSTRAINT "Seance_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seance" ADD CONSTRAINT "Seance_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seance" ADD CONSTRAINT "Seance_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Seance" ADD CONSTRAINT "Seance_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TravailAFaire" ADD CONSTRAINT "TravailAFaire_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TravailAFaire" ADD CONSTRAINT "TravailAFaire_seanceId_fkey" FOREIGN KEY ("seanceId") REFERENCES "Seance"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Seance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TravailAFaire" ENABLE ROW LEVEL SECURITY;
