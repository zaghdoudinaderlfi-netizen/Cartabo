"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, RotateCw, Shuffle } from "lucide-react";
import type { Flashcard } from "@/lib/fiches-revision";
import { TexteRiche } from "@/components/fiches/texte-riche";
import { couleurNotion } from "@/components/fiches/palette";

// Même mécanique de carte retournée que la révision libre des quiz
// (app/eleve/quiz/[id]/flashcards), mais sur des cartes statiques.
export function FlashcardsFiche({ cartes }: { cartes: Flashcard[] }) {
  const [ordre, setOrdre] = useState(() => cartes.map((_, i) => i));
  const [index, setIndex] = useState(0);
  const [retournee, setRetournee] = useState(false);

  const carte = cartes[ordre[index]];
  if (!carte) return null;
  // Chaque carte garde sa couleur, même mélangée : couleur liée à la carte, pas à la position.
  const couleur = couleurNotion(ordre[index]);

  function aller(delta: number) {
    setRetournee(false);
    setIndex((i) => Math.min(Math.max(i + delta, 0), cartes.length - 1));
  }

  function melanger() {
    const copie = cartes.map((_, i) => i);
    for (let i = copie.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copie[i], copie[j]] = [copie[j], copie[i]];
    }
    setOrdre(copie);
    setIndex(0);
    setRetournee(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-sm text-ink-secondary">
        <span className="flex items-center gap-2">
          Carte {index + 1} / {cartes.length}
          <span className="hidden gap-1 sm:flex" aria-hidden="true">
            {ordre.map((c, i) => (
              <span
                key={c}
                className={`h-1.5 w-1.5 rounded-full ${i === index ? "bg-ink-primary" : i < index ? "bg-emerald-500" : "bg-space-border"}`}
              />
            ))}
          </span>
        </span>
        <button type="button" onClick={melanger} className="btn-ghost px-2 py-1">
          <Shuffle className="h-4 w-4" />
          Mélanger
        </button>
      </div>

      <div style={{ perspective: "1200px" }}>
        <button
          type="button"
          onClick={() => setRetournee((r) => !r)}
          aria-label={retournee ? "Revoir la question" : "Voir la réponse"}
          className="relative h-60 w-full text-center transition-transform duration-500 sm:h-64"
          style={{
            transformStyle: "preserve-3d",
            transform: retournee ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 bg-gradient-to-br p-6 ${couleur.carte}`}
            style={{ backfaceVisibility: "hidden" }}
          >
            <span className={`text-xs font-bold uppercase tracking-wider ${couleur.titre}`}>❓ Question</span>
            <p className="text-lg font-semibold text-ink-primary">
              <TexteRiche texte={carte.question} surligne={couleur.surligne} />
            </p>
            <span className="mt-1 text-xs text-ink-muted">Touche la carte pour voir la réponse</span>
          </div>
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-emerald-500/50 bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 p-6"
            style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          >
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">✅ Réponse</span>
            <p className="text-lg text-ink-primary">
              <TexteRiche texte={carte.reponse} surligne="bg-emerald-500/20" />
            </p>
          </div>
        </button>
      </div>

      <div className="flex items-center justify-center gap-2">
        <button type="button" onClick={() => aller(-1)} disabled={index === 0} className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Précédente</span>
        </button>
        <button type="button" onClick={() => setRetournee((r) => !r)} className="btn-primary">
          <RotateCw className="h-4 w-4" />
          Retourner
        </button>
        <button
          type="button"
          onClick={() => aller(1)}
          disabled={index === cartes.length - 1}
          className="btn-secondary"
        >
          <span className="hidden sm:inline">Suivante</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
