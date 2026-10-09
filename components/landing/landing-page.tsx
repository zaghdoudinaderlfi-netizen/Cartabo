import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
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
import { FormulaireDemande } from "./formulaire-demande";

const MODULES: { cle: "structure" | "absences" | "cahier" | "notes"; icon: LucideIcon; carte: string }[] = [
  { cle: "structure", icon: School, carte: "card-hard-techno" },
  { cle: "absences", icon: ClipboardCheck, carte: "card-hard-snt" },
  { cle: "cahier", icon: NotebookPen, carte: "card-hard-nsi" },
  { cle: "notes", icon: BookOpenCheck, carte: "card-hard-violet" },
];

// Captures de la démonstration (public/captures/, une par langue), refaites
// par scripts/captures-demo.mjs.
const ECRANS = ["appel", "cahier", "notes", "bulletin"] as const;

const FORMULES: { cle: "gestion" | "avancee"; bientot: boolean }[] = [
  { cle: "gestion", bientot: false },
  { cle: "avancee", bientot: true },
];

const PUBLICS: { cle: "direction" | "enseignants" | "familles"; icon: LucideIcon }[] = [
  { cle: "direction", icon: ShieldCheck },
  { cle: "enseignants", icon: GraduationCap },
  { cle: "familles", icon: Users },
];

export function LandingPage() {
  const t = useTranslations("accueil");
  const tc = useTranslations("commun");
  const td = useTranslations("demande");
  const langue = useLocale() === "ar" ? "ar" : "fr";

  return (
    <div className="flex min-h-screen flex-col bg-space-bg">
      <LandingHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-4 py-16 sm:px-6 lg:px-8">
        <section className="flex flex-col items-start gap-6 animate-fade-in-up">
          <span className="eyebrow">{t("surtitre")}</span>
          <h1 className="max-w-3xl font-heading text-4xl font-bold leading-tight text-ink-primary sm:text-6xl">
            {t("slogan")}
          </h1>
          <p className="max-w-2xl text-lg text-ink-secondary">{t("intro")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/connexion" className="btn-primary">
              {tc("seConnecter")}
            </Link>
            <Link href="/demo" className="btn-secondary">
              {tc("voirDemo")}
            </Link>
            <a href="#demande" className="btn-secondary">
              {tc("demanderDemo")}
            </a>
          </div>
          <p className="text-sm text-ink-muted">{t("identifiants")}</p>
        </section>

        <section id="fonctionnalites" className="flex flex-col gap-6">
          <h2 className="section-title">{t("fonctionnalites")}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {MODULES.map(({ cle, icon: Icone, carte }) => (
              <article key={cle} className={`card-hard ${carte} flex flex-col gap-2 p-6`}>
                <Icone className="h-6 w-6 text-ink-primary" />
                <h3 className="font-heading text-lg font-bold text-ink-primary">{t(`modules.${cle}.titre`)}</h3>
                <p className="text-sm text-ink-secondary">{t(`modules.${cle}.texte`)}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="apercu" className="flex flex-col gap-6">
          <div>
            <h2 className="section-title">{t("captures")}</h2>
            <p className="mt-1 text-sm text-ink-secondary">{t("capturesIntro")}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {ECRANS.map((ecran) => (
              <figure key={ecran} className="card flex flex-col gap-3 p-3">
                <img
                  src={`/captures/${ecran}-${langue}.webp`}
                  alt={t(`ecrans.${ecran}.alt`)}
                  width={1280}
                  height={800}
                  loading="lazy"
                  className="h-auto w-full rounded-lg border border-space-border"
                />
                <figcaption className="px-1 pb-1 text-sm font-semibold text-ink-primary">{t(`ecrans.${ecran}.titre`)}</figcaption>
              </figure>
            ))}
          </div>
          <div>
            <Link href="/demo" className="btn-secondary">
              {tc("voirDemo")}
            </Link>
          </div>
        </section>

        <section id="pour-qui" className="flex flex-col gap-6">
          <h2 className="section-title">{t("pourQui")}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {PUBLICS.map(({ cle, icon: Icone }) => (
              <article key={cle} className="card flex flex-col gap-2 p-6">
                <Icone className="h-6 w-6 text-ink-primary" />
                <h3 className="font-heading text-lg font-bold text-ink-primary">{t(`publics.${cle}.titre`)}</h3>
                <p className="text-sm text-ink-secondary">{t(`publics.${cle}.texte`)}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="tarifs" className="flex flex-col gap-6">
          <div>
            <h2 className="section-title">{t("tarifs")}</h2>
            <p className="mt-1 text-sm text-ink-secondary">{t("tarifsIntro")}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FORMULES.map(({ cle, bientot }) => (
              <article key={cle} className="card flex flex-col gap-2 p-6">
                <h3 className="font-heading text-lg font-bold text-ink-primary">
                  {t(`formules.${cle}.titre`)}
                  {bientot && <span className="ms-2 text-xs font-bold text-neon-cyan">{t("bientot")}</span>}
                </h3>
                <p className="text-sm text-ink-secondary">{t(`formules.${cle}.texte`)}</p>
                <p className="text-xs text-ink-muted">{t(`formules.${cle}.points`)}</p>
                <p className="mt-2 font-heading text-2xl font-bold text-ink-primary">{t("surDevis")}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="demande" className="flex scroll-mt-24 flex-col gap-6">
          <div>
            <h2 className="section-title">{td("titre")}</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-secondary">{td("intro")}</p>
          </div>
          <div className="card relative max-w-3xl p-6">
            <FormulaireDemande />
          </div>
        </section>
      </main>

      <footer className="border-t border-space-border px-4 py-6">
        <LegalLinks className="justify-center text-xs text-ink-muted" />
      </footer>
    </div>
  );
}
