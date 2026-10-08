-- AlterTable
ALTER TABLE "User" ADD COLUMN     "confortAnimationsReduites" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "confortFondTeinte" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "confortInterlignage" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "confortPoliceAdaptee" BOOLEAN NOT NULL DEFAULT false;
