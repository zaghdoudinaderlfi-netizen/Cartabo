/*
  Warnings:

  - You are about to drop the `Exercice` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MembreGroupe` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Soumission` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `VerrouExamen` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "Exercice" DROP CONSTRAINT "Exercice_coursId_fkey";

-- DropForeignKey
ALTER TABLE "MembreGroupe" DROP CONSTRAINT "MembreGroupe_eleveId_fkey";

-- DropForeignKey
ALTER TABLE "MembreGroupe" DROP CONSTRAINT "MembreGroupe_soumissionId_fkey";

-- DropForeignKey
ALTER TABLE "Soumission" DROP CONSTRAINT "Soumission_eleveId_fkey";

-- DropForeignKey
ALTER TABLE "Soumission" DROP CONSTRAINT "Soumission_exerciceId_fkey";

-- DropForeignKey
ALTER TABLE "VerrouExamen" DROP CONSTRAINT "VerrouExamen_eleveId_fkey";

-- DropForeignKey
ALTER TABLE "VerrouExamen" DROP CONSTRAINT "VerrouExamen_exerciceId_fkey";

-- DropTable
DROP TABLE "Exercice";

-- DropTable
DROP TABLE "MembreGroupe";

-- DropTable
DROP TABLE "Soumission";

-- DropTable
DROP TABLE "VerrouExamen";

-- DropEnum
DROP TYPE "TypeExercice";
