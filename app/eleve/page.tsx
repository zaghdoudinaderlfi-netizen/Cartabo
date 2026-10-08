import Link from "next/link";
import { BookOpen, FileText, Sparkles, Star, Trophy } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { LIEN_GUIDE_STAGE } from "@/lib/liens-publics";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  listerCoursRecherche,
  listerDerniersCoursPublies,
  lienCoursInteractif,
  obtenirCoursVitrine,
  MATIERE_LABELS,
} from "@/lib/cours";
import { RechercheCours, type ItemRecherche } from "@/components/recherche-cours";
import { NIVEAU_LABELS } from "@/lib/classes";
import { configAvatarUtilisateur, genererAvatarSvg } from "@/lib/avatar";
import { Mascotte } from "@/components/mascotte/mascotte";
import {
  obtenirScoreLudiqueActuel,
  obtenirProgressionEleve,
  CRITERE_LABELS,
  TRIMESTRE_LABELS,
  trimestreActuel,
} from "@/lib/suivi-oral";
import { EtoilesAffichage } from "@/components/suivi/etoiles";
import { BadgeBouclierAvatar } from "@/components/suivi/bouclier";
import { AnnonceBulle } from "@/components/eleve/annonce-bulle";
import { obtenirAnnonceActive } from "@/lib/annonces";
import { AmeliorationsFutures } from "@/components/demo/ameliorations-futures";
import { HibouTuteur } from "@/components/hibou-tuteur/hibou-tuteur";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { listerRappels } from "@/lib/pense-bete";
import type { Matiere } from "@prisma/client";
import { obtenirClassementEleve } from "@/lib/investissement";

const MATIERE_STYLE: Record<Matiere, React.CSSProperties> = {
  TECHNOLOGIE: { color: "rgb(var(--techno-txt))" },
  SNT:         { color: "rgb(var(--snt-txt))" },
  NSI:         { color: "rgb(var(--nsi-txt))" },
};

