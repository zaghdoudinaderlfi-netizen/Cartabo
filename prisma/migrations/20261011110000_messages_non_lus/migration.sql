-- Messagerie : nombre de messages non lus d'un participant dans une discussion
-- (le compteur de la liste, et le séparateur « Nouveaux messages » du fil).
-- Migration additive : les discussions déjà non lues gardent « nonLu », avec un compteur à zéro.
-- AlterTable
ALTER TABLE "ParticipantDiscussion" ADD COLUMN "nonLus" INTEGER NOT NULL DEFAULT 0;
