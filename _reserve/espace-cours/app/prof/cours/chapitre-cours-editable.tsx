"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { changerChapitreCoursAction } from "./actions";

/**
 * Badge « Ch. N » d'une carte de cours : un clic permet de taper un autre
 * numéro, et le cours part dans ce chapitre dès la validation (la page est
 * revalidée, donc il réapparaît sous le bon bandeau). Champ vide = sans
 * chapitre.
 */
export function ChapitreCoursEditable({ coursId, chapitre }: { coursId: string; chapitre: number | null }) {
  const [enEdition, setEnEdition] = useState(false);
  const [valeur, setValeur] = useState(chapitre?.toString() ?? "");
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const { addToast } = useToast();

  useEffect(() => {
    if (enEdition) inputRef.current?.select();
  }, [enEdition]);

  function valider() {
    setEnEdition(false);
    const texte = valeur.trim();
    const nouveau = texte === "" ? null : parseInt(texte, 10);
    if (nouveau !== null && (!Number.isInteger(nouveau) || nouveau < 1)) return;
    if (nouveau === chapitre) return;

    startTransition(async () => {
      const res = await changerChapitreCoursAction(coursId, nouveau);
      if (!res.ok) addToast({ type: "error", message: res.erreur ?? "Erreur inconnue." });
    });
  }

  if (enEdition) {
    return (
      <input
        ref={inputRef}
        type="number"
        min={1}
        aria-label="Chapitre du cours (vide = sans chapitre)"
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        onBlur={valider}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            valider();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setEnEdition(false);
          }
        }}
        className="w-16 rounded-full bg-space-surface2 px-2 py-0.5 text-center text-xs text-ink-primary ring-1 ring-neon-cyan focus:outline-none"
      />
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        setValeur(chapitre?.toString() ?? "");
        setEnEdition(true);
      }}
      title="Cliquer pour changer le chapitre de ce cours"
      className="badge bg-neon-violet/15 px-2 text-neon-violet ring-1 ring-neon-violet/30 transition hover:ring-neon-cyan/60 disabled:opacity-50"
    >
      {chapitre !== null ? `Ch. ${chapitre}` : "Sans ch."}
    </button>
  );
}
