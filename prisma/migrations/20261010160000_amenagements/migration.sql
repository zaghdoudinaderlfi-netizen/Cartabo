-- Aménagements : la calculatrice se règle par matière, et un enseignant valide
-- les aménagements d'un élève de ses classes.
-- AlterTable
ALTER TABLE "Matiere" ADD COLUMN "calculatrice" BOOLEAN NOT NULL DEFAULT false;

-- Les matières où la calculatrice va de soi l'ont d'emblée ; la direction ajuste ensuite.
UPDATE "Matiere" SET "calculatrice" = true WHERE "code" IN ('MATHS', 'SC_PHYSIQUES', 'SCIENCES', 'SVT', 'TECHNOLOGIE', 'ECO_GESTION', 'INFORMATIQUE');

-- CreateTable
CREATE TABLE "AmenagementEleve" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "valideParId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AmenagementEleve_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AmenagementEleve_etablissementId_idx" ON "AmenagementEleve"("etablissementId");

-- CreateIndex
CREATE UNIQUE INDEX "AmenagementEleve_eleveId_type_key" ON "AmenagementEleve"("eleveId", "type");

-- AddForeignKey
ALTER TABLE "AmenagementEleve" ADD CONSTRAINT "AmenagementEleve_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AmenagementEleve" ADD CONSTRAINT "AmenagementEleve_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AmenagementEleve" ADD CONSTRAINT "AmenagementEleve_valideParId_fkey" FOREIGN KEY ("valideParId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "AmenagementEleve" ENABLE ROW LEVEL SECURITY;
