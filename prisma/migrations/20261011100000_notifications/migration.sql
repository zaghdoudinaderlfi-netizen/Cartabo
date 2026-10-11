-- Notifications : titre, texte, priorité, date de lecture et regroupement ;
-- préférences par compte ; annonces de l'établissement ; rappel des devoirs.
-- Migration additive : aucune colonne retirée, aucune ligne existante modifiée.

-- AlterEnum
ALTER TYPE "TypeNotification" ADD VALUE IF NOT EXISTS 'MESSAGE';
ALTER TYPE "TypeNotification" ADD VALUE IF NOT EXISTS 'DEVOIR';
ALTER TYPE "TypeNotification" ADD VALUE IF NOT EXISTS 'BULLETIN';
ALTER TYPE "TypeNotification" ADD VALUE IF NOT EXISTS 'ANNONCE';
ALTER TYPE "TypeNotification" ADD VALUE IF NOT EXISTS 'COURS';

-- CreateEnum
CREATE TYPE "PrioriteNotification" AS ENUM ('NORMALE', 'IMPORTANTE', 'URGENTE');

-- AlterTable
ALTER TABLE "Notification"
  ADD COLUMN "titre" TEXT,
  ADD COLUMN "corps" TEXT,
  ADD COLUMN "luLe" TIMESTAMP(3),
  ADD COLUMN "priorite" "PrioriteNotification" NOT NULL DEFAULT 'NORMALE',
  ADD COLUMN "nombre" INTEGER NOT NULL DEFAULT 1;

-- CreateIndex
CREATE INDEX "Notification_destinataireId_luLe_idx" ON "Notification"("destinataireId", "luLe");
CREATE INDEX "Notification_destinataireId_createdAt_idx" ON "Notification"("destinataireId", "createdAt");

-- AlterTable
ALTER TABLE "TravailAFaire" ADD COLUMN "rappelLe" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "TypeNotification" NOT NULL,
    "inApp" BOOLEAN NOT NULL DEFAULT true,
    "push" BOOLEAN NOT NULL,
    "email" BOOLEAN NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_type_key" ON "NotificationPreference"("userId", "type");

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "Annonce" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "auteurId" TEXT,
    "classeId" TEXT,
    "titre" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "cible" TEXT NOT NULL,
    "priorite" "PrioriteNotification" NOT NULL DEFAULT 'NORMALE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Annonce_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Annonce_etablissementId_createdAt_idx" ON "Annonce"("etablissementId", "createdAt");

-- AddForeignKey
ALTER TABLE "Annonce" ADD CONSTRAINT "Annonce_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Annonce" ADD CONSTRAINT "Annonce_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Annonce" ADD CONSTRAINT "Annonce_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "NotificationPreference" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Annonce" ENABLE ROW LEVEL SECURITY;
