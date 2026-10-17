import Link from "next/link";
import { Check, MapPin } from "lucide-react";
import { HEURE_DEBUT_MIN, HEURE_FIN_MAX, JOURS_EDT, formaterPlage, type TEINTES_EDT } from "@/lib/edt-regles";
import { heuresOuvertes, type CadreEdt } from "@/lib/edt-generateur";
import { MenuCreneau, type ActionCreneau } from "./menu-creneau";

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
  /** Rend la case cliquable : elle mène à cette page. */
  href?: string;
  /** Rend la case cliquable : elle ouvre, sur place, le menu de ce qu'on peut faire pour ce cours. */
  menu?: ActionCreneau[];
  /** Petite étiquette d'état (« Appel fait », « À faire »…). */
  pastille?: { texte: string; ton: Ton };
  /** Deux petites cases dans le coin du cours : l'appel (cochée en vert quand il est fait) et le cahier de textes (colorée quand il est rempli). */
  temoins?: { appel: { fait: boolean; libelle: string }; cahier: { fait: boolean; libelle: string } };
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

function Temoins({ t }: { t: NonNullable<CaseEdt["temoins"]> }) {
  const CARRE = "flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border";
  return (
    <span className="absolute bottom-0.5 end-0.5 flex gap-0.5">
      <span title={t.appel.libelle} className={`${CARRE} ${t.appel.fait ? "border-emerald-600 bg-emerald-600 text-white" : "border-ink-muted/60 bg-white/70"}`}>
        {t.appel.fait && <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden />}
        <span className="sr-only">{t.appel.libelle}</span>
      </span>
      <span title={t.cahier.libelle} className={`${CARRE} ${t.cahier.fait ? "border-sky-600 bg-sky-600" : "border-ink-muted/60 bg-white/70"}`}>
        <span className="sr-only">{t.cahier.libelle}</span>
      </span>
    </span>
  );
}

