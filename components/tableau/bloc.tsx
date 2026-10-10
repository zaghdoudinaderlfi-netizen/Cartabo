import type { LucideIcon } from "lucide-react";

// Couleur du module : l'icône sur sa pastille (docs/design-cartabo.md, 2.4).
export const PASTILLES = {
  notes: "bg-mod-notes-fond text-mod-notes",
  absences: "bg-mod-absences-fond text-mod-absences",
  cahier: "bg-mod-cahier-fond text-mod-cahier",
  cours: "bg-mod-cours-fond text-mod-cours",
  messages: "bg-mod-messages-fond text-mod-messages",
  reglages: "bg-mod-reglages-fond text-mod-reglages",
  quiz: "bg-mod-quiz-fond text-mod-quiz",
  liens: "bg-mod-liens-fond text-mod-liens",
} as const;

/** Bloc d'un tableau de bord : une carte, son icône de module et son titre. */
export function Bloc({
  titre,
  icone: Icone,
  module,
  className = "",
  children,
}: {
  titre: string;
  icone: LucideIcon;
  module: keyof typeof PASTILLES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`card animate-fade-in-up flex flex-col p-5 ${className}`}>
      <h2 className="section-title mb-4 flex items-center gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${PASTILLES[module]}`}>
          <Icone className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        </span>
        {titre}
      </h2>
      {children}
    </section>
  );
}

/** Un chiffre et son libellé, dans un bloc. */
export function Chiffre({ valeur, libelle, alerte = false }: { valeur: number; libelle: string; alerte?: boolean }) {
  return (
    <div className="rounded-lg border border-space-border px-3 py-2 text-center">
      <p className={`font-heading text-2xl font-extrabold ${alerte && valeur > 0 ? "text-erreur-texte" : "text-ink-primary"}`}>{valeur}</p>
      <p className="text-xs text-ink-secondary">{libelle}</p>
    </div>
  );
}
