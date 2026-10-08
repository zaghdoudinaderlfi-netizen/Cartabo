-- AlterTable
ALTER TABLE "User" ADD COLUMN     "googleAgendaEmbed" TEXT;

-- CreateTable
CREATE TABLE "PenseBete" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "date" DATE,
    "heure" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PenseBete_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PenseBete_userId_idx" ON "PenseBete"("userId");

-- AddForeignKey
ALTER TABLE "PenseBete" ADD CONSTRAINT "PenseBete_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

