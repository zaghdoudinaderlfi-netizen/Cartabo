-- CreateTable
CREATE TABLE "ReponseDirect" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "coursEnDirectId" TEXT NOT NULL,
    "coursStudioId" TEXT,
    "blocId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "reponse" JSONB NOT NULL,
    "juste" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReponseDirect_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReponseDirect_etablissementId_idx" ON "ReponseDirect"("etablissementId");

-- CreateIndex
CREATE INDEX "ReponseDirect_eleveId_idx" ON "ReponseDirect"("eleveId");

-- CreateIndex
CREATE UNIQUE INDEX "ReponseDirect_coursEnDirectId_blocId_eleveId_key" ON "ReponseDirect"("coursEnDirectId", "blocId", "eleveId");

-- AddForeignKey
ALTER TABLE "ReponseDirect" ADD CONSTRAINT "ReponseDirect_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseDirect" ADD CONSTRAINT "ReponseDirect_coursEnDirectId_fkey" FOREIGN KEY ("coursEnDirectId") REFERENCES "CoursEnDirect"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseDirect" ADD CONSTRAINT "ReponseDirect_coursStudioId_fkey" FOREIGN KEY ("coursStudioId") REFERENCES "Cours"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReponseDirect" ADD CONSTRAINT "ReponseDirect_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité Supabase : la table n'est pas lisible depuis l'extérieur (comme toutes les autres).
ALTER TABLE "ReponseDirect" ENABLE ROW LEVEL SECURITY;
