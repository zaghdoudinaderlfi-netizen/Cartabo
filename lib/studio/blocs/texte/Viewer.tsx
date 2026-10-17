import type { ReactNode } from "react";
import type { ViewerProps } from "../types";
import type { NoeudTexte, PropsTexte } from "./schema";

/** Rend un nœud du document, sans jamais injecter de HTML : seuls les nœuds et marques du schéma existent. */
function rendre(n: NoeudTexte, cle: number): ReactNode {
  const enfants = (n.content ?? []).map(rendre);
  switch (n.type) {
    case "paragraph":
      return <p key={cle} className="min-h-[1.5em]">{enfants}</p>;
    case "bulletList":
      return <ul key={cle} className="list-disc ps-6">{enfants}</ul>;
    case "orderedList":
      return <ol key={cle} className="list-decimal ps-6">{enfants}</ol>;
    case "listItem":
      return <li key={cle}>{enfants}</li>;
    case "hardBreak":
      return <br key={cle} />;
    case "text": {
      let contenu: ReactNode = n.text ?? "";
      for (const m of n.marks ?? []) {
        if (m.type === "bold") contenu = <strong>{contenu}</strong>;
        if (m.type === "italic") contenu = <em>{contenu}</em>;
        if (m.type === "underline") contenu = <u>{contenu}</u>;
        if (m.type === "strike") contenu = <s>{contenu}</s>;
        if (m.type === "link" && typeof m.attrs?.href === "string" && /^https?:\/\//.test(m.attrs.href))
          contenu = <a href={m.attrs.href} target="_blank" rel="noopener noreferrer" className="text-vert underline">{contenu}</a>;
      }
      return <span key={cle}>{contenu}</span>;
    }
  }
}

export function Viewer({ props }: ViewerProps<PropsTexte>) {
  return <div className="flex flex-col gap-2 text-base leading-relaxed text-ink-primary" dir="auto">{(props.doc.content ?? []).map(rendre)}</div>;
}
