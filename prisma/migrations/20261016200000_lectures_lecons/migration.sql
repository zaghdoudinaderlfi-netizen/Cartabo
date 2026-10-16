-- Lectures des leçons : un élève a ouvert une leçon (première et dernière fois,
-- nombre de fois), pour le suivi de la classe par l'enseignant.
-- Migration additive : une table nouvelle, rien d'autre ne change.
-- CreateTable
CREATE TABLE "LectureLecon" (
    "leconId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "premiereLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "derniereLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nombre" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "LectureLecon_pkey" PRIMARY KEY ("leconId","eleveId")
);

-- CreateIndex
CREATE INDEX "LectureLecon_etablissementId_idx" ON "LectureLecon"("etablissementId");

-- CreateIndex
CREATE INDEX "LectureLecon_eleveId_idx" ON "LectureLecon"("eleveId");

-- AddForeignKey
ALTER TABLE "LectureLecon" ADD CONSTRAINT "LectureLecon_leconId_fkey" FOREIGN KEY ("leconId") REFERENCES "Lecon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LectureLecon" ADD CONSTRAINT "LectureLecon_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LectureLecon" ADD CONSTRAINT "LectureLecon_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "LectureLecon" ENABLE ROW LEVEL SECURITY;
