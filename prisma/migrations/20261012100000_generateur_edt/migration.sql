-- Générateur d'emploi du temps : heures hebdomadaires de chaque cours, cours placés
-- par le générateur, cadre de la semaine et indisponibilités des enseignants.
-- Migration additive.
ALTER TABLE "Enseignement" ADD COLUMN "heuresHebdo" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Enseignement" ADD COLUMN "seanceEdt" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "CreneauEdt" ADD COLUMN "genere" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CadreEdt" (
    "etablissementId" TEXT NOT NULL,
    "jours" INTEGER[],
    "debut" INTEGER NOT NULL,
    "fin" INTEGER NOT NULL,
    "pauseDebut" INTEGER NOT NULL,
    "pauseFin" INTEGER NOT NULL,
    "apresMidisLibres" INTEGER[],
    "maxParJour" INTEGER NOT NULL,

    CONSTRAINT "CadreEdt_pkey" PRIMARY KEY ("etablissementId")
);

-- CreateTable
CREATE TABLE "IndisponibiliteEdt" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "jour" INTEGER NOT NULL,
    "heure" INTEGER NOT NULL,

    CONSTRAINT "IndisponibiliteEdt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IndisponibiliteEdt_enseignantId_jour_heure_key" ON "IndisponibiliteEdt"("enseignantId", "jour", "heure");
CREATE INDEX "IndisponibiliteEdt_etablissementId_idx" ON "IndisponibiliteEdt"("etablissementId");

-- AddForeignKey
ALTER TABLE "CadreEdt" ADD CONSTRAINT "CadreEdt_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IndisponibiliteEdt" ADD CONSTRAINT "IndisponibiliteEdt_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IndisponibiliteEdt" ADD CONSTRAINT "IndisponibiliteEdt_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "CadreEdt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "IndisponibiliteEdt" ENABLE ROW LEVEL SECURITY;
