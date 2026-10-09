-- Date de la dernière connexion réussie. Nulle : le compte n'a jamais servi,
-- et peut donc être supprimé sans perte (erreur de saisie ou d'import).
ALTER TABLE "User" ADD COLUMN "derniereConnexionLe" TIMESTAMP(3);
