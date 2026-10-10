-- Documents interactifs : l'enseignant pose des zones de saisie sur un PDF, des
-- images, un Word ou une page HTML ; les élèves remplissent et rendent. Le
-- cours en direct peut montrer un document et le tableau de l'enseignant.
-- AlterTable
ALTER TABLE "CoursEnDirect" ADD COLUMN     "ficheId" TEXT,
ADD COLUMN     "tableau" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "tableauMajLe" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Fiche" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "consigne" TEXT NOT NULL DEFAULT '',
    "publie" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL,
    "html" TEXT NOT NULL DEFAULT '',
    "pages" JSONB NOT NULL DEFAULT '[]',
    "zones" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fiche_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FicheClasse" (
    "ficheId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,

    CONSTRAINT "FicheClasse_pkey" PRIMARY KEY ("ficheId","classeId")
);

-- CreateTable
CREATE TABLE "ReponseFiche" (
    "ficheId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "valeurs" JSONB NOT NULL DEFAULT '{}',
    "rendueLe" TIMESTAMP(3),
    "commentaire" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReponseFiche_pkey" PRIMARY KEY ("ficheId","eleveId")
);

-- CreateIndex
CREATE INDEX "Fiche_etablissementId_idx" ON "Fiche"("etablissementId");

-- CreateIndex
CREATE INDEX "Fiche_enseignantId_matiereId_idx" ON "Fiche"("enseignantId", "matiereId");

-- CreateIndex
CREATE INDEX "FicheClasse_classeId_idx" ON "FicheClasse"("classeId");

-- CreateIndex
CREATE INDEX "ReponseFiche_etablissementId_idx" ON "ReponseFiche"("etablissementId");

-- CreateIndex
CREATE INDEX "ReponseFiche_eleveId_idx" ON "ReponseFiche"("eleveId");

-- AddForeignKey
ALTER TABLE "CoursEnDirect" ADD CONSTRAINT "CoursEnDirect_ficheId_fkey" FOREIGN KEY ("ficheId") REFERENCES "Fiche"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fiche" ADD CONSTRAINT "Fiche_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fiche" ADD CONSTRAINT "Fiche_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fiche" ADD CONSTRAINT "Fiche_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FicheClasse" ADD CONSTRAINT "FicheClasse_ficheId_fkey" FOREIGN KEY ("ficheId") REFERENCES "Fiche"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FicheClasse" ADD CONSTRAINT "FicheClasse_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseFiche" ADD CONSTRAINT "ReponseFiche_ficheId_fkey" FOREIGN KEY ("ficheId") REFERENCES "Fiche"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseFiche" ADD CONSTRAINT "ReponseFiche_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseFiche" ADD CONSTRAINT "ReponseFiche_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Fiche" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FicheClasse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReponseFiche" ENABLE ROW LEVEL SECURITY;
