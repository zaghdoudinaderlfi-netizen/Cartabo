"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ClipboardCheck, GraduationCap, NotebookPen, Shapes, type LucideIcon } from "lucide-react";

export type ActionCreneau = { cle: "appel" | "cahier" | "notes" | "matiere"; libelle: string; href: string };

const ICONES: Record<ActionCreneau["cle"], LucideIcon> = { appel: ClipboardCheck, cahier: NotebookPen, notes: GraduationCap, matiere: Shapes };
const MARGE = 8;

/**
 * Un cours de l'emploi du temps, cliquable : le clic ouvre, sur place, le menu
 * de ce qu'on peut faire pour ce cours. La page ne change qu'au choix d'une
 * action. Le menu se pose à côté de la case, du côté où il y a de la place.
 */
export function MenuCreneau({ titre, actions, className, children }: { titre: string; actions: ActionCreneau[]; className: string; children: React.ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!ouvert || !bouton.current || !menu.current) return;
    const c = bouton.current.getBoundingClientRect();
    const m = menu.current.getBoundingClientRect();
    const versLaFin = document.documentElement.dir === "rtl" ? c.left - MARGE - m.width : c.right + MARGE;
    const versLeDebut = document.documentElement.dir === "rtl" ? c.right + MARGE : c.left - MARGE - m.width;
    const tient = (x: number) => x >= MARGE && x + m.width <= window.innerWidth - MARGE;
    // À côté de la case si possible ; sinon dessous, calé dans l'écran.
    const aCote = tient(versLaFin) ? versLaFin : tient(versLeDebut) ? versLeDebut : null;
    const left = aCote ?? Math.max(MARGE, Math.min(c.left, window.innerWidth - MARGE - m.width));
    const haut = aCote === null ? c.bottom + MARGE : c.top;
    setPosition({ left, top: Math.max(MARGE, Math.min(haut, window.innerHeight - MARGE - m.height)) });
    menu.current.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
  }, [ouvert]);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = () => setOuvert(false);
    const dehors = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !bouton.current?.contains(e.target as Node)) fermer();
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      fermer();
      bouton.current?.focus();
    };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", touche);
    window.addEventListener("scroll", fermer, true);
    window.addEventListener("resize", fermer);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", touche);
      window.removeEventListener("scroll", fermer, true);
      window.removeEventListener("resize", fermer);
    };
  }, [ouvert]);

  return (
    <>
      <button
        ref={bouton}
        type="button"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        onClick={() => {
          setPosition(null);
          setOuvert((o) => !o);
        }}
        className={`${className} w-full cursor-pointer transition-[filter,box-shadow] duration-150 hover:brightness-95 ${ouvert ? "ring-2 ring-inset ring-vert" : ""}`}
      >
        {children}
      </button>
      {ouvert &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label={titre}
            style={{ top: position?.top ?? 0, left: position?.left ?? 0, visibility: position ? "visible" : "hidden" }}
            className="fixed z-50 w-64 max-w-[calc(100vw-1rem)] rounded-xl border border-space-border bg-space-surface p-1.5 shadow-flottante"
          >
            <p className="truncate px-2.5 pb-1.5 pt-1 text-xs font-bold text-ink-secondary" dir="auto">{titre}</p>
            {actions.map((a) => {
              const Icone = ICONES[a.cle];
              return (
                <Link key={a.cle} href={a.href} role="menuitem" className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-primary hover:bg-sauge focus-visible:bg-sauge focus-visible:outline-none">
                  <Icone className="h-4 w-4 shrink-0 text-vert" strokeWidth={1.75} aria-hidden />
                  {a.libelle}
                </Link>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
