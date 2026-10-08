import { Fragment } from "react";

/**
 * Mini-rendu des textes des fiches : `code` en police mono, **gras** surligné
 * (couleur de la notion via `surligne`, effet « stabilo » pour la mémoire).
 * Volontairement limité à ces deux marques : le contenu est écrit à la main
 * dans lib/fiches-revision/.
 */
export function TexteRiche({ texte, surligne }: { texte: string; surligne?: string }) {
  const morceaux = texte.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <>
      {morceaux.map((m, i) => {
        if (m.startsWith("`") && m.endsWith("`") && m.length > 1) {
          return (
            <code
              key={i}
              className="rounded bg-space-surface2 px-1.5 py-0.5 font-mono text-[0.9em] text-ink-primary ring-1 ring-space-border"
            >
              {m.slice(1, -1)}
            </code>
          );
        }
        if (m.startsWith("**") && m.endsWith("**") && m.length > 3) {
          return (
            <strong
              key={i}
              className={`rounded px-1 font-semibold text-ink-primary [box-decoration-break:clone] ${surligne ?? "bg-yellow-400/20"}`}
            >
              {m.slice(2, -2)}
            </strong>
          );
        }
        return <Fragment key={i}>{m}</Fragment>;
      })}
    </>
  );
}
