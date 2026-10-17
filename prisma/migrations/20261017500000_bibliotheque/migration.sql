-- CreateTable
CREATE TABLE "AccesBibliotheque" (
    "page" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccesBibliotheque_pkey" PRIMARY KEY ("page","etablissementId")
);

-- CreateIndex
CREATE INDEX "AccesBibliotheque_etablissementId_idx" ON "AccesBibliotheque"("etablissementId");

-- AddForeignKey
ALTER TABLE "AccesBibliotheque" ADD CONSTRAINT "AccesBibliotheque_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes : l'API publique de Supabase ne lit rien.
ALTER TABLE "AccesBibliotheque" ENABLE ROW LEVEL SECURITY;