export default async function ElevePage() {
  const session = await auth();
  const isDemo = session?.user?.isDemo ?? false;

  const user = session?.user
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { classe: true },
      })
    : null;

  const [derniersCours, scoreLudique, progression, annonce, coursRecherche, classement] = user?.classe
    ? await Promise.all([
        listerDerniersCoursPublies(user.classe.niveau, 3),
        obtenirScoreLudiqueActuel(user.id),
        obtenirProgressionEleve(user.id),
        obtenirAnnonceActive(),
        listerCoursRecherche(user.classe.niveau),
        obtenirClassementEleve(user.id, user.classe.id),
      ])
    : [[], null, null, null, [], null];

  const rappels = user ? await listerRappels(user.id) : [];

  // Démo : le cours en vitrine sur l'accueil est aussi mis en avant ici, même
  // s'il n'est pas de la matière de la classe démo (NSI) — il est public,
  // donc /cours/[fichier] l'ouvre à tout le monde.
  const coursVitrine = isDemo ? await obtenirCoursVitrine() : null;
  const lienVitrine = coursVitrine ? lienCoursInteractif(coursVitrine) : null;

  const itemsRecherche: ItemRecherche[] = coursRecherche.map((c) => ({
    id: c.id,
    titre: c.titreInteractif ?? c.titre,
    sousTitre: `${MATIERE_LABELS[c.matiere]}${c.chapitre != null ? ` · Chapitre ${c.chapitre}` : ""}`,
    href: lienCoursInteractif(c) ?? `/eleve/cours/${c.slug}`,
    externe: !!lienCoursInteractif(c),
  }));

  const svgMascotte = user
    ? genererAvatarSvg(configAvatarUtilisateur(user), user.id, 96)
    : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      {/* En-tête avec avatar / mascotte */}
      <div className="flex items-center gap-4 animate-fade-in-up">
        {svgMascotte ? (
          <Mascotte
            svgAvatar={svgMascotte}
            prenom={user?.prenom}
            badge={progression ? <BadgeBouclierAvatar palier={progression.palier} taille="md" /> : undefined}
          />
        ) : null}
        <div>
          <p className="font-mono text-xs font-bold tracking-widest" style={{ color: "rgb(var(--snt-txt))" }}>
            // BONJOUR
          </p>
          <h1 className="page-title">
            {user?.prenom?.trim() || user?.nom?.split(" ")[0] || ""} 👋
          </h1>
          {user?.classe && (
            <p className="text-sm text-ink-secondary">
              {user.classe.nom} · {NIVEAU_LABELS[user.classe.niveau]}
            </p>
          )}
          {progression && (
            <p className="mt-0.5 text-xs font-medium" style={{ color: "rgb(var(--neon-violet))" }}>
              Palier {progression.palier.nom} · {progression.pointsCumules} pt{progression.pointsCumules > 1 ? "s" : ""}
            </p>
          )}
        </div>
      </div>

      {user?.classe && <RechercheCours items={itemsRecherche} />}

      {/* Toujours monté : même sans annonce au chargement, le polling
          interne détecte une diffusion lancée par le prof en direct. */}
      <AnnonceBulle
        initial={
          annonce && {
            id: annonce.id,
            message: annonce.message,
            fichierNom: annonce.fichierNom,
            fichierTaille: annonce.fichierTaille,
          }
        }
      />

      <PenseBete rappels={rappels} />

      {!user?.classe ? (
        <div className="card-hard animate-fade-in-up p-6 text-center">
          <p className="text-ink-secondary">
            Tu n&apos;es rattaché à aucune classe pour le moment.
          </p>
        </div>
      ) : (
        <>
          {coursVitrine && lienVitrine && (
            <a
              href={lienVitrine}
              target="_blank"
              rel="noopener noreferrer"
              className="card-hard card-hard-violet animate-fade-in-up flex items-center gap-4 p-6 [animation-delay:40ms]"
            >
              <Sparkles className="h-8 w-8 shrink-0" style={{ color: "rgb(var(--neon-violet))" }} />
              <div>
                <span className="eyebrow">⭐ cours en vitrine</span>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wide" style={MATIERE_STYLE[coursVitrine.matiere]}>
                  {MATIERE_LABELS[coursVitrine.matiere]} · {NIVEAU_LABELS[coursVitrine.niveau]}
                </p>
                <h2 className="section-title mt-0.5">{coursVitrine.titreInteractif ?? coursVitrine.titre}</h2>
              </div>
            </a>
          )}

          {/* Derniers cours — accent SNT cyan */}
          <section className="card-hard card-hard-snt animate-fade-in-up p-6 [animation-delay:60ms]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="section-title flex items-center gap-2">
                <BookOpen className="h-5 w-5" style={{ color: "rgb(var(--arcade-snt))" }} />
                Derniers cours
              </h2>
              <Link href="/eleve/cours" className="text-sm font-medium hover:underline" style={{ color: "rgb(var(--snt-txt))" }}>
                Voir tout
              </Link>
            </div>

            {derniersCours.length === 0 ? (
              <p className="text-sm text-ink-muted">Aucun cours publié pour le moment.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {derniersCours.map((cours) => (
                  <li key={cours.id}>
                    <Link
                      href={`/eleve/cours/${cours.slug}`}
                      className="item-arcade flex h-full flex-col gap-1 p-4"
                    >
                      <p className="font-mono text-[11px] font-bold uppercase tracking-wide" style={MATIERE_STYLE[cours.matiere]}>
                        {MATIERE_LABELS[cours.matiere]}
                      </p>
                      <p className="font-medium text-ink-primary">{cours.titre}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Stage et certification — accès rapides */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <a
              href={LIEN_GUIDE_STAGE}
              target="_blank"
              rel="noopener noreferrer"
              className="card-hard card-hard-snt animate-fade-in-up flex items-center gap-3 p-5 [animation-delay:90ms]"
            >
              <Icon name="stage" className="h-10 w-10 shrink-0" />
              <div>
                <h2 className="section-title">Stage</h2>
                <p className="text-sm text-ink-secondary">Le guide du stage de 3ème</p>
              </div>
            </a>
            <Link
              href="/eleve/certification"
              className="card-hard card-hard-violet animate-fade-in-up flex items-center gap-3 p-5 [animation-delay:100ms]"
            >
              <Icon name="certification" className="h-10 w-10 shrink-0" />
              <div>
                <h2 className="section-title">Certification</h2>
                <p className="text-sm text-ink-secondary">Entraînement au test ASSR 2</p>
              </div>
            </Link>
          </div>

          {/* Tuteur IA — nouveauté */}
          <section className="card-hard card-hard-violet animate-fade-in-up flex items-center gap-4 p-6 [animation-delay:110ms]">
            <HibouTuteur className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
            <div>
              <span className="eyebrow">✨ nouveau</span>
              <h2 className="section-title mt-0.5">Un coup de pouce sur chaque exercice</h2>
              <p className="text-sm text-ink-secondary">
                Coincé sur une question ? Clique sur « 🦉 Besoin d&apos;un coup de pouce ? » dans
                l&apos;exercice — le tuteur IA t&apos;aide à réfléchir, sans jamais donner la
                réponse toute faite.
              </p>
            </div>
          </section>

          {/* Score ludique (vie de classe) — accent violet */}
          <section className="card-hard card-hard-violet animate-fade-in-up p-6 [animation-delay:150ms]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="section-title flex items-center gap-2">
                <Star className="h-5 w-5" style={{ color: "rgb(var(--neon-violet))" }} />
                Ta progression
              </h2>
              <Link href="/eleve/notes" className="text-sm font-medium hover:underline" style={{ color: "rgb(var(--neon-violet))" }}>
                Voir mes notes
              </Link>
            </div>

            {!scoreLudique ? (
              <p className="text-sm text-ink-muted">
                Rien à afficher pour le {TRIMESTRE_LABELS[trimestreActuel()].toLowerCase()} pour le moment.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-ink-secondary">{TRIMESTRE_LABELS[scoreLudique.trimestre]} — en cours</p>
                  <EtoilesAffichage valeur={scoreLudique.moyenne0a5} taille="h-6 w-6" />
                </div>
                <ul className="flex flex-col gap-2">
                  {(["travailFait", "compteRendu", "assiduite", "comportement"] as const).map((critere) => (
                    <li key={critere} className="flex items-center justify-between gap-3">
                      <span className="text-sm text-ink-secondary">{CRITERE_LABELS[critere]}</span>
                      <EtoilesAffichage valeur={scoreLudique.parCritere[critere]} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Place dans la classe — seul le rang de l'élève est montré */}
          {classement && (
            <section className="card-hard card-hard-snt animate-fade-in-up p-6 [animation-delay:170ms]">
              <h2 className="section-title mb-4 flex items-center gap-2">
                <Trophy className="h-5 w-5" style={{ color: "rgb(var(--arcade-snt))" }} />
                Ta place dans la classe
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="item-arcade flex flex-col gap-1 p-4">
                  <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-muted">
                    <Star className="h-3.5 w-3.5" /> Points cumulés
                  </p>
                  <p className="font-heading text-2xl font-bold text-ink-primary">{classement.points} pts</p>
                  <p className="text-sm text-ink-secondary">
                    <span className="font-semibold text-ink-primary">
                      {classement.rangPoints === 1 ? "1er" : `${classement.rangPoints}e`}
                    </span>{" "}
                    sur {classement.effectif}
                  </p>
                </div>
                <div className="item-arcade flex flex-col gap-1 p-4">
                  <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-muted">
                    <FileText className="h-3.5 w-3.5" /> Travaux déposés
                  </p>
                  <p className="font-heading text-2xl font-bold text-ink-primary">
                    {classement.depots} dépôt{classement.depots > 1 ? "s" : ""}
                  </p>
                  <p className="text-sm text-ink-secondary">
                    <span className="font-semibold text-ink-primary">
                      {classement.rangDepots === 1 ? "1er" : `${classement.rangDepots}e`}
                    </span>{" "}
                    sur {classement.effectif}
                  </p>
                </div>
              </div>
            </section>
          )}

          {isDemo && <AmeliorationsFutures role="ELEVE" />}
        </>
      )}
    </div>
  );
}
