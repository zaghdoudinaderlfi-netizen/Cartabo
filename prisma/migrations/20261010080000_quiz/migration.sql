-- Quiz par matière : l'enseignant écrit des questions à choix pour les classes
-- où il enseigne la matière ; les élèves de ces classes passent le quiz publié
-- et révisent ensuite ses cartes (formule « gestion + outils avancés »).
-- CreateTable
CREATE TABLE "Quiz" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "consigne" TEXT NOT NULL DEFAULT '',
    "publie" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuizClasse" (
    "quizId" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,

    CONSTRAINT "QuizClasse_pkey" PRIMARY KEY ("quizId","classeId")
);

-- CreateTable
CREATE TABLE "QuestionQuiz" (
    "id" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "enonce" TEXT NOT NULL,
    "choix" TEXT[],
    "bonneReponse" INTEGER NOT NULL,
    "explication" TEXT NOT NULL DEFAULT '',
    "ordre" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionQuiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TentativeQuiz" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "quizId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TentativeQuiz_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReponseTentative" (
    "tentativeId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "choix" INTEGER,
    "juste" BOOLEAN NOT NULL,

    CONSTRAINT "ReponseTentative_pkey" PRIMARY KEY ("tentativeId","questionId")
);

-- CreateIndex
CREATE INDEX "Quiz_etablissementId_idx" ON "Quiz"("etablissementId");

-- CreateIndex
CREATE INDEX "Quiz_enseignantId_matiereId_idx" ON "Quiz"("enseignantId", "matiereId");

-- CreateIndex
CREATE INDEX "QuizClasse_classeId_idx" ON "QuizClasse"("classeId");

-- CreateIndex
CREATE INDEX "QuestionQuiz_quizId_idx" ON "QuestionQuiz"("quizId");

-- CreateIndex
CREATE INDEX "TentativeQuiz_etablissementId_idx" ON "TentativeQuiz"("etablissementId");

-- CreateIndex
CREATE INDEX "TentativeQuiz_quizId_eleveId_idx" ON "TentativeQuiz"("quizId", "eleveId");

-- CreateIndex
CREATE INDEX "TentativeQuiz_eleveId_idx" ON "TentativeQuiz"("eleveId");

-- CreateIndex
CREATE INDEX "ReponseTentative_questionId_idx" ON "ReponseTentative"("questionId");

-- AddForeignKey
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizClasse" ADD CONSTRAINT "QuizClasse_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizClasse" ADD CONSTRAINT "QuizClasse_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionQuiz" ADD CONSTRAINT "QuestionQuiz_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TentativeQuiz" ADD CONSTRAINT "TentativeQuiz_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TentativeQuiz" ADD CONSTRAINT "TentativeQuiz_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TentativeQuiz" ADD CONSTRAINT "TentativeQuiz_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseTentative" ADD CONSTRAINT "ReponseTentative_tentativeId_fkey" FOREIGN KEY ("tentativeId") REFERENCES "TentativeQuiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseTentative" ADD CONSTRAINT "ReponseTentative_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "QuestionQuiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Quiz" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "QuizClasse" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "QuestionQuiz" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TentativeQuiz" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReponseTentative" ENABLE ROW LEVEL SECURITY;
