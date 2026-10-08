-- AlterTable
ALTER TABLE "Classe" ADD COLUMN     "codeExpireLe" TIMESTAMP(3),
ADD COLUMN     "inscriptionsOuvertes" BOOLEAN NOT NULL DEFAULT true;

-- Régénère le code des vraies classes au nouveau format XXX-XXX-XX (alphabet
-- sans 0/O/1/I/L). Les classes démo (estDemo) gardent leur code fixe.
DO $$
DECLARE
  c RECORD;
  alphabet CONSTANT text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  nouveau text;
  i int;
BEGIN
  FOR c IN SELECT "id" FROM "Classe" WHERE "estDemo" = false LOOP
    LOOP
      nouveau := '';
      FOR i IN 1..8 LOOP
        nouveau := nouveau || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
        IF i = 3 OR i = 6 THEN nouveau := nouveau || '-'; END IF;
      END LOOP;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM "Classe" WHERE "codeInscription" = nouveau);
    END LOOP;
    UPDATE "Classe" SET "codeInscription" = nouveau WHERE "id" = c."id";
  END LOOP;
END $$;
