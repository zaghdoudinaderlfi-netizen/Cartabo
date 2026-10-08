-- CreateTable
CREATE TABLE "TempsEcran" (
    "id" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "jour" DATE NOT NULL,
    "secondes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TempsEcran_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TempsEcran_jour_idx" ON "TempsEcran"("jour");

-- CreateIndex
CREATE UNIQUE INDEX "TempsEcran_eleveId_jour_key" ON "TempsEcran"("eleveId", "jour");

-- AddForeignKey
ALTER TABLE "TempsEcran" ADD CONSTRAINT "TempsEcran_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
