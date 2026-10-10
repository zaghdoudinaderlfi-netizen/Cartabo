-- Messagerie : des discussions entre comptes d'un même établissement
-- (élèves, parents, enseignants, vie scolaire, direction), leurs pièces
-- jointes et les messages signalés.
-- CreateTable
CREATE TABLE "Discussion" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "auteurId" TEXT,
    "objet" TEXT NOT NULL DEFAULT '',
    "dernierMessageLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Discussion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParticipantDiscussion" (
    "discussionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nonLu" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ParticipantDiscussion_pkey" PRIMARY KEY ("discussionId","userId")
);

-- CreateTable
CREATE TABLE "MessageDiscussion" (
    "id" TEXT NOT NULL,
    "discussionId" TEXT NOT NULL,
    "auteurId" TEXT,
    "texte" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageDiscussion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FichierMessage" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "chemin" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FichierMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SignalementMessage" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "auteurId" TEXT NOT NULL,
    "motif" TEXT NOT NULL DEFAULT '',
    "traiteLe" TIMESTAMP(3),
    "traiteParId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignalementMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Discussion_etablissementId_dernierMessageLe_idx" ON "Discussion"("etablissementId", "dernierMessageLe");

-- CreateIndex
CREATE INDEX "ParticipantDiscussion_userId_nonLu_idx" ON "ParticipantDiscussion"("userId", "nonLu");

-- CreateIndex
CREATE INDEX "MessageDiscussion_discussionId_createdAt_idx" ON "MessageDiscussion"("discussionId", "createdAt");

-- CreateIndex
CREATE INDEX "FichierMessage_messageId_idx" ON "FichierMessage"("messageId");

-- CreateIndex
CREATE INDEX "SignalementMessage_traiteLe_idx" ON "SignalementMessage"("traiteLe");

-- CreateIndex
CREATE UNIQUE INDEX "SignalementMessage_messageId_auteurId_key" ON "SignalementMessage"("messageId", "auteurId");

-- AddForeignKey
ALTER TABLE "Discussion" ADD CONSTRAINT "Discussion_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Discussion" ADD CONSTRAINT "Discussion_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantDiscussion" ADD CONSTRAINT "ParticipantDiscussion_discussionId_fkey" FOREIGN KEY ("discussionId") REFERENCES "Discussion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantDiscussion" ADD CONSTRAINT "ParticipantDiscussion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageDiscussion" ADD CONSTRAINT "MessageDiscussion_discussionId_fkey" FOREIGN KEY ("discussionId") REFERENCES "Discussion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageDiscussion" ADD CONSTRAINT "MessageDiscussion_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FichierMessage" ADD CONSTRAINT "FichierMessage_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "MessageDiscussion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignalementMessage" ADD CONSTRAINT "SignalementMessage_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "MessageDiscussion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignalementMessage" ADD CONSTRAINT "SignalementMessage_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignalementMessage" ADD CONSTRAINT "SignalementMessage_traiteParId_fkey" FOREIGN KEY ("traiteParId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Sécurité au niveau des lignes, sans politique (voir la migration des absences).
ALTER TABLE "Discussion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ParticipantDiscussion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MessageDiscussion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FichierMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SignalementMessage" ENABLE ROW LEVEL SECURITY;
