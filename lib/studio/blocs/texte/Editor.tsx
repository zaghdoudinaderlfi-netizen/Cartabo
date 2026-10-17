"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, List, ListOrdered, Underline } from "lucide-react";
import type { EditorProps } from "../types";
import { estVide, type PropsTexte } from "./schema";

/**
 * Texte riche (TipTap) : paragraphes, listes, gras, italique, souligné, liens.
 * « / » dans un bloc vide ouvre le menu d'insertion du studio.
 */
export function Editor({ props, onChange, onSlash, autoFocus }: EditorProps<PropsTexte>) {
  const t = useTranslations("studio.blocs.texte");
  const editeur = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: false, codeBlock: false, code: false, blockquote: false, horizontalRule: false, link: { openOnClick: false, protocols: ["http", "https"] } })],
    content: props.doc,
    autofocus: autoFocus ? "end" : false,
    editorProps: {
      attributes: { class: "prose-studio min-h-[3rem] outline-none", "aria-label": t("nom"), dir: "auto" },
      handleKeyDown: (vue, evenement) => {
        if (evenement.key === "/" && onSlash && vue.state.doc.textContent.trim() === "") {
          onSlash();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => onChange({ doc: editor.getJSON() as PropsTexte["doc"] }),
  });

  // Contenu remplacé de l'extérieur (copie locale reprise) : l'éditeur suit.
  useEffect(() => {
    if (editeur && JSON.stringify(editeur.getJSON()) !== JSON.stringify(props.doc)) editeur.commands.setContent(props.doc, { emitUpdate: false });
  }, [editeur, props.doc]);

  const bouton = (actif: boolean, libelle: string, action: () => void, Icone: typeof Bold) => (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={action} aria-pressed={actif} aria-label={libelle} title={libelle} className={`flex h-9 w-9 items-center justify-center rounded-md ${actif ? "bg-sauge text-vert" : "text-ink-secondary hover:bg-sauge/60"}`}>
      <Icone className="h-4 w-4" aria-hidden />
    </button>
  );

  return (
    <div className="flex flex-col gap-1">
      {editeur && (
        <div role="toolbar" aria-label={t("barre")} className="flex flex-wrap gap-0.5">
          {bouton(editeur.isActive("bold"), t("gras"), () => editeur.chain().focus().toggleBold().run(), Bold)}
          {bouton(editeur.isActive("italic"), t("italique"), () => editeur.chain().focus().toggleItalic().run(), Italic)}
          {bouton(editeur.isActive("underline"), t("souligne"), () => editeur.chain().focus().toggleUnderline().run(), Underline)}
          {bouton(editeur.isActive("bulletList"), t("liste"), () => editeur.chain().focus().toggleBulletList().run(), List)}
          {bouton(editeur.isActive("orderedList"), t("listeNumerotee"), () => editeur.chain().focus().toggleOrderedList().run(), ListOrdered)}
        </div>
      )}
      <div className="relative">
        <EditorContent editor={editeur} />
        {estVide(props.doc) && <p aria-hidden className="pointer-events-none absolute inset-x-0 top-0 text-ink-muted/70">{t("exemple")}</p>}
      </div>
    </div>
  );
}
