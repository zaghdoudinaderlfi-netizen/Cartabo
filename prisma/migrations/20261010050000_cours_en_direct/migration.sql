-- Cours à distance en direct : ouvert et terminé par l'enseignant ; les élèves
-- de la classe qui le rejoignent y sont notés présents et peuvent lever la main
-- (formule « gestion + outils avancés »).
-- CreateTable
CREATE TABLE "CoursEnDirect" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignementId" TEXT NOT NULL,
    "ouvertLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fermeLe" TIMESTAMP(3),

    CONSTRAINT "CoursEnDirect_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PresenceCours" (
    "coursId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "rejointLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vuLe" TIMESTAMP(3) NOT NULL,
    "mainLeveeLe" TIMESTAMP(3),

    CONSTRAINT "PresenceCours_pkey" PRIMARY KEY ("coursId","eleveId")
);

-- CreateIndex
CREATE INDEX "CoursEnDirect_etablissementId_idx" ON "CoursEnDirect"("etablissementId");

-- CreateIndex
CREATE INDEX "CoursEnDirect_enseignementId_fermeLe_idx" ON "CoursEnDirect"("enseignementId", "fermeLe");

-- CreateIndex
CREATE INDEX "PresenceCours_eleveId_idx" ON "PresenceCours"("eleveId");

-- AddForeignKey
ALTER TABLE "CoursEnDirect" ADD CONSTRAINT "CoursEnDirect_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoursEnDirect" ADD CONSTRAINT "CoursEnDirect_enseignementId_fkey" FOREIGN KEY ("enseignementId") REFERENCES "Enseignement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresenceCours" ADD CONSTRAINT "PresenceCours_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "CoursEnDirect"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PresenceCours" ADD CONSTRAINT "PresenceCours_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "CoursEnDirect" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PresenceCours" ENABLE ROW LEVEL SECURITY;
