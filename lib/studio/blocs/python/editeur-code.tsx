"use client";

import { useEffect, useRef } from "react";

/**
 * Éditeur de code Python (CodeMirror 6, licence MIT), chargé à la demande :
 * ses modules ne pèsent que sur les pages qui ont un bloc Python. Toujours de
 * gauche à droite, même dans un cours en arabe.
 */
export function EditeurCode({ valeur, onChange, lectureSeule, libelle, lignesMin = 6 }: { valeur: string; onChange?: (v: string) => void; lectureSeule?: boolean; libelle: string; lignesMin?: number }) {
  const hote = useRef<HTMLDivElement>(null);
  const vue = useRef<import("@codemirror/view").EditorView | null>(null);
  const rappel = useRef(onChange);
  rappel.current = onChange;

  useEffect(() => {
    let detruit = false;
    void (async () => {
      const [{ basicSetup }, { EditorView }, { EditorState }, { python }, { indentUnit }] = await Promise.all([import("codemirror"), import("@codemirror/view"), import("@codemirror/state"), import("@codemirror/lang-python"), import("@codemirror/language")]);
      if (detruit || !hote.current) return;
      vue.current = new EditorView({
        parent: hote.current,
        state: EditorState.create({
          doc: valeur,
          extensions: [
            basicSetup,
            python(),
            indentUnit.of("    "),
            EditorState.readOnly.of(!!lectureSeule),
            EditorView.contentAttributes.of({ "aria-label": libelle }),
            EditorView.updateListener.of((u) => {
              if (u.docChanged) rappel.current?.(u.state.doc.toString());
            }),
            EditorView.theme({ "&": { fontSize: "15px" }, ".cm-content": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", minHeight: `${lignesMin * 1.45}em` }, ".cm-scroller": { maxHeight: "60vh" } }),
          ],
        }),
      });
    })();
    return () => {
      detruit = true;
      vue.current?.destroy();
      vue.current = null;
    };
    // L'éditeur se crée une fois ; les changements de `valeur` venus d'ailleurs passent par l'effet suivant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lectureSeule]);

  // Valeur remplacée de l'extérieur (Réinitialiser, copie locale reprise).
  useEffect(() => {
    const v = vue.current;
    if (v && v.state.doc.toString() !== valeur) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: valeur } });
  }, [valeur]);

  return <div ref={hote} dir="ltr" className="overflow-hidden rounded-xl border border-space-border bg-white text-left text-encre" />;
}
