"use client";

import "./globals.css";
import { EcranErreur } from "@/components/ecran-erreur";

/** Dernier filet : une erreur dans la mise en page elle-même (menu, notifications). */
export default function ErreurGlobale({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="fr">
      <body className="bg-space-bg">
        <EcranErreur error={error} reset={reset} />
      </body>
    </html>
  );
}
