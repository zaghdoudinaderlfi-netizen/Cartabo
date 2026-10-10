import Link from "next/link";
import { MapPin } from "lucide-react";
import { HEURE_DEBUT_MIN, HEURE_FIN_MAX, JOURS_EDT, formaterPlage, type TEINTES_EDT } from "@/lib/edt-regles";

type Teinte = (typeof TEINTES_EDT)[number];
export type Ton = "ok" | "alerte" | "attention" | "neutre";
export type CaseEdt = {
  id: string;
  jour: number;
  heure: number;
  duree: number;
  titre: string;
  sousTitre: string;
  salle: string;
  teinte: Teinte;
  /** Rend la case cliquable (l'enseignant ouvre sa feuille d'appel). */
  href?: string;
  /** Petite étiquette d'état (« Appel fait », « À faire »…). */
  pastille?: { texte: string; ton: Ton };
  /** Bouton posé sur la case (la direction retire un créneau). */
  action?: React.ReactNode;
};

// Classes écrites en entier : Tailwind ne garde que celles qu'il lit dans le code.
const TEINTES: Record<Teinte, string> = {
  cahier: "bg-mod-cahier-fond text-mod-cahier border-mod-cahier",
  notes: "bg-mod-notes-fond text-mod-notes border-mod-notes",
  cours: "bg-mod-cours-fond text-mod-cours border-mod-cours",
  absences: "bg-mod-absences-fond text-mod-absences border-mod-absences",
  messages: "bg-mod-messages-fond text-mod-messages border-mod-messages",
  reglages: "bg-mod-reglages-fond text-mod-reglages border-mod-reglages",
  quiz: "bg-mod-quiz-fond text-mod-quiz border-mod-quiz",
  liens: "bg-mod-liens-fond text-mod-liens border-mod-liens",
};
const TONS: Record<Ton, string> = {
  ok: "bg-succes-fond text-succes-texte",
  alerte: "bg-erreur-fond text-erreur-texte",
  attention: "bg-attention-fond text-attention-texte",
  neutre: "bg-white/70 text-ink-secondary",
};
const HEURES = Array.from({ length: HEURE_FIN_MAX - HEURE_DEBUT_MIN }, (_, i) => HEURE_DEBUT_MIN + i);

/** Nom d'un jour de classe dans la langue de la page (1 = lundi). Le 1er janvier 2024 est un lundi. */
function nomDuJour(langue: string, jour: number, format: "long" | "short" = "long") {
  return new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { weekday: format, timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, jour)));
}

function Case({ c, compact = false }: { c: CaseEdt; compact?: boolean }) {
  const contenu = (
    <>
      <span className="flex items-start justify-between gap-1">
        <span className="min-w-0 truncate font-heading text-sm font-bold leading-tight" dir="auto">{c.titre}</span>
        {c.pastille && <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${TONS[c.pastille.ton]}`}>{c.pastille.texte}</span>}
      </span>
      <span className="truncate text-xs text-ink-primary/80" dir="auto">{c.sousTitre}</span>
      <span className="mt-auto flex items-center gap-2 text-[11px] text-ink-primary/70">
        <span dir="ltr">{formaterPlage(c)}</span>
        {c.salle && (
          <span className="flex min-w-0 items-center gap-0.5">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden />
            <span className="truncate" dir="auto">{c.salle}</span>
          </span>
        )}
      </span>
    </>
  );
  const classes = `relative flex h-full min-w-0 flex-col gap-0.5 overflow-hidden rounded-xl border-s-4 px-2.5 py-2 ${TEINTES[c.teinte]} ${compact ? "min-h-[4.5rem]" : ""}`;
  return (
    <div className="group relative h-full">
      {c.href ? (
        <Link href={c.href} className={`${classes} transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-flottante`}>{contenu}</Link>
      ) : (
        <div className={classes}>{contenu}</div>
      )}
      {c.action && <div className="absolute end-1 top-1">{c.action}</div>}
    </div>
  );
}

/**
 * Emploi du temps d'une semaine : une grille (jours en colonnes, heures en
 * lignes) sur ordinateur, une liste jour par jour sur téléphone. Le jour
 * courant est mis en avant. `vide` s'affiche quand il n'y a aucun cours.
 */
export function GrilleEdt({ cases, langue, aujourdHui, vide }: { cases: CaseEdt[]; langue: string; /** Jour courant (1 = lundi), pour le mettre en avant. */ aujourdHui?: number; vide: string }) {
  if (cases.length === 0) return <p className="card p-6 text-sm text-ink-muted">{vide}</p>;

  return (
    <>
      {/* Ordinateur : la grille. */}
      <div className="card hidden overflow-hidden p-3 md:block">
        <div className="grid gap-1" style={{ gridTemplateColumns: "3rem repeat(6, minmax(0, 1fr))", gridTemplateRows: `auto repeat(${HEURES.length}, 4.25rem)` }}>
          {JOURS_EDT.map((j) => (
            <p key={j} style={{ gridColumn: j + 1, gridRow: 1 }} className={`rounded-lg py-1.5 text-center text-xs font-bold uppercase tracking-wide ${j === aujourdHui ? "bg-vert text-accent-fg" : "bg-space-surface2 text-ink-secondary"}`}>
              {nomDuJour(langue, j)}
            </p>
          ))}
          {HEURES.map((h, i) => (
            <p key={h} style={{ gridColumn: 1, gridRow: i + 2 }} className="-mt-1.5 pe-1 text-end text-[11px] font-semibold text-ink-muted" dir="ltr">
              {String(h).padStart(2, "0")}:00
            </p>
          ))}
          {/* Fond : une case par heure et par jour, celle du jour courant teintée. */}
          {JOURS_EDT.flatMap((j) =>
            HEURES.map((h, i) => (
              <span key={`${j}-${h}`} aria-hidden style={{ gridColumn: j + 1, gridRow: i + 2 }} className={`rounded-lg border border-dashed border-space-border/70 ${j === aujourdHui ? "bg-sauge/40" : ""}`} />
            ))
          )}
          {cases.map((c) => (
            <div key={c.id} style={{ gridColumn: c.jour + 1, gridRow: `${c.heure - HEURE_DEBUT_MIN + 2} / span ${c.duree}` }} className="z-10 min-w-0">
              <Case c={c} />
            </div>
          ))}
        </div>
      </div>

      {/* Téléphone : jour par jour. */}
      <div className="flex flex-col gap-4 md:hidden">
        {JOURS_EDT.filter((j) => cases.some((c) => c.jour === j)).map((j) => (
          <section key={j} className="card flex flex-col gap-2 p-3">
            <h3 className={`w-fit rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${j === aujourdHui ? "bg-vert text-accent-fg" : "bg-space-surface2 text-ink-secondary"}`}>{nomDuJour(langue, j)}</h3>
            {cases.filter((c) => c.jour === j).sort((a, b) => a.heure - b.heure).map((c) => (
              <Case key={c.id} c={c} compact />
            ))}
          </section>
        ))}
      </div>
    </>
  );
}

export { nomDuJour };
