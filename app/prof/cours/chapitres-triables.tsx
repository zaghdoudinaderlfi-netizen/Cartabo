"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { GripVertical } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { EnteteChapitre } from "@/components/entete-chapitre";
import { reordonnerChapitresAction } from "./actions";

export type ChapitreTriable = { numero: number; nombre: number; contenu: ReactNode };

/**
 * Chapitres réordonnables de la liste prof, pour une matière.
 *
 * Deux façons de déplacer un chapitre :
 *  - attraper la poignée de son bandeau et le déposer sur un autre chapitre
 *    (ou flèches haut/bas au clavier sur la poignée) ;
 *  - cliquer sur son numéro et en taper un autre : « 2 » sur le chapitre 7
 *    le place en 2e position, les chapitres 2 à 6 deviennent 3 à 7.
 *
 * Les numéros suivent toujours la position : le chapitre en i-ème position
 * prend le i-ème numéro existant. Le nouvel ordre s'affiche tout de suite,
 * puis reordonnerChapitresAction renumérote cours, quiz et titres en base.
 */
export function ChapitresTriables({
  matiere,
  chapitres,
}: {
  matiere: string;
  chapitres: ChapitreTriable[];
}) {
  const [ordre, setOrdre] = useState(chapitres);
  const [attrape, setAttrape] = useState<number | null>(null);
  const [survole, setSurvole] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const { addToast } = useToast();
  const sectionsRef = useRef(new Map<number, HTMLElement>());

  // Après la renumérotation, le serveur renvoie les chapitres sous leurs
  // nouveaux numéros : on reprend alors sa version (titres mis à jour).
  const signatureRecue = chapitres.map((c) => `${c.numero}:${c.nombre}`).join(",");
  const [signatureConnue, setSignatureConnue] = useState(signatureRecue);
  if (signatureRecue !== signatureConnue) {
    setSignatureConnue(signatureRecue);
    setOrdre(chapitres);
  }

  const numerosTries = chapitres.map((c) => c.numero).sort((a, b) => a - b);

  function deplacer(depuis: number, vers: number) {
    if (vers < 0 || vers >= ordre.length || depuis === vers) return;
    const precedent = ordre;
    const suivant = [...ordre];
    const [pris] = suivant.splice(depuis, 1);
    suivant.splice(vers, 0, pris);
    setOrdre(suivant);
    startTransition(async () => {
      const res = await reordonnerChapitresAction(
        matiere,
        suivant.map((c) => c.numero),
      );
      if (!res.ok) {
        setOrdre(precedent);
        addToast({ type: "error", message: res.erreur ?? "Erreur inconnue." });
      }
    });
  }

  // Position qui donnera au chapitre le numéro demandé (ou la plus proche).
  function positionPourNumero(cible: number) {
    const pos = numerosTries.filter((n) => n < cible).length;
    return Math.min(pos, ordre.length - 1);
  }

  return (
    <>
      {ordre.map((chapitre, index) => (
        <section
          key={chapitre.numero}
          ref={(el) => {
            if (el) sectionsRef.current.set(chapitre.numero, el);
            else sectionsRef.current.delete(chapitre.numero);
          }}
          onDragOver={(e) => {
            if (attrape === null || attrape === chapitre.numero) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setSurvole(chapitre.numero);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
            setSurvole((n) => (n === chapitre.numero ? null : n));
          }}
          onDrop={(e) => {
            if (attrape === null) return;
            e.preventDefault();
            setSurvole(null);
            const depuis = ordre.findIndex((c) => c.numero === attrape);
            if (depuis !== -1) deplacer(depuis, index);
            setAttrape(null);
          }}
          className={`rounded-2xl transition ${
            attrape === chapitre.numero
              ? "opacity-50"
              : survole === chapitre.numero
                ? "ring-2 ring-neon-cyan/60 ring-offset-4 ring-offset-space-surface"
                : ""
          }`}
        >
          <EnteteChapitre
            numero={numerosTries[index]}
            nombre={chapitre.nombre}
            poignee={
              <span
                role="button"
                tabIndex={0}
                draggable
                aria-label={`Déplacer le chapitre ${numerosTries[index]} — flèches haut et bas pour changer l'ordre.`}
                title="Glisser pour déplacer le chapitre (ou flèches haut/bas)"
                onDragStart={(e) => {
                  setAttrape(chapitre.numero);
                  e.dataTransfer.effectAllowed = "move";
                  // Firefox n'amorce pas le glisser sans données transférées.
                  e.dataTransfer.setData("text/plain", `chapitre-${chapitre.numero}`);
                  const section = sectionsRef.current.get(chapitre.numero);
                  if (section) e.dataTransfer.setDragImage(section, 24, 24);
                }}
                onDragEnd={() => {
                  setAttrape(null);
                  setSurvole(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    deplacer(index, index - 1);
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    deplacer(index, index + 1);
                  }
                }}
                className="shrink-0 cursor-grab rounded-md p-1 text-ink-muted hover:bg-space-border/50 hover:text-ink-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan active:cursor-grabbing"
              >
                <GripVertical className="h-5 w-5" />
              </span>
            }
            numeroEditable={
              <NumeroChapitreEditable
                numero={numerosTries[index]}
                onValider={(cible) => deplacer(index, positionPourNumero(cible))}
              />
            }
          />
          {chapitre.contenu}
        </section>
      ))}
    </>
  );
}

function NumeroChapitreEditable({
  numero,
  onValider,
}: {
  numero: number;
  onValider: (cible: number) => void;
}) {
  const [enEdition, setEnEdition] = useState(false);
  const [valeur, setValeur] = useState(String(numero));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (enEdition) inputRef.current?.select();
  }, [enEdition]);

  function valider() {
    setEnEdition(false);
    const cible = parseInt(valeur, 10);
    if (Number.isInteger(cible) && cible > 0 && cible !== numero) onValider(cible);
  }

  const style =
    "grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-neon-blue to-neon-violet font-heading text-lg font-extrabold text-accent-fg shadow-glow-soft";

  if (enEdition) {
    return (
      <input
        ref={inputRef}
        type="number"
        min={1}
        aria-label="Nouveau numéro du chapitre"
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
        className={`${style} text-center [appearance:textfield] focus:outline-none focus:ring-2 focus:ring-neon-cyan [&::-webkit-inner-spin-button]:appearance-none`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setValeur(String(numero));
        setEnEdition(true);
      }}
      title="Cliquer pour changer le numéro du chapitre"
      aria-label={`Chapitre ${numero} — cliquer pour changer son numéro`}
      className={`${style} transition hover:ring-2 hover:ring-neon-cyan/60`}
    >
      {numero}
    </button>
  );
}