function Case({ c, compact = false, petit = false }: { c: CaseEdt; compact?: boolean; petit?: boolean }) {
  const contenu = (
    <>
      {c.temoins && <Temoins t={c.temoins} />}
      <span className={`flex items-start gap-1 ${compact ? "justify-between" : "justify-center"}`}>
        <span className={`min-w-0 truncate font-heading font-bold leading-tight ${petit ? "text-xs" : "text-sm"}`} dir="auto">{c.titre}</span>
        {c.pastille && <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${TONS[c.pastille.ton]}`}>{c.pastille.texte}</span>}
      </span>
      <span className={`truncate text-ink-primary/80 ${petit ? "text-[11px] leading-tight" : "text-xs"}`} dir="auto">{c.sousTitre}</span>
      {/* Tableau : la colonne des heures dit déjà quand a lieu le cours. */}
      {(compact || (c.salle && !petit)) && (
        <span className={`flex items-center gap-2 text-[11px] text-ink-primary/70 ${compact ? "mt-auto" : "justify-center"}`}>
          {compact && <span dir="ltr">{formaterPlage(c)}</span>}
          {c.salle && (
            <span className="flex min-w-0 items-center gap-0.5">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
              <span className="truncate" dir="auto">{c.salle}</span>
            </span>
          )}
        </span>
      )}
    </>
  );
  // Téléphone : une carte par cours. Tableau : le cours remplit sa cellule, texte centré.
  const classes = compact
    ? `relative flex h-full min-h-[4.5rem] min-w-0 flex-col gap-0.5 overflow-hidden rounded-xl border-s-4 px-2.5 py-2 ${TEINTES[c.teinte]}`
    : `relative flex h-full min-w-0 flex-col justify-center overflow-hidden border-s-4 px-1.5 text-center ${petit ? "py-0.5" : "gap-0.5 py-1"} ${TEINTES[c.teinte]}`;
  return (
    <div className="group relative h-full">
      {c.menu ? (
        <MenuCreneau titre={`${c.titre} · ${c.sousTitre} · ${formaterPlage(c)}`} actions={c.menu} className={`${classes} ${compact ? "text-start hover:shadow-flottante" : ""}`}>{contenu}</MenuCreneau>
      ) : c.href ? (
        <Link href={c.href} className={`${classes} transition-[filter,box-shadow] duration-150 hover:brightness-95 ${compact ? "hover:shadow-flottante" : ""}`}>{contenu}</Link>
      ) : (
        <div className={classes}>{contenu}</div>
      )}
      {c.action && <div className="absolute end-1 top-1">{c.action}</div>}
    </div>
  );
}

// Heure fermée (pause, après-midi libre, jour sans classe) : cellule hachurée.
const HACHURES = { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 5px, rgb(var(--space-border)) 5px 6px)" };

/**
 * Emploi du temps d'une semaine. Sur ordinateur, un tableau : les jours en
 * colonnes, les heures en lignes, une cellule par heure — vide (tiret), fermée
 * (hachurée) ou occupée par un cours, qui s'étend sur sa durée. Sur téléphone,
 * une liste jour par jour. Le jour courant est mis en avant. `vide` s'affiche
 * quand il n'y a aucun cours. `petit` : la version de l'accueil — lignes
 * basses, et sur téléphone les seuls cours du jour.
 */
export function GrilleEdt({ cases, langue, aujourdHui, date, cadre, vide, petit = false, videAujourdHui, sansCours, jourFerme }: {
  cases: CaseEdt[];
  langue: string;
  /** Jour courant (1 = lundi), pour le mettre en avant. */
  aujourdHui?: number;
  /** Date du jour (minuit UTC) : les colonnes portent alors les dates de la semaine en cours. */
  date?: Date;
  /** Cadre de la semaine : les lignes se limitent aux heures de cours, les heures fermées sont hachurées, un trait marque la pause de midi. */
  cadre?: CadreEdt;
  vide: string;
  petit?: boolean;
  /** Version de l'accueil, sur téléphone : ce qui s'affiche un jour sans cours. */
  videAujourdHui?: string;
  /** Jours de cette semaine sans cours (1 = lundi) et ce qui s'affiche dessus (« Férié », « Vacances ») : la colonne est hachurée, ses cours ne s'affichent pas. */
  sansCours?: Record<number, string>;
  /** Semaine complète : un jour sans aucune heure de cours (samedi après-midi fermé, etc.) reste affiché, hachuré, avec ce mot. */
  jourFerme?: string;
}) {
  if (cases.length === 0) return <p className="card p-6 text-sm text-ink-muted">{vide}</p>;
  // Les cours d'un jour férié ou de vacances n'ont pas lieu.
  const marque = (j: number) => sansCours?.[j] ?? null;
  cases = cases.filter((c) => !marque(c.jour));

  const occupees = new Set(cases.flatMap((c) => Array.from({ length: c.duree }, (_, i) => `${c.jour}-${c.heure + i}`)));
  const ouvertes = new Map(JOURS_EDT.map((j) => [j as number, new Set(cadre ? heuresOuvertes(cadre, j) : HEURES)]));
  // Un jour ou une heure hors du cadre reste affiché s'il porte un cours placé à la main.
  const jours = JOURS_EDT.filter((j) => jourFerme || marque(j) || ouvertes.get(j)!.size > 0 || cases.some((c) => c.jour === j));
  const heures = HEURES.filter((h) => jours.some((j) => ouvertes.get(j)!.has(h) || occupees.has(`${j}-${h}`)));
  // Mot posé en travers d'une colonne sans cours : férié, vacances, ou jour fermé de la semaine.
  const motDuJour = (j: number) => marque(j) ?? (jourFerme && ouvertes.get(j)!.size === 0 && !cases.some((c) => c.jour === j) ? jourFerme : null);
  const ligne = new Map(heures.map((h, i) => [h, i + 2]));
  const colonne = new Map(jours.map((j, i) => [j as number, i + 2]));
  const reprise = cadre && cadre.pauseFin > cadre.pauseDebut ? cadre.pauseFin : null;
  // Lundi de la semaine en cours : la date de chaque colonne.
  const dateDu = (jour: number) => {
    if (!date) return null;
    const d = new Date(date.getTime() + (jour - (date.getUTCDay() || 7)) * 86_400_000);
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };

  return (
    <>
      {/* Ordinateur : le tableau. */}
      <div className={`hidden overflow-hidden md:block ${petit ? "" : "card p-3"}`}>
        <div className="grid gap-px border border-space-border bg-space-border" style={{ gridTemplateColumns: `3.25rem repeat(${jours.length}, minmax(0, 1fr))`, gridTemplateRows: `auto repeat(${heures.length}, ${petit ? "2.5rem" : "3.5rem"})` }}>
          <span aria-hidden style={{ gridColumn: 1, gridRow: 1 }} className="bg-space-surface" />
          {jours.map((j) => (
            <p key={j} style={{ gridColumn: colonne.get(j), gridRow: 1 }} className={`flex flex-col items-center py-1.5 text-xs font-bold ${j === aujourdHui ? "bg-vert text-accent-fg" : "bg-space-surface text-ink-secondary"}`}>
              <span className="uppercase tracking-wide">{nomDuJour(langue, j, date ? "short" : "long")}</span>
              {date && <span className={j === aujourdHui ? "underline underline-offset-2" : ""} dir="ltr">{dateDu(j)}</span>}
            </p>
          ))}
          {heures.map((h) => (
            <p key={h} style={{ gridColumn: 1, gridRow: ligne.get(h) }} className={`bg-space-surface pe-1.5 pt-0.5 text-end text-[11px] font-semibold text-ink-muted ${h === reprise ? "border-t-2 border-succes" : ""}`} dir="ltr">
              {String(h).padStart(2, "0")}:00
            </p>
          ))}
          {/* Fond : une cellule par heure et par jour — vide, ou fermée. */}
          {jours.flatMap((j) =>
            heures.map((h) => {
              const fermee = !ouvertes.get(j)!.has(h) || !!motDuJour(j);
              return (
                <span key={`${j}-${h}`} aria-hidden style={{ gridColumn: colonne.get(j), gridRow: ligne.get(h), ...(fermee ? HACHURES : {}) }} className={`flex items-center justify-center text-ink-muted/60 ${fermee ? "bg-space-surface2" : j === aujourdHui ? "bg-sauge/50" : "bg-space-surface2/60"} ${h === reprise ? "border-t-2 border-succes" : ""}`}>
                  {!fermee && !occupees.has(`${j}-${h}`) && "—"}
                </span>
              );
            })
          )}
          {jours.filter((j) => motDuJour(j) && heures.length > 0).map((j) => (
            <p key={`mot-${j}`} style={{ gridColumn: colonne.get(j), gridRow: `2 / span ${heures.length}` }} className="pointer-events-none z-10 flex items-center justify-center overflow-hidden">
              <span className={`-rotate-45 whitespace-nowrap font-heading font-extrabold uppercase tracking-wider text-ink-muted/70 ${petit ? "text-sm" : "text-2xl"}`}>{motDuJour(j)}</span>
            </p>
          ))}
          {cases.map((c) => (
            <div key={c.id} style={{ gridColumn: colonne.get(c.jour), gridRow: `${ligne.get(c.heure)} / span ${c.duree}` }} className="z-10 min-w-0 bg-space-surface">
              <Case c={c} petit={petit} />
            </div>
          ))}
        </div>
      </div>

      {/* Téléphone : jour par jour. */}
      <div className="flex flex-col gap-4 md:hidden">
        {petit && !cases.some((c) => c.jour === aujourdHui) && <p className="text-sm text-ink-secondary">{videAujourdHui}</p>}
        {JOURS_EDT.filter((j) => (petit ? j === aujourdHui : true) && (cases.some((c) => c.jour === j) || marque(j))).map((j) => (
          <section key={j} className={`flex flex-col gap-2 ${petit ? "" : "card p-3"}`}>
            <h3 className={`w-fit rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${j === aujourdHui ? "bg-vert text-accent-fg" : "bg-space-surface2 text-ink-secondary"}`}>{nomDuJour(langue, j)}{date && <span dir="ltr" className="ms-1.5">{dateDu(j)}</span>}</h3>
            {marque(j) && <p className="rounded-xl border border-dashed border-space-border p-3 text-center text-sm font-bold uppercase tracking-wider text-ink-muted" style={HACHURES}>{marque(j)}</p>}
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
