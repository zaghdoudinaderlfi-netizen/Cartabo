-- CreateEnum
CREATE TYPE "StatutCompte" AS ENUM ('EN_ATTENTE', 'VALIDE');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "statut" "StatutCompte" NOT NULL DEFAULT 'VALIDE';
