-- Casier : l'enseignant ouvre un casier pour un travail à rendre, les élèves
-- des classes concernées y déposent leurs fichiers (stockage privé).
-- CreateTable
CREATE TABLE "Casier" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "consigne" TEXT NOT NULL DEFAULT '',
    "pourLe" DATE,
    "ouvert" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Casier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CasierClasse" (
    "casierId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,

    CONSTRAINT "CasierClasse_pkey" PRIMARY KEY ("casierId","classeId")
);

-- CreateTable
CREATE TABLE "DepotCasier" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "casierId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "commentaire" TEXT NOT NULL DEFAULT '',
    "deposeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DepotCasier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FichierDepot" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "depotId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "chemin" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierDepot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Casier_etablissementId_idx" ON "Casier"("etablissementId");

-- CreateIndex
CREATE INDEX "Casier_enseignantId_matiereId_idx" ON "Casier"("enseignantId", "matiereId");

-- CreateIndex
CREATE INDEX "CasierClasse_classeId_idx" ON "CasierClasse"("classeId");

-- CreateIndex
CREATE INDEX "DepotCasier_etablissementId_idx" ON "DepotCasier"("etablissementId");

-- CreateIndex
CREATE INDEX "DepotCasier_eleveId_idx" ON "DepotCasier"("eleveId");

-- CreateIndex
CREATE UNIQUE INDEX "DepotCasier_casierId_eleveId_key" ON "DepotCasier"("casierId", "eleveId");

-- CreateIndex
CREATE UNIQUE INDEX "FichierDepot_chemin_key" ON "FichierDepot"("chemin");

-- CreateIndex
CREATE INDEX "FichierDepot_etablissementId_idx" ON "FichierDepot"("etablissementId");

-- CreateIndex
CREATE INDEX "FichierDepot_depotId_idx" ON "FichierDepot"("depotId");

-- AddForeignKey
ALTER TABLE "Casier" ADD CONSTRAINT "Casier_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Casier" ADD CONSTRAINT "Casier_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Casier" ADD CONSTRAINT "Casier_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CasierClasse" ADD CONSTRAINT "CasierClasse_casierId_fkey" FOREIGN KEY ("casierId") REFERENCES "Casier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CasierClasse" ADD CONSTRAINT "CasierClasse_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DepotCasier" ADD CONSTRAINT "DepotCasier_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DepotCasier" ADD CONSTRAINT "DepotCasier_casierId_fkey" FOREIGN KEY ("casierId") REFERENCES "Casier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DepotCasier" ADD CONSTRAINT "DepotCasier_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierDepot" ADD CONSTRAINT "FichierDepot_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierDepot" ADD CONSTRAINT "FichierDepot_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "DepotCasier"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Casier" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CasierClasse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DepotCasier" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FichierDepot" ENABLE ROW LEVEL SECURITY;
