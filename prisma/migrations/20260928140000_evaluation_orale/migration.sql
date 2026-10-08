-- CreateTable
CREATE TABLE "EvaluationOrale" (
    "id" TEXT NOT NULL,
    "grille" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "classeId" TEXT,
    "niveaux" JSONB NOT NULL,
    "note" DOUBLE PRECISION NOT NULL,
    "commentaire" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EvaluationOrale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EvaluationOrale_classeId_idx" ON "EvaluationOrale"("classeId");

-- CreateIndex
CREATE UNIQUE INDEX "EvaluationOrale_grille_eleveId_key" ON "EvaluationOrale"("grille", "eleveId");

-- AddForeignKey
ALTER TABLE "EvaluationOrale" ADD CONSTRAINT "EvaluationOrale_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvaluationOrale" ADD CONSTRAINT "EvaluationOrale_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE SET NULL ON UPDATE CASCADE;
