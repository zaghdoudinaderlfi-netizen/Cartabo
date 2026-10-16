import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarClock, ChartColumn, Dices, Inbox, Hand, Link2, Mic, Video, Wrench } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { formaterHeure, heureDeCoursCourante } from "@/lib/absences-regles";
import { tableauDeBordEnseignant, type GroupeMatiere } from "@/lib/tableau-de-bord";
import { LONGUEUR_MAX_LIEN } from "@/lib/tableau-de-bord-regles";
import { listerRappels } from "@/lib/pense-bete";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { Bloc, PASTILLES } from "@/components/tableau/bloc";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { reglerLienVisioAction } from "@/app/(espace)/enseignant/visio-actions";
import { IconeModule } from "@/components/ui/icone-module";

const ISO = (date: Date) => date.toISOString().slice(0, 10);
const GRILLE = "grid gap-6 lg:grid-cols-3 [&>*]:min-w-0";

type Cours = GroupeMatiere["cours"];
type T = Awaited<ReturnType<typeof getTranslations<"tableau">>>;
type Contexte = { t: T; langue: string };

/** Adresse de l'espace d'une matière. */
export const adresseMatiere = (matiereId: string) => `/enseignant/matieres/${matiereId}`;

/**
 * Outils d'une matière, réservés à la formule « gestion + outils avancés ». Une
 * tuile par outil livré : la liste s'allonge à mesure qu'ils reviennent.
 */
const OUTILS = [
  { cle: "cours", chemin: "/cours", icone: "cours", module: "cours" },
  { cle: "quiz", chemin: "/quiz", icone: "quiz", module: "quiz" },
  { cle: "fiches", chemin: "/fiches", icone: "fiches", module: "messages" },
  { cle: "casier", chemin: "/casier", icone: Inbox, module: "absences" },
  { cle: "oral", chemin: "/oral", icone: Mic, module: "notes" },
  { cle: "visio", chemin: "#visio", icone: Video, module: "cahier" },
  { cle: "direct", chemin: "/direct", icone: Hand, module: "messages" },
  { cle: "ressources", chemin: "/ressources", icone: Link2, module: "liens" },
  { cle: "tirage", chemin: "/tirage", icone: Dices, module: "absences" },
  { cle: "suivi", chemin: "/suivi", icone: ChartColumn, module: "notes" },
] as const;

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
                {c.lienVisio && (
                  <a href={c.lienVisio} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                    <Video className="h-4 w-4" aria-hidden />
                    {t("cours.salle")}
                  </a>
                )}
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

