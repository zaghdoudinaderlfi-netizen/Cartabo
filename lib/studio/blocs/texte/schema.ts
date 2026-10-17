import { z } from "zod";

// Document TipTap restreint : paragraphes, listes, retours à la ligne, texte
// en gras, italique, souligné, barré, et liens http(s). Tout autre nœud ou
// marque est refusé : l'affichage (Viewer.tsx) ne sait rendre que ceux-là.
export const NOEUDS = ["paragraph", "bulletList", "orderedList", "listItem", "hardBreak", "text"] as const;
export const MARQUES = ["bold", "italic", "underline", "strike", "link"] as const;

const marque = z.object({
  type: z.enum(MARQUES),
  attrs: z.object({ href: z.string().max(2000).regex(/^https?:\/\//).optional() }).passthrough().optional(),
});

export type NoeudTexte = { type: (typeof NOEUDS)[number]; text?: string; marks?: z.infer<typeof marque>[]; content?: NoeudTexte[]; attrs?: Record<string, unknown> };

const noeud: z.ZodType<NoeudTexte> = z.lazy(() =>
  z.object({
    type: z.enum(NOEUDS),
    text: z.string().max(20000).optional(),
    marks: z.array(marque).max(10).optional(),
    content: z.array(noeud).max(500).optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
  })
);

export const schema = z.object({
  doc: z.object({ type: z.literal("doc"), content: z.array(noeud).max(500).optional() }),
});
export type PropsTexte = z.infer<typeof schema>;

export const defaut = (): PropsTexte => ({ doc: { type: "doc", content: [{ type: "paragraph" }] } });

/** Le document n'a aucun texte (un bloc tout juste ajouté). */
export function estVide(doc: PropsTexte["doc"]): boolean {
  const texte = (n: NoeudTexte): string => (n.text ?? "") + (n.content ?? []).map(texte).join("");
  return (doc.content ?? []).map(texte).join("").trim() === "";
}
