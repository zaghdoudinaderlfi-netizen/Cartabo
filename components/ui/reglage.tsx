import type { LucideIcon } from "lucide-react";

const TONS = {
  emerald: { actif: "border-emerald-500/40 bg-emerald-500/10", icone: "bg-emerald-500/20 text-emerald-300" },
  cyan: { actif: "border-neon-cyan/40 bg-neon-cyan/10", icone: "bg-neon-cyan/20 text-neon-cyan" },
  violet: { actif: "border-neon-violet/40 bg-neon-violet/10", icone: "bg-neon-violet/20 text-neon-violet" },
  amber: { actif: "border-amber-500/40 bg-amber-500/10", icone: "bg-amber-500/20 text-amber-300" },
} as const;

export type TonReglage = keyof typeof TONS;

/**
 * Tuile de réglage : icône, intitulé, état en clair et interrupteur. Toute la
 * tuile est cliquable (grande cible), l'état actif est coloré, et un réglage
 * imposé par un autre (ex. copier-coller forcé par le corrigé) s'affiche
 * verrouillé avec son explication.
 */
export function Reglage({
  icone: Icone,
  titre,
  description,
  actif,
  onChange,
  disabled = false,
  ton = "emerald",
  aide,
}: {
  icone: LucideIcon;
  titre: string;
  description: string;
  actif: boolean;
  onChange: () => void;
  disabled?: boolean;
  ton?: TonReglage;
  aide?: string;
}) {
  const t = TONS[ton];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      onClick={onChange}
      disabled={disabled}
      title={aide}
      className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-start transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan disabled:cursor-not-allowed disabled:opacity-60 ${
        actif ? t.actif : "border-space-border bg-space-surface2/40 hover:bg-space-surface2/80"
      }`}
    >
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
          actif ? t.icone : "bg-space-border/50 text-ink-muted"
        }`}
      >
        <Icone className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-tight text-ink-primary">{titre}</span>
        <span className="block truncate text-xs text-ink-muted">{description}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          actif ? "bg-gradient-to-r from-neon-blue to-neon-violet" : "bg-space-border"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            actif ? "translate-x-4 rtl:-translate-x-4" : "translate-x-0.5 rtl:-translate-x-0.5"
          }`}
        />
      </span>
    </button>
  );
}
