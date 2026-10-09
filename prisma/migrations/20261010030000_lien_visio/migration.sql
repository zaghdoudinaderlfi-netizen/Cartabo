-- Classe à distance : l'enseignant peut donner, pour chacune de ses classes et
-- de ses matières, l'adresse d'une salle de visioconférence (service externe).
-- AlterTable
ALTER TABLE "Enseignement" ADD COLUMN "lienVisio" TEXT;
