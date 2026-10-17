-- Guide pas à pas de la première connexion : retenu pour le compte, sur tous ses appareils.
-- Migration additive : une colonne facultative (nulle pour tous les comptes existants).
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "guideVuLe" TIMESTAMP(3);

