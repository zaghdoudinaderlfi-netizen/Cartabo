-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'DIRECTION', 'VIE_SCOLAIRE', 'ENSEIGNANT', 'ELEVE', 'PARENT');

-- CreateEnum
CREATE TYPE "StatutCompte" AS ENUM ('ACTIF', 'SUSPENDU');

-- CreateEnum
CREATE TYPE "TypeEtablissement" AS ENUM ('ECOLE', 'COLLEGE', 'LYCEE', 'GROUPE_SCOLAIRE');

-- CreateEnum
CREATE TYPE "Cycle" AS ENUM ('PREPARATOIRE', 'PRIMAIRE', 'COLLEGE', 'LYCEE');

-- CreateEnum
CREATE TYPE "Langue" AS ENUM ('FR', 'AR');

-- CreateEnum
CREATE TYPE "TypeNotification" AS ENUM ('GENERALE', 'NOTE', 'ABSENCE');

-- CreateTable
CREATE TABLE "Etablissement" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "nomAr" TEXT,
    "type" "TypeEtablissement" NOT NULL,
    "ville" TEXT NOT NULL,
    "pays" TEXT NOT NULL DEFAULT 'Tunisie',
    "logoUrl" TEXT,
    "estDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Etablissement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnneeScolaire" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "courante" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnneeScolaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Periode" (
    "id" TEXT NOT NULL,
    "anneeScolaireId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "nomAr" TEXT,
    "ordre" INTEGER NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "cloturee" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Periode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Niveau" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "cycle" "Cycle" NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "nomAr" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,

    CONSTRAINT "Niveau_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Section" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "nomAr" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Classe" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "anneeScolaireId" TEXT NOT NULL,
    "niveauId" TEXT NOT NULL,
    "sectionId" TEXT,
    "nom" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Classe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Matiere" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "nomAr" TEXT NOT NULL,

    CONSTRAINT "Matiere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Programme" (
    "id" TEXT NOT NULL,
    "etablissementId" TEXT NOT NULL,
    "niveauId" TEXT NOT NULL,
    "sectionId" TEXT,
    "matiereId" TEXT NOT NULL,
    "coefficient" DOUBLE PRECISION NOT NULL DEFAULT 1,

    CONSTRAINT "Programme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Enseignement" (
    "id" TEXT NOT NULL,
    "classeId" TEXT NOT NULL,
    "matiereId" TEXT NOT NULL,
    "enseignantId" TEXT NOT NULL,

    CONSTRAINT "Enseignement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "identifiant" TEXT,
    "nom" TEXT NOT NULL,
    "prenom" TEXT,
    "nomAr" TEXT,
    "prenomAr" TEXT,
    "motDePasse" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "statut" "StatutCompte" NOT NULL DEFAULT 'ACTIF',
    "doitChangerMdp" BOOLEAN NOT NULL DEFAULT false,
    "langue" "Langue" NOT NULL DEFAULT 'FR',
    "etablissementId" TEXT,
    "classeId" TEXT,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "sessionsRevoqueesLe" TIMESTAMP(3),
    "dateNaissance" DATE,
    "avatarStyle" TEXT,
    "avatarOptions" JSONB,
    "avatarPhotoUrl" TEXT,
    "confortPoliceAdaptee" BOOLEAN NOT NULL DEFAULT false,
    "confortInterlignage" BOOLEAN NOT NULL DEFAULT false,
    "confortFondTeinte" BOOLEAN NOT NULL DEFAULT false,
    "confortAnimationsReduites" BOOLEAN NOT NULL DEFAULT false,
    "googleAgendaEmbed" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LienParentEleve" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "eleveId" TEXT NOT NULL,
    "lien" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LienParentEleve_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TokenReinitMdp" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "utilise" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TokenReinitMdp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "destinataireId" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lien" TEXT,
    "lu" BOOLEAN NOT NULL DEFAULT false,
    "type" "TypeNotification" NOT NULL DEFAULT 'GENERALE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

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

-- CreateTable
CREATE TABLE "LimiteAcces" (
    "cle" TEXT NOT NULL,
    "compteur" INTEGER NOT NULL DEFAULT 1,
    "expireA" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LimiteAcces_pkey" PRIMARY KEY ("cle")
);

-- CreateIndex
CREATE INDEX "AnneeScolaire_etablissementId_idx" ON "AnneeScolaire"("etablissementId");

-- CreateIndex
CREATE UNIQUE INDEX "AnneeScolaire_etablissementId_libelle_key" ON "AnneeScolaire"("etablissementId", "libelle");

-- CreateIndex
CREATE INDEX "Periode_anneeScolaireId_idx" ON "Periode"("anneeScolaireId");

-- CreateIndex
CREATE UNIQUE INDEX "Periode_anneeScolaireId_ordre_key" ON "Periode"("anneeScolaireId", "ordre");

-- CreateIndex
CREATE INDEX "Niveau_etablissementId_idx" ON "Niveau"("etablissementId");

-- CreateIndex
CREATE UNIQUE INDEX "Niveau_etablissementId_code_key" ON "Niveau"("etablissementId", "code");

-- CreateIndex
CREATE INDEX "Section_etablissementId_idx" ON "Section"("etablissementId");

-- CreateIndex
CREATE UNIQUE INDEX "Section_etablissementId_code_key" ON "Section"("etablissementId", "code");

-- CreateIndex
CREATE INDEX "Classe_etablissementId_idx" ON "Classe"("etablissementId");

-- CreateIndex
CREATE INDEX "Classe_niveauId_idx" ON "Classe"("niveauId");

-- CreateIndex
CREATE UNIQUE INDEX "Classe_anneeScolaireId_nom_key" ON "Classe"("anneeScolaireId", "nom");

-- CreateIndex
CREATE INDEX "Matiere_etablissementId_idx" ON "Matiere"("etablissementId");

-- CreateIndex
CREATE UNIQUE INDEX "Matiere_etablissementId_code_key" ON "Matiere"("etablissementId", "code");

-- CreateIndex
CREATE INDEX "Programme_etablissementId_idx" ON "Programme"("etablissementId");

-- CreateIndex
CREATE UNIQUE INDEX "Programme_niveauId_sectionId_matiereId_key" ON "Programme"("niveauId", "sectionId", "matiereId");

-- CreateIndex
CREATE INDEX "Enseignement_enseignantId_idx" ON "Enseignement"("enseignantId");

-- CreateIndex
CREATE INDEX "Enseignement_classeId_idx" ON "Enseignement"("classeId");

-- CreateIndex
CREATE UNIQUE INDEX "Enseignement_classeId_matiereId_enseignantId_key" ON "Enseignement"("classeId", "matiereId", "enseignantId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_identifiant_key" ON "User"("identifiant");

-- CreateIndex
CREATE INDEX "User_etablissementId_role_idx" ON "User"("etablissementId", "role");

-- CreateIndex
CREATE INDEX "User_classeId_idx" ON "User"("classeId");

-- CreateIndex
CREATE INDEX "LienParentEleve_eleveId_idx" ON "LienParentEleve"("eleveId");

-- CreateIndex
CREATE UNIQUE INDEX "LienParentEleve_parentId_eleveId_key" ON "LienParentEleve"("parentId", "eleveId");

-- CreateIndex
CREATE UNIQUE INDEX "TokenReinitMdp_token_key" ON "TokenReinitMdp"("token");

-- CreateIndex
CREATE INDEX "TokenReinitMdp_userId_idx" ON "TokenReinitMdp"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "PushSubscription_userId_idx" ON "PushSubscription"("userId");

-- CreateIndex
CREATE INDEX "Notification_destinataireId_idx" ON "Notification"("destinataireId");

-- CreateIndex
CREATE INDEX "PenseBete_userId_idx" ON "PenseBete"("userId");

-- CreateIndex
CREATE INDEX "LimiteAcces_expireA_idx" ON "LimiteAcces"("expireA");

-- AddForeignKey
ALTER TABLE "AnneeScolaire" ADD CONSTRAINT "AnneeScolaire_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Periode" ADD CONSTRAINT "Periode_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Niveau" ADD CONSTRAINT "Niveau_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Section" ADD CONSTRAINT "Section_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classe" ADD CONSTRAINT "Classe_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classe" ADD CONSTRAINT "Classe_anneeScolaireId_fkey" FOREIGN KEY ("anneeScolaireId") REFERENCES "AnneeScolaire"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classe" ADD CONSTRAINT "Classe_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Classe" ADD CONSTRAINT "Classe_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Matiere" ADD CONSTRAINT "Matiere_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programme" ADD CONSTRAINT "Programme_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programme" ADD CONSTRAINT "Programme_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programme" ADD CONSTRAINT "Programme_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Programme" ADD CONSTRAINT "Programme_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enseignement" ADD CONSTRAINT "Enseignement_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enseignement" ADD CONSTRAINT "Enseignement_matiereId_fkey" FOREIGN KEY ("matiereId") REFERENCES "Matiere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enseignement" ADD CONSTRAINT "Enseignement_enseignantId_fkey" FOREIGN KEY ("enseignantId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_classeId_fkey" FOREIGN KEY ("classeId") REFERENCES "Classe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LienParentEleve" ADD CONSTRAINT "LienParentEleve_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LienParentEleve" ADD CONSTRAINT "LienParentEleve_eleveId_fkey" FOREIGN KEY ("eleveId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TokenReinitMdp" ADD CONSTRAINT "TokenReinitMdp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_destinataireId_fkey" FOREIGN KEY ("destinataireId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PenseBete" ADD CONSTRAINT "PenseBete_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Sécurité au niveau des lignes : sans politique, l'API publique de Supabase
-- (clés anon et publishable) ne peut ni lire ni écrire ces tables. L'application
-- y accède par Prisma avec le rôle propriétaire, qui n'est pas concerné.
ALTER TABLE "Etablissement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AnneeScolaire" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Periode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Niveau" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Section" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Classe" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Matiere" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Programme" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Enseignement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LienParentEleve" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TokenReinitMdp" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PushSubscription" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PenseBete" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LimiteAcces" ENABLE ROW LEVEL SECURITY;
