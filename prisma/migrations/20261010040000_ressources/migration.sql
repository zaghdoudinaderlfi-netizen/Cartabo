-- Logiciels et liens par matière : ce qu'un enseignant propose aux classes où
-- il enseigne la matière (formule « gestion + outils avancés »).
-- CreateTable
CREATE TABLE "Ressource" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "description" TEXT,
    "lien" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ressource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RessourceClasse" (
    "ressourceId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,

    CONSTRAINT "RessourceClasse_pkey" PRIMARY KEY ("ressourceId","classeId")
);

-- CreateIndex
CREATE INDEX "Ressource_etablissementId_idx" ON "Ressource"("etablissementId");

-- CreateIndex
CREATE INDEX "Ressource_enseignantId_matiereId_idx" ON "Ressource"("enseignantId", "matiereId");

-- CreateIndex
CREATE INDEX "RessourceClasse_classeId_idx" ON "RessourceClasse"("classeId");

-- AddForeignKey
ALTER TABLE "Ressource" ADD CONSTRAINT "Ressource_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ressource" ADD CONSTRAINT "Ressource_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ressource" ADD CONSTRAINT "Ressource_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RessourceClasse" ADD CONSTRAINT "RessourceClasse_ressourceId_fkey" FOREIGN KEY ("ressourceId") REFERENCES "Ressource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RessourceClasse" ADD CONSTRAINT "RessourceClasse_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Ressource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RessourceClasse" ENABLE ROW LEVEL SECURITY;
