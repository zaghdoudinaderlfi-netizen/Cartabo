import Link from "next/link";
import { Suspense } from "react";
import { Wrench, BarChart3, CalendarClock, Mic, Eye, FileText, ListPlus, Lock, Megaphone, PlusCircle } from "lucide-react";
import { Matiere } from "@prisma/client";
import { auth } from "@/auth";
import { accesProfOuCollegue } from "@/lib/acces-prof";
import { prisma } from "@/lib/prisma";
import { listerClasses, NIVEAU_LABELS } from "@/lib/classes";
import { NIVEAU_PAR_MATIERE, estMatiereValide } from "@/lib/classes-constants";
import { MATIERE_LABELS, listerCoursRechercheProf } from "@/lib/cours";
import { AvatarDisplay } from "@/components/avatar/avatar-display";
import { MatiereTabs } from "@/components/matiere-tabs";
import { RechercheCours, type ItemRecherche } from "@/components/recherche-cours";
import { obtenirAnnonceActive } from "@/lib/annonces";
import { obtenirCycleActif } from "@/lib/trimestre";
import { compterComptesRendus } from "@/lib/comptes-rendus";
import { AmeliorationsFutures } from "@/components/demo/ameliorations-futures";
import { listerInscriptionsEnAttente } from "@/lib/validation-inscriptions";
import { listerMotsBloques } from "@/lib/mots-bloques";
import { MotsBloques } from "./mots-bloques";
import { ValidationInscriptions } from "./validation-inscriptions";
import { HibouTuteur } from "@/components/hibou-tuteur/hibou-tuteur";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { AgendaGoogle } from "@/components/pense-bete/agenda-google";
import { listerRappels } from "@/lib/pense-bete";

