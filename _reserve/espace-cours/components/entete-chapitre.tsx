import type { ReactNode } from "react";

/**
 * Bandeau de chapitre : bien plus visible qu'un petit titre grisé, pour que
 * les élèves repèrent d'un coup d'œil où commence chaque chapitre. Couleurs
 * du site (dégradé neon-blue → neon-violet) ; les cours sans chapitre
 * reçoivent une variante neutre.
 *
 * `poignee` et `numeroEditable` servent à la liste prof (voir
 * ChapitresTriables) : une poignée de glisser-déposer avant le numéro, et un
 * numéro modifiable à la place de la pastille fixe.
 */
export function EnteteChapitre({
  numero,
  libelleSans = "Autres cours",
  nombre,
  unite = "cours",
  unitePluriel,
  poignee,
  numeroEditable,
}: {
  numero: number | null;
  libelleSans?: string;
  nombre?: number;
  unite?: string;
  unitePluriel?: string;
  poignee?: ReactNode;
  numeroEditable?: ReactNode;
}) {
  const avecNumero = numero !== null;
  return (
    <div
      className={`mb-4 flex items-center gap-3 rounded-xl border px-4 py-3 ${
        avecNumero
          ? "border-neon-violet/30 bg-gradient-to-r from-neon-blue/15 via-neon-violet/10 to-transparent"
          : "border-space-border bg-space-surface2/50"
      }`}
    >
      {poignee}
      {numeroEditable ?? (
        <span
          aria-hidden="true"
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg font-heading text-lg font-extrabold ${
            avecNumero
              ? "bg-gradient-to-br from-neon-blue to-neon-violet text-accent-fg shadow-glow-soft"
              : "bg-space-border/60 text-ink-muted"
          }`}
        >
          {avecNumero ? numero : "•"}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="font-heading text-lg font-bold leading-tight text-ink-primary">
          {avecNumero ? `Chapitre ${numero}` : libelleSans}
        </h2>
        {nombre !== undefined && (
          <p className="text-xs text-ink-muted">
            {nombre} {nombre > 1 ? (unitePluriel ?? (unite === "cours" ? "cours" : `${unite}s`)) : unite}
          </p>
        )}
      </div>
    </div>
  );
}
