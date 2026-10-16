import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { ListeFichiers, adressePieceJointe } from "@/components/cours/liste-fichiers";

type Noms = { nom: string; nomAr: string };
type Exercices = {
  lecon?: { id: string; titre: string; publiee: boolean } | null;
  quiz?: { id: string; titre: string; publie: boolean } | null;
  fiche?: { id: string; titre: string; publie: boolean } | null;
};
/** Qui lit le cahier : l'élève ouvre l'exercice ; le parent ouvre une leçon (il n'a pas les pages des quiz ni des documents) ; les autres voient le titre. */
export type LecteurCahier = "eleve" | "parent" | null;
type Seance = {
  id: string;
  date: Date;
  contenu: string;
  matiere: Noms;
  enseignant: { nom: string; prenom: string | null; nomAr: string | null; prenomAr: string | null } | null;
  travaux: ({ id: string; pourLe: Date; description: string } & Exercices)[];
  fichiers: { id: string; nom: string; type: string; taille: number }[];
};
type Travail = { id: string; pourLe: Date; description: string; seance: { date: Date; matiere: Noms } } & Exercices;

/** L'exercice publié joint à un travail : un bouton pour l'ouvrir, ou son titre. Rien s'il a été retiré ou repassé en brouillon. */
export async function ExerciceJoint({ travail, lecteur = null }: { travail: Exercices; lecteur?: LecteurCahier }) {
  const t = await getTranslations("cahier.exercice");
  const joint =
    travail.lecon?.publiee ? { type: "lecon" as const, ...travail.lecon }
    : travail.quiz?.publie ? { type: "quiz" as const, ...travail.quiz }
    : travail.fiche?.publie ? { type: "fiche" as const, ...travail.fiche }
    : null;
  if (!joint) return null;
  const adresse =
    lecteur === "eleve" ? { lecon: `/eleve/cours/${joint.id}`, quiz: `/eleve/quiz/${joint.id}`, fiche: `/eleve/fiches/${joint.id}` }[joint.type]
    : lecteur === "parent" && joint.type === "lecon" ? `/parent/cours/${joint.id}`
    : null;
  const libelle = `${t(`types.${joint.type}`)} · ${joint.titre}`;
  return (
    <span className="mt-2 flex flex-wrap items-center gap-2">
      {adresse ? (
        <Link href={adresse} className="btn-primary !py-1.5 text-sm">
          {t(`ouvrir.${joint.type}`)}
        </Link>
      ) : null}
      <span className="text-sm font-semibold text-ink-primary" dir="auto">{libelle}</span>
    </span>
  );
}

const LIMITE = 60;

/**
 * Cahier de textes d'UNE classe, en lecture seule (élève, parent, direction).
 * Les séances sont déjà filtrées par la page, selon le compte connecté.
 */
export async function CahierDeTextes({ seances, travaux, lecteur = null }: { seances: Seance[]; travaux: Travail[]; lecteur?: LecteurCahier }) {
  const [t, langue] = await Promise.all([getTranslations("cahier"), getLocale()]);

  return (
    <>
      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{t("aFaire")}</h2>
        {travaux.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("aucunTravail")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {travaux.map((x) => (
              <li key={x.id} className="py-3">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-semibold text-ink-primary">{t("pourLeDate", { date: formaterDate(langue, x.pourLe) })}</span>
                  <span className="text-sm text-ink-secondary">{nomLocalise(langue, x.seance.matiere)}</span>
                  <span className="ms-auto text-xs text-ink-muted">{t("donneLe", { date: formaterDate(langue, x.seance.date) })}</span>
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-primary" dir="auto">{x.description}</p>
                <ExerciceJoint travail={x} lecteur={lecteur} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        <h2 className="section-title mb-4">{t("seances")}</h2>
        {seances.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("aucuneSeance")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {seances.map((s) => (
              <li key={s.id} className="py-3">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-semibold text-ink-primary">{nomLocalise(langue, s.matiere)}</span>
                  <span className="text-sm text-ink-secondary">{formaterDate(langue, s.date)}</span>
                  {s.enseignant && <span className="ms-auto text-xs text-ink-muted">{nomCompletLocalise(langue, s.enseignant)}</span>}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-primary" dir="auto">{s.contenu}</p>
                {s.travaux.map((x) => (
                  <p key={x.id} className="mt-2 rounded-lg border border-space-border bg-space-surface2/60 p-2 text-sm text-ink-secondary">
                    <span className="font-semibold text-ink-primary">
                      {t("travail")} · {t("pourLeDate", { date: formaterDate(langue, x.pourLe) })}
                    </span>
                    <span className="mt-1 block whitespace-pre-line" dir="auto">{x.description}</span>
                    <ExerciceJoint travail={x} lecteur={lecteur} />
                  </p>
                ))}
                {s.fichiers.length > 0 && (
                  <div className="mt-2">
                    <ListeFichiers fichiers={s.fichiers} adresse={adressePieceJointe} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {seances.length >= LIMITE && <p className="mt-4 text-xs text-ink-muted">{t("limite", { n: LIMITE })}</p>}
      </section>
    </>
  );
}
