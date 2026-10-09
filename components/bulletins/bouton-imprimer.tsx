"use client";

export function BoutonImprimer({ libelle }: { libelle: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-secondary print:hidden">
      {libelle}
    </button>
  );
}
