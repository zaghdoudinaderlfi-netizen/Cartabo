-- Remarques de l'appel dont les parents sont prévenus, réglées par la direction.
-- Migration additive : les établissements existants reçoivent la valeur par
-- défaut (punition, exclusion, encouragement), c'est-à-dire le comportement d'avant.
ALTER TABLE "Etablissement" ADD COLUMN     "remarquesNotifiees" "TypeRemarque"[] DEFAULT ARRAY['PUNITION', 'EXCLUSION', 'ENCOURAGEMENT']::"TypeRemarque"[];
