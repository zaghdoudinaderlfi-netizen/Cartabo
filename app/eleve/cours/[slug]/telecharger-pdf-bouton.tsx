import { Download } from "lucide-react";

/**
 * Ouvre la version imprimable du cours dans un nouvel onglet, qui lance
 * elle-même la boîte de dialogue d'impression du navigateur (voir
 * injecterStylesImpression) — l'élève choisit "Enregistrer en PDF" comme
 * destination. Alternative sans coût ni risque de timeout serverless à une
 * génération PDF côté serveur (voir la discussion dans
 * app/api/cours/[id]/telecharger-html/route.ts : le plan Vercel Hobby limite
 * les fonctions à 10s, insuffisant pour Puppeteer).
 */
export function TelechargerPdfBouton({ coursId }: { coursId: string }) {
  return (
    <a
      href={`/api/cours/${coursId}/telecharger-html?apercu=1`}
      target="_blank"
      rel="noopener"
      className="btn-secondary w-fit"
    >
      <Download className="h-4 w-4" />
      Télécharger (PDF)
    </a>
  );
}
