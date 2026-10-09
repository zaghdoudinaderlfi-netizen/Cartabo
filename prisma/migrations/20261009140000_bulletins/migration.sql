-- Étape 8, seconde partie : réglages du bulletin par établissement (types de
-- devoirs et poids, mentions, rang affiché ou non).

-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "bulletinAvecRang" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Evaluation" ADD COLUMN     "typeId" TEXT;

-- CreateTable
CREATE TABLE "TypeEvaluation" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "nomAr" TEXT,
    "poids" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TypeEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mention" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "seuil" DOUBLE PRECISION NOT NULL,
    "nom" TEXT NOT NULL,
    "nomAr" TEXT,

    CONSTRAINT "Mention_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TypeEvaluation_etablissementId_nom_key" ON "TypeEvaluation"("etablissementId", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "Mention_etablissementId_seuil_key" ON "Mention"("etablissementId", "seuil");

-- AddForeignKey
ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "TypeEvaluation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TypeEvaluation" ADD CONSTRAINT "TypeEvaluation_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mention" ADD CONSTRAINT "Mention_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "TypeEvaluation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Mention" ENABLE ROW LEVEL SECURITY;
