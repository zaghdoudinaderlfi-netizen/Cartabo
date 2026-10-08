import Link from "next/link";
import {
  BookOpenCheck,
  ClipboardCheck,
  GraduationCap,
  NotebookPen,
  School,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { LandingHeader } from "./landing-header";
import { LegalLinks } from "@/components/legal-links";

const MODULES: { icon: LucideIcon; titre: string; texte: string; carte: string }[] = [
  {
    icon: School,
    titre: "Structure de l'établissement",
    texte: "Années scolaires, niveaux, sections, classes, matières et enseignants, réunis au même endroit.",
    carte: "card-hard-techno",
  },
  {
    icon: ClipboardCheck,
    titre: "Absences et retards",
    texte: "L'appel en ligne par l'enseignant, la justification par la vie scolaire, le suivi par les parents.",
    carte: "card-hard-snt",
  },
  {
    icon: NotebookPen,
    titre: "Cahier de textes",
    texte: "Le contenu de chaque séance et le travail à faire, visibles par l'élève et sa famille.",
    carte: "card-hard-nsi",
  },
  {
    icon: BookOpenCheck,
    titre: "Notes et bulletins",
    texte: "Évaluations, coefficients, moyennes par trimestre et bulletins, en arabe et en français.",
    carte: "card-hard-violet",
  },
];

const PUBLICS: { icon: LucideIcon; titre: string; texte: string }[] = [
  { icon: ShieldCheck, titre: "Direction", texte: "Pilotez l'établissement et ses comptes." },
  { icon: GraduationCap, titre: "Enseignants", texte: "Faites l'appel, notez, remplissez le cahier de textes." },
  { icon: Users, titre: "Parents et élèves", texte: "Suivez les notes, les absences et les devoirs." },
];

export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-space-bg">
      <LandingHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-4 py-16 sm:px-6 lg:px-8">
        <section className="flex flex-col items-start gap-6 animate-fade-in-up">
          <span className="eyebrow">Gestion scolaire · primaire, collège, lycée</span>
          <h1 className="max-w-3xl font-heading text-4xl font-bold leading-tight text-ink-primary sm:text-6xl">
            Tout le cartable, en ligne et intelligent.
          </h1>
          <p className="max-w-2xl text-lg text-ink-secondary">
            Cartabo réunit la vie de l&apos;établissement sur une seule plateforme : absences, notes,
            bulletins et cahier de textes, pour la direction, les enseignants, les élèves et les parents.
          </p>
          <Link href="/connexion" className="btn-primary">
            Se connecter
          </Link>
        </section>

        <section id="fonctionnalites" className="flex flex-col gap-6">
          <h2 className="section-title">Fonctionnalités</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {MODULES.map(({ icon: Icone, titre, texte, carte }) => (
              <article key={titre} className={`card-hard ${carte} flex flex-col gap-2 p-6`}>
                <Icone className="h-6 w-6 text-ink-primary" />
                <h3 className="font-heading text-lg font-bold text-ink-primary">{titre}</h3>
                <p className="text-sm text-ink-secondary">{texte}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="pour-qui" className="flex flex-col gap-6">
          <h2 className="section-title">Pour qui ?</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {PUBLICS.map(({ icon: Icone, titre, texte }) => (
              <article key={titre} className="card flex flex-col gap-2 p-6">
                <Icone className="h-6 w-6 text-ink-primary" />
                <h3 className="font-heading text-lg font-bold text-ink-primary">{titre}</h3>
                <p className="text-sm text-ink-secondary">{texte}</p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-space-border px-4 py-6 text-center">
        <LegalLinks className="text-xs text-ink-muted" />
      </footer>
    </div>
  );
}
