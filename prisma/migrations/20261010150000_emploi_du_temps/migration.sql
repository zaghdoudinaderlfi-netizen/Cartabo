-- Emploi du temps : un cours (Enseignement) à un jour et une heure de la semaine.
-- CreateTable
CREATE TABLE "CreneauEdt" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignementId" TEXT NOT NULL,
    "jour" INTEGER NOT NULL,
    "heure" INTEGER NOT NULL,
    "duree" INTEGER NOT NULL DEFAULT 1,
    "salle" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreneauEdt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CreneauEdt_etablissementId_jour_idx" ON "CreneauEdt"("etablissementId", "jour");

-- CreateIndex
CREATE INDEX "CreneauEdt_enseignementId_idx" ON "CreneauEdt"("enseignementId");

-- AddForeignKey
ALTER TABLE "CreneauEdt" ADD CONSTRAINT "CreneauEdt_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreneauEdt" ADD CONSTRAINT "CreneauEdt_enseignementId_fkey" FOREIGN KEY ("enseignementId") REFERENCES "Enseignement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "CreneauEdt" ENABLE ROW LEVEL SECURITY;
