-- Présence : dernier passage d'un compte sur le site, pour montrer qui est connecté
-- (l'enseignant voit ses élèves, la direction et la vie scolaire voient le personnel).
-- Migration additive.
-- AlterTable
ALTER TABLE "User" ADD COLUMN "vuLe" TIMESTAMP(3);
