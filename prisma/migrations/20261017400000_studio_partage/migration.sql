-- CreateEnum
CREATE TYPE "PartageCours" AS ENUM ('PRIVE', 'ETABLISSEMENT');

-- AlterTable
ALTER TABLE "Cours" ADD COLUMN     "estModele" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "partage" "PartageCours" NOT NULL DEFAULT 'PRIVE';

-- CreateTable
CREATE TABLE "CoEditeurCours" (
    "coursId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoEditeurCours_pkey" PRIMARY KEY ("coursId","enseignantId")
);

-- CreateIndex
CREATE INDEX "CoEditeurCours_enseignantId_idx" ON "CoEditeurCours"("enseignantId");

-- AddForeignKey
ALTER TABLE "CoEditeurCours" ADD CONSTRAINT "CoEditeurCours_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "Cours"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoEditeurCours" ADD CONSTRAINT "CoEditeurCours_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes : l'API publique de Supabase ne lit rien.
ALTER TABLE "CoEditeurCours" ENABLE ROW LEVEL SECURITY;
