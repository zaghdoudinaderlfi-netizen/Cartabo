-- Cours par matière et par chapitre : l'enseignant range des leçons dans des
-- chapitres, pour les classes où il enseigne la matière ; les élèves de ces
-- classes lisent les leçons publiées (formule « gestion + outils avancés »).
-- CreateTable
CREATE TABLE "Chapitre" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Chapitre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChapitreClasse" (
    "chapitreId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,

    CONSTRAINT "ChapitreClasse_pkey" PRIMARY KEY ("chapitreId","classeId")
);

-- CreateTable
CREATE TABLE "Lecon" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "chapitreId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "contenu" TEXT NOT NULL DEFAULT '',
    "lien" TEXT,
    "video" TEXT,
    "publiee" BOOLEAN NOT NULL DEFAULT false,
    "ordre" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lecon_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Chapitre_etablissementId_idx" ON "Chapitre"("etablissementId");

-- CreateIndex
CREATE INDEX "Chapitre_enseignantId_matiereId_idx" ON "Chapitre"("enseignantId", "matiereId");

-- CreateIndex
CREATE INDEX "ChapitreClasse_classeId_idx" ON "ChapitreClasse"("classeId");

-- CreateIndex
CREATE INDEX "Lecon_etablissementId_idx" ON "Lecon"("etablissementId");

-- CreateIndex
CREATE INDEX "Lecon_chapitreId_idx" ON "Lecon"("chapitreId");

-- AddForeignKey
ALTER TABLE "Chapitre" ADD CONSTRAINT "Chapitre_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chapitre" ADD CONSTRAINT "Chapitre_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chapitre" ADD CONSTRAINT "Chapitre_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapitreClasse" ADD CONSTRAINT "ChapitreClasse_chapitreId_fkey" FOREIGN KEY ("chapitreId") REFERENCES "Chapitre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChapitreClasse" ADD CONSTRAINT "ChapitreClasse_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lecon" ADD CONSTRAINT "Lecon_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lecon" ADD CONSTRAINT "Lecon_chapitreId_fkey" FOREIGN KEY ("chapitreId") REFERENCES "Chapitre"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Chapitre" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ChapitreClasse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Lecon" ENABLE ROW LEVEL SECURITY;