export default async function ProfPage({
  searchParams,
}: {
  searchParams: Promise<{ matiere?: string }>;
}) {
  const { matiere: matiereParam } = await searchParams;
  const matiere: Matiere | null = estMatiereValide(matiereParam) ? matiereParam : null;

  const session = await auth();
  const isDemo = session?.user?.isDemo ?? false;

  const acces = await accesProfOuCollegue();
  const estCollegue = acces?.role === "COLLEGUE";

  const niveauFiltré = matiere ? NIVEAU_PAR_MATIERE[matiere] : undefined;

  const [user, comptesRendusCount, classes, annonceActive, cycleTrimestre, coursRecherche, enAttente, motsBloques, rappels] = await Promise.all([
    session?.user?.id
      ? prisma.user.findUnique({
          where: { id: session.user.id },
          select: { id: true, nom: true, prenom: true, avatarStyle: true, avatarOptions: true, avatarPhotoUrl: true, googleAgendaEmbed: true },
        })
      : Promise.resolve(null),
    compterComptesRendus(isDemo, acces?.classeIds),
    listerClasses({ estDemo: isDemo }),
    obtenirAnnonceActive(),
    obtenirCycleActif(),
    listerCoursRechercheProf(),
    isDemo || estCollegue ? Promise.resolve([]) : listerInscriptionsEnAttente(),
    isDemo || estCollegue ? Promise.resolve([]) : listerMotsBloques(),
    session?.user?.id ? listerRappels(session.user.id) : Promise.resolve([]),
  ]);

  const classesAcces = acces?.classeIds ? classes.filter((c) => acces.classeIds!.includes(c.id)) : classes;
  const classesFiltrees = niveauFiltré
    ? classesAcces.filter((c) => c.niveau === niveauFiltré)
    : classesAcces;

  const labelMatiere = matiere ? MATIERE_LABELS[matiere] : null;

  const itemsRecherche: ItemRecherche[] = coursRecherche.map((c) => ({
    id: c.id,
    titre: c.titreInteractif ?? c.titre,
    sousTitre: `${NIVEAU_LABELS[c.niveau]} · ${MATIERE_LABELS[c.matiere]}${c.chapitre != null ? ` · Chapitre ${c.chapitre}` : ""}`,
    href: `/prof/cours/${c.id}`,
  }));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      {/* En-tête prof */}
      <div className="flex items-center gap-4 animate-fade-in-up">
        {user && <AvatarDisplay user={user} neutre taille="lg" />}
        <div>
          <p className="font-mono text-xs font-bold tracking-widest" style={{ color: "rgb(var(--techno-txt))" }}>
            // BONJOUR
          </p>
          <h1 className="page-title">
            {user?.prenom?.trim() || user?.nom?.split(" ")[0] || ""}
          </h1>
        </div>
      </div>

      <PenseBete rappels={rappels} agendaGoogle />
      {!isDemo && <AgendaGoogle lien={user?.googleAgendaEmbed ?? null} />}

      <ValidationInscriptions
        eleves={enAttente.map((e) => ({
          id: e.id,
          nom: e.nom,
          prenom: e.prenom,
          createdAt: e.createdAt.toISOString(),
          classe: e.classe?.nom ?? null,
        }))}
      />

      <RechercheCours items={itemsRecherche} />

      {/* Onglets matière */}
      <Suspense fallback={null}>
        <MatiereTabs matiereActive={matiere} basePath="/prof" storageKey="prof-matiere-filtre" />
      </Suspense>

      {/* Actions rapides */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 animate-fade-in-up [animation-delay:60ms]">
        {!estCollegue && <Link href="/prof/cours/nouveau" className="tile-arcade">
          <span className="icon-badge-nsi">
            <PlusCircle className="h-5 w-5" />
          </span>
          <p className="font-semibold text-ink-primary">Créer un cours</p>
          <p className="text-sm text-ink-secondary">
            {labelMatiere
              ? `Ajoute un nouveau cours de ${labelMatiere}.`
              : "Ajoute un cours de Technologie, SNT ou NSI."}
          </p>
        </Link>}

        <Link href="/prof/cours" className="tile-arcade">
          <span className="icon-badge-snt">
            <ListPlus className="h-5 w-5" />
          </span>
          <p className="font-semibold text-ink-primary">Mes cours</p>
          <p className="text-sm text-ink-secondary">
            Gère tes cours, leurs corrigés et leurs exercices.
          </p>
        </Link>

        <Link href="/prof/oral" className="tile-arcade">
          <span className="icon-badge-nsi">
            <Mic className="h-5 w-5" />
          </span>
          <p className="font-semibold text-ink-primary">Oral — notation</p>
          <p className="text-sm text-ink-secondary">
            Choisis la classe et l&apos;élève, note son oral sur la grille commune.
          </p>
        </Link>

        <Link href="/prof/outils" className="tile-arcade">
          <span className="icon-badge-snt">
            <Wrench className="h-5 w-5" />
          </span>
          <p className="font-semibold text-ink-primary">Outils</p>
          <p className="text-sm text-ink-secondary">
            Petits outils pour la classe : roue de la chance pour tirer au sort qui passe à l&apos;oral…
          </p>
        </Link>
      </div>

      {/* Tuteur IA — nouveauté */}
      <section className="card-hard card-hard-violet flex items-center gap-4 p-6 animate-fade-in-up [animation-delay:68ms]">
        <HibouTuteur className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
        <div>
          <span className="eyebrow">✨ nouveau</span>
          <h2 className="section-title mt-0.5">Le tuteur IA est actif sur les exercices</h2>
          <p className="text-sm text-ink-secondary">
            Sur chaque exercice, un bouton « 🦉 Besoin d&apos;un coup de pouce ? » propose à tes
            élèves des indices générés par IA — jamais la solution — avec une limite de questions
            par jour et par élève.
          </p>
        </div>
      </section>

      {/* Vue élève — pour projeter les cours et leur corrigé en classe */}
      <Link
        href="/prof/cours/vue-eleve"
        className="card-hard card-hard-snt flex items-center gap-3 p-6 animate-fade-in-up [animation-delay:75ms]"
      >
        <span className="icon-badge-snt">
          <Eye className="h-5 w-5" />
        </span>
        <div>
          <h2 className="section-title">Voir les cours comme un élève</h2>
          <p className="text-sm text-ink-secondary">
            Aperçu à projeter en classe — le corrigé t&apos;est toujours affiché, même quand il reste masqué aux élèves.
          </p>
        </div>
      </Link>

      {/* Annonce aux élèves */}
      <Link
        href="/prof/annonce"
        className="card-hard card-hard-violet flex items-center justify-between p-6 animate-fade-in-up [animation-delay:90ms]"
      >
        <div className="flex items-center gap-3">
          <span className="icon-badge-nsi">
            <Megaphone className="h-5 w-5" />
          </span>
          <div>
            <h2 className="section-title">Annonce aux élèves</h2>
            <p className="text-sm text-ink-secondary">
              {annonceActive
                ? "Une annonce est actuellement affichée sur leur tableau de bord."
                : "Diffuse un message, une consigne ou un document à toute la classe."}
            </p>
          </div>
        </div>
        {annonceActive && (
          <span
            className="shrink-0 rounded-full px-3 py-1 font-mono text-xs font-bold"
            style={{
              color: "rgb(var(--neon-violet))",
              borderColor: "rgba(var(--neon-violet), 0.35)",
              background: "rgba(var(--neon-violet), 0.1)",
              border: "1px solid",
            }}
          >
            🔴 en direct
          </span>
        )}
      </Link>

      {/* Trimestre — clôture des notes finales */}
      <Link
        href="/prof/trimestre"
        className="card-hard card-hard-violet flex items-center justify-between p-6 animate-fade-in-up [animation-delay:105ms]"
      >
        <div className="flex items-center gap-3">
          <span className="icon-badge-nsi">
            <CalendarClock className="h-5 w-5" />
          </span>
          <div>
            <h2 className="section-title">Trimestre</h2>
            <p className="text-sm text-ink-secondary">
              {!cycleTrimestre
                ? "Aucun trimestre ouvert — la note finale reste masquée aux élèves."
                : cycleTrimestre.cloture
                  ? `${cycleTrimestre.nom} : note finale visible aux élèves.`
                  : `${cycleTrimestre.nom} : en cours, note finale masquée aux élèves.`}
            </p>
          </div>
        </div>
        {cycleTrimestre && !cycleTrimestre.cloture && (
          <span
            className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-bold"
            style={{
              color: "rgb(var(--neon-violet))",
              borderColor: "rgba(var(--neon-violet), 0.35)",
              background: "rgba(var(--neon-violet), 0.1)",
              border: "1px solid",
            }}
          >
            <Lock className="h-3.5 w-3.5" />
            masquée
          </span>
        )}
      </Link>

      {/* Comptes-rendus */}
      <Link
        href="/prof/comptes-rendus"
        className="card-hard card-hard-nsi flex items-center justify-between p-6 animate-fade-in-up [animation-delay:120ms]"
      >
        <div className="flex items-center gap-3">
          <span className="icon-badge-nsi">
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <h2 className="section-title">Comptes-rendus</h2>
            <p className="text-sm text-ink-secondary">
              Travaux déposés par les élèves depuis les pages d&apos;exercices.
            </p>
          </div>
        </div>
        <p className="font-heading text-3xl font-bold" style={{ color: "rgb(var(--arcade-nsi))" }}>
          {comptesRendusCount}
        </p>
      </Link>

      {/* Mes classes */}
      <section className="card-hard card-hard-techno animate-fade-in-up p-6 [animation-delay:240ms]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="section-title flex items-center gap-2">
            <span className="font-mono text-sm" style={{ color: "rgb(var(--arcade-techno))" }}>⚙</span>
            Mes classes{labelMatiere ? ` — ${labelMatiere}` : ""}
          </h2>
          <Link href="/prof/classes" className="text-sm font-medium hover:underline" style={{ color: "rgb(var(--techno-txt))" }}>
            Gérer
          </Link>
        </div>

        {classesFiltrees.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {labelMatiere
              ? `Aucune classe de ${labelMatiere} (${niveauFiltré ? NIVEAU_LABELS[niveauFiltré] : ""}) pour le moment.`
              : "Aucune classe pour le moment."}{!estCollegue && (
              <>
                {" "}
                <Link href="/prof/classes" className="underline" style={{ color: "rgb(var(--techno-txt))" }}>
                  {classesFiltrees.length === 0 && classesAcces.length > 0 ? "Créer une classe" : "Crée ta première classe"}
                </Link>
                .
              </>
            )}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {classesFiltrees.map((classe) => (
              <li
                key={classe.id}
                className="item-arcade flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-ink-primary">{classe.nom}</p>
                  <p className="text-sm text-ink-secondary">
                    {NIVEAU_LABELS[classe.niveau]} · {classe.anneeScolaire} ·{" "}
                    {classe.nombreEleves} {classe.nombreEleves > 1 ? "élèves" : "élève"}
                  </p>
                </div>
                <span
                  className="rounded-lg border px-3 py-1 font-mono text-sm font-bold"
                  style={{
                    color: "rgb(var(--snt-txt))",
                    borderColor: "rgba(var(--arcade-snt), 0.35)",
                    background: "rgba(var(--arcade-snt), 0.08)",
                  }}
                >
                  {classe.codeInscription}
                </span>
                <Link
                  href={`/prof/classes/${classe.id}/investissement`}
                  className="btn-secondary w-fit"
                >
                  <BarChart3 className="h-4 w-4" />
                  Investissement
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {!isDemo && !estCollegue && <MotsBloques mots={motsBloques.map((m) => ({ id: m.id, mot: m.mot }))} />}

      {isDemo && <AmeliorationsFutures role="PROF" />}
    </div>
  );
}
