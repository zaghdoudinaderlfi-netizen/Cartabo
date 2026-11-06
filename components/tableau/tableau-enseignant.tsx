import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarClock } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { formaterHeure, heureDeCoursCourante } from "@/lib/absences-regles";
import { tableauDeBordEnseignant, type GroupeMatiere } from "@/lib/tableau-de-bord";
import { listerRappels } from "@/lib/pense-bete";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { Bloc } from "@/components/tableau/bloc";

const ISO = (date: Date) => date.toISOString().slice(0, 10);
const GRILLE = "grid gap-6 lg:grid-cols-3 [&>*]:min-w-0";

type Cours = GroupeMatiere["cours"];
type T = Awaited<ReturnType<typeof getTranslations<"tableau">>>;
type Contexte = { t: T; langue: string };

/** Adresse de l'espace d'une matière. */
export const adresseMatiere = (matiereId: string) => `/enseignant/matieres/${matiereId}`;

function BlocClasses({ cours, jour, avecMatiere, t, langue, className = "" }: Contexte & { cours: Cours; jour: Date; avecMatiere: boolean; className?: string }) {
  const creneau = `date=${ISO(jour)}&heure=${heureDeCoursCourante()}`;
  return (
    <Bloc titre={t("cours.titre")} icone="notes" module="notes" className={className}>
      <p className="-mt-2 mb-3 text-sm text-ink-secondary">{formaterDate(langue, jour)}</p>
      {cours.length === 0 ? (
        <p className="text-sm text-ink-secondary">{t("cours.aucune")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-space-border">
          {cours.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1 basis-40">
                <p className="font-bold text-ink-primary">
                  {c.heures.length > 0 && <span className="me-2 inline-block rounded-md bg-sauge px-1.5 py-0.5 text-xs font-bold text-vert" dir="ltr">{c.heures.map((h) => formaterHeure(h)).join(" · ")}</span>}
                  {isoler(c.classe.nom)}
                  {avecMatiere && <span className="font-normal text-ink-secondary"> · {nomLocalise(langue, c.matiere)}</span>}
                </p>
                <p className="text-xs text-ink-muted">{t("cours.eleves", { n: c.classe._count.eleves })}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {c.appelFait ? (
                  <span className="badge-succes h-8 gap-1 px-2"><Icon name="valider" className="h-4 w-4" aria-hidden />{t("cours.appelFait")}</span>
                ) : (
                  <Link href={`/enseignant/appel/${c.classe.id}?${creneau}`} className="btn-primary">{t("cours.appel")}</Link>
                )}
                {c.cahierFait ? (
                  <span className="badge-succes h-8 gap-1 px-2"><Icon name="valider" className="h-4 w-4" aria-hidden />{t("cours.cahierFait")}</span>
                ) : (
                  <Link href={`/enseignant/cahier/${c.classe.id}`} className="btn-secondary">{t("cours.cahier")}</Link>
                )}
                <Link href={`/enseignant/notes/${c.classe.id}`} className="btn-secondary">{t("cours.notes")}</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Bloc>
  );
}

function BlocCahiers({ cahiers, avecMatiere, t, langue }: Contexte & { cahiers: GroupeMatiere["cahiersACompleter"]; avecMatiere: boolean }) {
  return (
    <Bloc titre={t("cahiers.titre")} icone="cahier-textes" module="cahier">
      {cahiers.length === 0 ? (
        <p className="text-sm text-ink-secondary">{t("cahiers.vide")}</p>
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-space-border">
            {cahiers.map((a) => (
              <li key={`${a.classeId}-${a.matiereId}-${ISO(a.date)}`} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink-primary">
                    {isoler(a.classe.nom)}
                    {avecMatiere && a.matiere && <span className="font-normal text-ink-secondary"> · {nomLocalise(langue, a.matiere)}</span>}
                  </p>
                  <p className="text-xs text-ink-muted">{formaterDate(langue, a.date)} · <span dir="ltr">{formaterHeure(a.heure)}</span></p>
                </div>
                <Link href={`/enseignant/cahier/${a.classe.id}`} className="btn-secondary">{t("cahiers.completer")}</Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">{t("cahiers.aide")}</p>
        </>
      )}
    </Bloc>
  );
}

function BlocNotes({ notes, avecMatiere, t, langue }: Contexte & { notes: GroupeMatiere["notesASaisir"]; avecMatiere: boolean }) {
  return (
    <Bloc titre={t("notes.titre")} icone="evaluations" module="notes">
      {notes.length === 0 ? (
        <p className="text-sm text-ink-secondary">{t("notes.vide")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-space-border">
          {notes.map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink-primary" dir="auto">{e.titre}</p>
                <p className="text-xs text-ink-muted">
                  {isoler(e.classe.nom)}
                  {avecMatiere && <> · {nomLocalise(langue, e.matiere)}</>} · {t("notes.avancement", { saisies: e.saisies, attendues: e.attendues })}
                </p>
              </div>
              <Link href={`/enseignant/notes/${e.classe.id}/${e.id}`} className="btn-secondary">{t("notes.saisir")}</Link>
            </li>
          ))}
        </ul>
      )}
    </Bloc>
  );
}

function BlocTravaux({ travaux, avecMatiere, t, langue }: Contexte & { travaux: GroupeMatiere["travaux"]; avecMatiere: boolean }) {
  return (
    <Bloc titre={t("travaux.titre")} icone={CalendarClock} module="absences">
      {travaux.length === 0 ? (
        <p className="text-sm text-ink-secondary">{t("travaux.vide")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-space-border">
          {travaux.map((x) => (
            <li key={x.id} className="py-2">
              <p className="text-xs font-bold text-ink-secondary">
                {t("travaux.pourLe", { date: formaterDate(langue, x.pourLe) })} · {isoler(x.seance.classe.nom)}
                {avecMatiere && <> · {nomLocalise(langue, x.seance.matiere)}</>}
              </p>
              <p className="line-clamp-2 text-sm text-ink-primary" dir="auto">{x.description}</p>
            </li>
          ))}
        </ul>
      )}
    </Bloc>
  );
}

/** Tout ce qui concerne une matière, en détail : l'écran d'un enseignant d'une seule matière, et l'espace d'une matière. */
function DetailMatiere({ groupe, jour, penseBete, t, langue }: Contexte & { groupe: GroupeMatiere; jour: Date; outilsAvances: boolean; gele: boolean; penseBete?: React.ReactNode }) {
  const commun = { t, langue, avecMatiere: false };
  return (
    <div className={GRILLE}>
      <BlocClasses cours={groupe.cours} jour={jour} {...commun} className={penseBete ? "lg:col-span-2" : "lg:col-span-3"} />
      {penseBete}
      <BlocCahiers cahiers={groupe.cahiersACompleter} {...commun} />
      <BlocNotes notes={groupe.notesASaisir} {...commun} />
      <BlocTravaux travaux={groupe.travaux.slice(0, 6)} {...commun} />
    </div>
  );
}

/**
 * Tableau de bord de l'enseignant : une seule vue, toutes matières confondues
 * (la matière est écrite à côté de chaque classe quand il en enseigne
 * plusieurs). Ses classes, puis ce qui reste à faire : cahier de textes, notes,
 * travail donné. Les outils sont dans le Studio.
 * La page appelle sa garde de rôle AVANT de rendre ce composant.
 */
export async function TableauEnseignant({ acces }: { acces: Acces; /** Ancien onglet de matière (?matiere=…) : ne sert plus qu'à la couverture. */ matiereChoisie?: string }) {
  const [t, langue, donnees, rappels] = await Promise.all([
    getTranslations("tableau"),
    getLocale(),
    tableauDeBordEnseignant(etablissementDe(acces), acces.id),
    listerRappels(acces.id),
  ]);
  const { matieres, jour } = donnees;
  const commun = { t, langue, avecMatiere: matieres.length > 1 };
  return (
    <div className={GRILLE}>
      <BlocClasses cours={donnees.cours} jour={jour} {...commun} className="lg:col-span-2" />
      <PenseBete rappels={rappels} />
      {matieres.length > 0 && (
        <>
          <BlocCahiers cahiers={donnees.cahiersACompleter} {...commun} />
          <BlocNotes notes={donnees.notesASaisir} {...commun} />
          <BlocTravaux travaux={donnees.travaux} {...commun} />
        </>
      )}
    </div>
  );
}

/** L'espace d'une matière : ses classes, ce qui reste à faire, ses outils. Null si l'enseignant ne l'enseigne pas. */
export async function EspaceMatiere({ acces, matiereId }: { acces: Acces; matiereId: string }) {
  const [t, langue, donnees] = await Promise.all([getTranslations("tableau"), getLocale(), tableauDeBordEnseignant(etablissementDe(acces), acces.id)]);
  const groupe = donnees.matieres.find((g) => g.matiere.id === matiereId);
  if (!groupe) return null;
  return {
    titre: nomLocalise(langue, groupe.matiere),
    contenu: <DetailMatiere groupe={groupe} jour={donnees.jour} outilsAvances={donnees.outilsAvances} gele={acces.isDemo} t={t} langue={langue} />,
  };
}
