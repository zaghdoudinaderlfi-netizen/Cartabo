-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'COLLEGUE';

-- CreateTable
CREATE TABLE "_ClasseCollegues" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ClasseCollegues_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ClasseCollegues_B_index" ON "_ClasseCollegues"("B");

-- AddForeignKey
ALTER TABLE "_ClasseCollegues" ADD CONSTRAINT "_ClasseCollegues_A_fkey" FOREIGN KEY ("A") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ClasseCollegues" ADD CONSTRAINT "_ClasseCollegues_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
