-- Un créneau peut être ouvert par la vie scolaire pour signaler une absence :
-- il n'a alors pas de matière tant qu'un enseignant ne l'a pas repris.
-- AlterTable
ALTER TABLE "Appel" ALTER COLUMN "matiereId" DROP NOT NULL;

