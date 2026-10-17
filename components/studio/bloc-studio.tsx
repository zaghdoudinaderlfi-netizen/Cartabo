"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { COMPOSANTS } from "@/lib/studio/blocs/composants";
import type { BlocCours } from "@/lib/studio/types";

/**
 * Un bloc dans la page du studio : poignée pour le glisser (au doigt, à la
 * souris, ou au clavier : Espace puis flèches), son éditeur, et ses boutons
 * (monter, descendre, dupliquer, supprimer, ajouter dessous).
 */
export function BlocStudio({ bloc, nom, langue, selectionne, premier, dernier, autoFocus, onSelect, onChange, onMonter, onDescendre, onDupliquer, onSupprimer, onAjouterApres, onSlash }: {
  bloc: BlocCours;
  nom: string;
  langue: "fr" | "ar";
  selectionne: boolean;
  premier: boolean;
  dernier: boolean;
  autoFocus: boolean;
  onSelect: () => void;
  onChange: (props: Record<string, unknown>) => void;
  onMonter: () => void;
  onDescendre: () => void;
  onDupliquer: () => void;
  onSupprimer: () => void;
  onAjouterApres: () => void;
  onSlash: () => void;
}) {
  const t = useTranslations("studio.bloc");
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: bloc.id });
  const composants = COMPOSANTS[bloc.type];
  const bouton = "flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge hover:text-vert disabled:opacity-30 lg:h-9 lg:w-9";

  return (
    <section
      ref={setNodeRef}
      id={`bloc-${bloc.id}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onFocusCapture={onSelect}
      onClick={onSelect}
      aria-label={nom}
      className={`group relative rounded-2xl border bg-space-surface p-3 ps-12 transition-shadow ${selectionne ? "border-vert shadow-flottante" : "border-transparent hover:border-space-border"} ${isDragging ? "z-20 opacity-80" : ""}`}
    >
      <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={t("deplacer", { nom })} className={`${bouton} absolute start-1 top-2 cursor-grab touch-none active:cursor-grabbing`}>
        <GripVertical className="h-5 w-5" aria-hidden />
      </button>
      {composants ? <composants.Editor props={bloc.props} onChange={onChange} langue={langue} onSlash={onSlash} autoFocus={autoFocus} /> : <p className="text-sm text-erreur-texte">{t("inconnu", { type: bloc.type })}</p>}
      <div className={`mt-2 flex flex-wrap items-center gap-0.5 ${selectionne ? "" : "lg:invisible lg:group-hover:visible lg:group-focus-within:visible"}`}>
        <button type="button" onClick={onMonter} disabled={premier} aria-label={t("monter")} title={t("monter")} className={bouton}><ArrowUp className="h-4 w-4" aria-hidden /></button>
        <button type="button" onClick={onDescendre} disabled={dernier} aria-label={t("descendre")} title={t("descendre")} className={bouton}><ArrowDown className="h-4 w-4" aria-hidden /></button>
        <button type="button" onClick={onDupliquer} aria-label={t("dupliquer")} title={t("dupliquer")} className={bouton}><Copy className="h-4 w-4" aria-hidden /></button>
        <button type="button" onClick={onSupprimer} aria-label={t("supprimer")} title={t("supprimer")} className={`${bouton} hover:!text-erreur-texte`}><Trash2 className="h-4 w-4" aria-hidden /></button>
        <button type="button" onClick={onAjouterApres} className="ms-auto flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-vert hover:bg-sauge lg:min-h-9">
          <Plus className="h-4 w-4" aria-hidden />
          {t("ajouterDessous")}
        </button>
      </div>
    </section>
  );
}
