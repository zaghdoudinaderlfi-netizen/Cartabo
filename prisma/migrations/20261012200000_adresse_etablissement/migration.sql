-- Adresse de la page de connexion propre à un établissement (/ecole/<adresse>),
-- réglée par la plateforme. Migration additive.
ALTER TABLE "Etablissement" ADD COLUMN "adresse" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Etablissement_adresse_key" ON "Etablissement"("adresse");