function BlocVisio({ cours, avecMatiere, gele, t, langue }: Contexte & { cours: Cours; avecMatiere: boolean; gele: boolean }) {
  return (
    <Bloc titre={t("visio.titre")} icone={Video} module="cours" className="scroll-mt-24 lg:col-span-3">
      <span id="visio" className="sr-only" />
      <p className="-mt-2 mb-4 max-w-3xl text-sm text-ink-secondary">{t("visio.intro")}</p>
      <fieldset disabled={gele} className="contents">
        <ul className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
          {cours.map((c) => (
            <li key={c.id}>
              <FormulaireAction action={reglerLienVisioAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="enseignementId" value={c.id} />
                <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                  <span className="field-label">
                    {isoler(c.classe.nom)}
                    {avecMatiere && <span className="font-normal text-ink-secondary"> · {nomLocalise(langue, c.matiere)}</span>}
                    <span className="sr-only"> — {t("visio.champ")}</span>
                  </span>
                  <input name="lien" type="url" inputMode="url" maxLength={LONGUEUR_MAX_LIEN} defaultValue={c.lienVisio ?? ""} placeholder="https://" className="input" dir="ltr" />
                </label>
                <button type="submit" className="btn-secondary">{t("visio.enregistrer")}</button>
              </FormulaireAction>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="mt-4 text-xs text-ink-muted">{t("visio.externe")}</p>
    </Bloc>
  );
}

/** Tuiles des outils d'une matière ; chacune mène à l'outil, dans l'espace de la matière. */
function BlocOutils({ matiereId, t, large = false }: { matiereId: string; t: T; /** Sur toute la largeur : les tuiles se rangent côte à côte. */ large?: boolean }) {
  return (
    <Bloc titre={t("matieres.outils")} icone={Wrench} module="cours" className={large ? "lg:col-span-3" : ""}>
      <ul className={`grid gap-2 ${large ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
        {OUTILS.map((o) => (
          <li key={o.cle}>
            <Link href={`${adresseMatiere(matiereId)}${o.chemin}`} className="flex h-full items-center gap-3 rounded-lg border border-space-border p-3 transition-colors hover:border-vert/50 hover:bg-sauge/40">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${PASTILLES[o.module]}`}>
                <IconeModule icone={o.icone} />
              </span>
              <span className="min-w-0">
                <span className="block font-bold text-ink-primary">{t(`matieres.outil.${o.cle}.titre`)}</span>
                <span className="block text-xs text-ink-secondary">{t(`matieres.outil.${o.cle}.texte`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Bloc>
  );
}

/** Tout ce qui concerne une matière, en détail : l'écran d'un enseignant d'une seule matière, et l'espace d'une matière. */
function DetailMatiere({ groupe, jour, outilsAvances, gele, penseBete, t, langue }: Contexte & { groupe: GroupeMatiere; jour: Date; outilsAvances: boolean; gele: boolean; penseBete?: React.ReactNode }) {
  const commun = { t, langue, avecMatiere: false };
  return (
    <div className={GRILLE}>
      <BlocClasses cours={groupe.cours} jour={jour} {...commun} className={penseBete || outilsAvances ? "lg:col-span-2" : "lg:col-span-3"} />
      {penseBete ?? (outilsAvances && <BlocOutils matiereId={groupe.matiere.id} t={t} />)}
      <BlocCahiers cahiers={groupe.cahiersACompleter} {...commun} />
      <BlocNotes notes={groupe.notesASaisir} {...commun} />
      <BlocTravaux travaux={groupe.travaux.slice(0, 6)} {...commun} />
      {penseBete && outilsAvances && <BlocOutils matiereId={groupe.matiere.id} t={t} large />}
      {outilsAvances && <BlocVisio cours={groupe.cours} gele={gele} {...commun} />}
    </div>
  );
}

/** Une matière parmi plusieurs, en résumé : ses classes du jour et ce qui reste à faire. */
function ResumeMatiere({ groupe, jour, outilsAvances, t, langue }: Contexte & { groupe: GroupeMatiere; jour: Date; outilsAvances: boolean }) {
  const lignes = [
    { n: groupe.cahiersACompleter.length, texte: t("matieres.cahiers", { n: groupe.cahiersACompleter.length }), lien: groupe.cahiersACompleter[0] && `/enseignant/cahier/${groupe.cahiersACompleter[0].classe.id}` },
    { n: groupe.notesASaisir.length, texte: t("matieres.notes", { n: groupe.notesASaisir.length }), lien: groupe.notesASaisir[0] && `/enseignant/notes/${groupe.notesASaisir[0].classe.id}/${groupe.notesASaisir[0].id}` },
    { n: groupe.travaux.length, texte: t("matieres.travaux", { n: groupe.travaux.length }), lien: undefined },
  ];
  return (
    <section aria-labelledby={`matiere-${groupe.matiere.id}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id={`matiere-${groupe.matiere.id}`} className="page-title !text-2xl">{nomLocalise(langue, groupe.matiere)}</h2>
        <Link href={adresseMatiere(groupe.matiere.id)} className="link-muted inline-flex items-center gap-1 text-sm">
          {t("matieres.espace")}
          <Icon name="chevron" className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <div className={GRILLE}>
        <BlocClasses cours={groupe.cours} jour={jour} avecMatiere={false} t={t} langue={langue} className="lg:col-span-2" />
        <div className="flex flex-col gap-6">
          <Bloc titre={t("matieres.aFaire")} icone="devoirs" module="cahier">
            <ul className="flex flex-col gap-2 text-sm">
              {lignes.map((l) => (
                <li key={l.texte} className="flex items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${l.n > 0 && l.lien ? "bg-cuir" : "bg-space-border"}`} aria-hidden />
                  {l.lien ? <Link href={l.lien} className="font-bold text-ink-primary hover:underline">{l.texte}</Link> : <span className="text-ink-secondary">{l.texte}</span>}
                </li>
              ))}
            </ul>
          </Bloc>
          {outilsAvances && <BlocOutils matiereId={groupe.matiere.id} t={t} />}
        </div>
      </div>
    </section>
  );
}

/** Au-delà de ce nombre de matières, le tableau de bord en montre une à la fois, par onglets. */
const ONGLETS_AU_DELA_DE = 3;

/**
 * Tableau de bord de l'enseignant, rangé par matière : ce qu'il a devant lui
 * aujourd'hui, d'après ses appels, son cahier de textes et ses notes (Cartabo
 * n'a pas d'emploi du temps). Une seule matière : tout le détail sur l'écran.
 * Plusieurs : une section par matière, et le détail dans l'espace de chacune.
 * La page appelle sa garde de rôle AVANT de rendre ce composant.
 */
export async function TableauEnseignant({ acces, matiereChoisie }: { acces: Acces; /** Onglet demandé (?matiere=…), quand il y a des onglets. */ matiereChoisie?: string }) {
  const [t, langue, donnees, rappels] = await Promise.all([
    getTranslations("tableau"),
    getLocale(),
    tableauDeBordEnseignant(etablissementDe(acces), acces.id),
    listerRappels(acces.id),
  ]);
  const { matieres, jour, outilsAvances } = donnees;
  const contexte = { t, langue };
  const penseBete = <PenseBete rappels={rappels} />;

  if (matieres.length === 0) {
    return (
      <div className={GRILLE}>
        <BlocClasses cours={[]} jour={jour} avecMatiere {...contexte} className="lg:col-span-2" />
        {penseBete}
      </div>
    );
  }
  if (matieres.length === 1) {
    return <DetailMatiere groupe={matieres[0]} jour={jour} outilsAvances={outilsAvances} gele={acces.isDemo} penseBete={penseBete} {...contexte} />;
  }

  const enOnglets = matieres.length > ONGLETS_AU_DELA_DE;
  const visibles = enOnglets ? [matieres.find((g) => g.matiere.id === matiereChoisie) ?? matieres[0]] : matieres;
  return (
    <div className="flex flex-col gap-8">
      {enOnglets && (
        <nav aria-label={t("matieres.onglets")} className="flex flex-wrap gap-2">
          {matieres.map((g) => {
            const actif = g.matiere.id === visibles[0].matiere.id;
            return (
              <Link
                key={g.matiere.id}
                href={`/enseignant?matiere=${g.matiere.id}`}
                aria-current={actif ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm ${actif ? "tab-arcade-active-toutes" : "tab-arcade-inactive"}`}
              >
                {nomLocalise(langue, g.matiere)}
              </Link>
            );
          })}
        </nav>
      )}
      {visibles.map((g) => (
        <ResumeMatiere key={g.matiere.id} groupe={g} jour={jour} outilsAvances={outilsAvances} {...contexte} />
      ))}
      <div className={GRILLE}>
        <div className="lg:col-span-2"><BlocTravaux travaux={donnees.travaux} avecMatiere {...contexte} /></div>
        {penseBete}
      </div>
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
