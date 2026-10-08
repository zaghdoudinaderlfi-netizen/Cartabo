-- AlterTable
ALTER TABLE "User" ADD COLUMN     "consignesDecoupees" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pasDeSignalementOrthographe" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tempsMajoreMultiplicateur" DOUBLE PRECISION DEFAULT 1.0;
