-- Support : un fil de discussion entre un compte (ou un visiteur de l'accueil) et l'équipe de Cartabo.
-- Migration additive.
-- CreateTable
CREATE TABLE "FilSupport" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "nom" TEXT NOT NULL,
    "contact" TEXT,
    "nonLusSupport" INTEGER NOT NULL DEFAULT 0,
    "nonLusCompte" INTEGER NOT NULL DEFAULT 0,
    "dernierMessageLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FilSupport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageSupport" (
    "id" TEXT NOT NULL,
    "filId" TEXT NOT NULL,
    "duSupport" BOOLEAN NOT NULL DEFAULT false,
    "texte" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageSupport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FilSupport_userId_key" ON "FilSupport"("userId");
CREATE INDEX "FilSupport_dernierMessageLe_idx" ON "FilSupport"("dernierMessageLe");
CREATE INDEX "MessageSupport_filId_createdAt_idx" ON "MessageSupport"("filId", "createdAt");

-- AddForeignKey
ALTER TABLE "FilSupport" ADD CONSTRAINT "FilSupport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MessageSupport" ADD CONSTRAINT "MessageSupport_filId_fkey" FOREIGN KEY ("filId") REFERENCES "FilSupport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "FilSupport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MessageSupport" ENABLE ROW LEVEL SECURITY;
