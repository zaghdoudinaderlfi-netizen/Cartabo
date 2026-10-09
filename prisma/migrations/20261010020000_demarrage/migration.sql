-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "demarrageMasque" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "identifiantsDistribuesLe" TIMESTAMP(3);
