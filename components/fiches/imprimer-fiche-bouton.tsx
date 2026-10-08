"use client";

import { Download } from "lucide-react";

/**
 * Imprime la fiche (l'élève choisit « Enregistrer en PDF » comme
 * destination). Seule la zone `.zone-impression` sort sur le papier, voir
 * app/globals.css. Le thème sombre est retiré le temps de l'impression :
 * du texte clair sur une feuille blanche serait illisible.
 */
export function ImprimerFicheBouton() {
  function imprimer() {
    const racine = document.documentElement;
    const sombre = racine.classList.contains("dark");
    racine.classList.remove("dark");
    racine.classList.add("impression-fiche");
    window.addEventListener(
      "afterprint",
      () => {
        racine.classList.remove("impression-fiche");
        if (sombre) racine.classList.add("dark");
      },
      { once: true }
    );
    window.print();
  }

  return (
    <button type="button" onClick={imprimer} className="btn-secondary w-fit print:hidden">
      <Download className="h-4 w-4" />
      Télécharger (PDF)
    </button>
  );
}
