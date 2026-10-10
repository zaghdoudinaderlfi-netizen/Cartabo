-- Leçons : le lien peut s'afficher dans la page de la leçon (cadre intégré).
ALTER TABLE "Lecon" ADD COLUMN "lienIntegre" BOOLEAN NOT NULL DEFAULT false;
