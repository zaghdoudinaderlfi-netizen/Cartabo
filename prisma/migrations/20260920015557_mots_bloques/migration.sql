-- CreateTable
CREATE TABLE "MotBloque" (
    "id" TEXT NOT NULL,
    "mot" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MotBloque_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MotBloque_mot_key" ON "MotBloque"("mot");
