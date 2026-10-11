-- Cantine : le menu d'un jour, écrit par la direction ou la vie scolaire.
-- Migration additive.
-- CreateTable
CREATE TABLE "MenuCantine" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "plats" TEXT NOT NULL,
    "platsAr" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MenuCantine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MenuCantine_etablissementId_date_key" ON "MenuCantine"("etablissementId", "date");

-- AddForeignKey
ALTER TABLE "MenuCantine" ADD CONSTRAINT "MenuCantine_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "MenuCantine" ENABLE ROW LEVEL SECURITY;
