-- Support : le visiteur de l'accueil retrouve son fil dans la bulle grâce à un jeton
-- gardé dans un cookie ; la base n'en garde que l'empreinte.
-- Migration additive.
ALTER TABLE "FilSupport" ADD COLUMN "jetonHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "FilSupport_jetonHash_key" ON "FilSupport"("jetonHash");
