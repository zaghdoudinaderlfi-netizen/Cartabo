-- Suivi de l'oral : l'enseignant écrit une grille de critères pour une matière,
-- évalue chaque élève de ses classes, et publie une note sur 20.
-- CreateTable
CREATE TABLE "GrilleOral" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "consigne" TEXT NOT NULL DEFAULT '',
    "criteres" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GrilleOral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GrilleOralClasse" (
    "grilleId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,

    CONSTRAINT "GrilleOralClasse_pkey" PRIMARY KEY ("grilleId","classeId")
);

-- CreateTable
CREATE TABLE "EvaluationOrale" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "grilleId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "niveaux" JSONB NOT NULL,
    "note" DOUBLE PRECISION,
    "commentaire" TEXT NOT NULL DEFAULT '',
    "publieeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EvaluationOrale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GrilleOral_etablissementId_idx" ON "GrilleOral"("etablissementId");

-- CreateIndex
CREATE INDEX "GrilleOral_enseignantId_matiereId_idx" ON "GrilleOral"("enseignantId", "matiereId");

-- CreateIndex
CREATE INDEX "GrilleOralClasse_classeId_idx" ON "GrilleOralClasse"("classeId");

-- CreateIndex
CREATE INDEX "EvaluationOrale_etablissementId_idx" ON "EvaluationOrale"("etablissementId");

-- CreateIndex
CREATE INDEX "EvaluationOrale_eleveId_idx" ON "EvaluationOrale"("eleveId");

-- CreateIndex
CREATE UNIQUE INDEX "EvaluationOrale_grilleId_eleveId_key" ON "EvaluationOrale"("grilleId", "eleveId");

-- AddForeignKey
ALTER TABLE "GrilleOral" ADD CONSTRAINT "GrilleOral_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrilleOral" ADD CONSTRAINT "GrilleOral_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrilleOral" ADD CONSTRAINT "GrilleOral_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrilleOralClasse" ADD CONSTRAINT "GrilleOralClasse_grilleId_fkey" FOREIGN KEY ("grilleId") REFERENCES "GrilleOral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GrilleOralClasse" ADD CONSTRAINT "GrilleOralClasse_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationOrale" ADD CONSTRAINT "EvaluationOrale_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationOrale" ADD CONSTRAINT "EvaluationOrale_grilleId_fkey" FOREIGN KEY ("grilleId") REFERENCES "GrilleOral"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationOrale" ADD CONSTRAINT "EvaluationOrale_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "GrilleOral" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GrilleOralClasse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EvaluationOrale" ENABLE ROW LEVEL SECURITY;
