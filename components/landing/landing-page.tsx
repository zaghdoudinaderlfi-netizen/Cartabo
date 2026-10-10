import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  BookOpenCheck,
  CircleHelp,
  ClipboardCheck,
  GraduationCap,
  Hand,
  Library,
  NotebookPen,
  School,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { CapturesAnimees, Revele } from "./animations";
import { LandingHeader } from "./landing-header";
import { LegalLinks } from "@/components/legal-links";
import { FormulaireDemande } from "./formulaire-demande";

const MODULES: { cle: "structure" | "absences" | "cahier" | "notes"; icon: LucideIcon; pastille: string }[] = [
  { cle: "structure", icon: School, pastille: "bg-mod-reglages-fond text-mod-reglages" },
  { cle: "absences", icon: ClipboardCheck, pastille: "bg-mod-absences-fond text-mod-absences" },
  { cle: "cahier", icon: NotebookPen, pastille: "bg-mod-cahier-fond text-mod-cahier" },
  { cle: "notes", icon: BookOpenCheck, pastille: "bg-mod-notes-fond text-mod-notes" },
];

// Pastilles qui flottent autour de l'aperçu, en haut de page (décor).
const FLOTTANTS: { icon: LucideIcon; pastille: string; place: string; rythme: string }[] = [
  { icon: Library, pastille: "bg-mod-cours-fond text-mod-cours", place: "-start-5 top-10", rythme: "flotte" },
  { icon: CircleHelp, pastille: "bg-mod-quiz-fond text-mod-quiz", place: "-end-4 top-1/3", rythme: "flotte-lent" },
  { icon: Hand, pastille: "bg-mod-messages-fond text-mod-messages", place: "start-8 -bottom-5", rythme: "flotte-lent" },
  { icon: GraduationCap, pastille: "bg-mod-notes-fond text-mod-notes", place: "end-10 -top-5", rythme: "flotte" },
];

// Captures de la démonstration (public/captures/, une par langue), refaites
// par scripts/captures-demo.mjs.
const ECRANS = ["appel", "cahier", "notes", "bulletin"] as const;

const FORMULES: { cle: "gestion" | "avancee"; bientot: boolean }[] = [
  { cle: "gestion", bientot: false },
  { cle: "avancee", bientot: true },
];

const PUBLICS: { cle: "direction" | "enseignants" | "familles"; icon: LucideIcon; pastille: string }[] = [
  { cle: "direction", icon: ShieldCheck, pastille: "bg-mod-reglages-fond text-mod-reglages" },
  { cle: "enseignants", icon: GraduationCap, pastille: "bg-mod-cours-fond text-mod-cours" },
  { cle: "familles", icon: Users, pastille: "bg-mod-messages-fond text-mod-messages" },
];

export function LandingPage() {
  const t = useTranslations("accueil");
  const tc = useTranslations("commun");
  const td = useTranslations("demande");
  const langue = useLocale() === "ar" ? "ar" : "fr";

  return (
    <div className="flex min-h-screen flex-col bg-space-bg">
      <LandingHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 overflow-x-clip px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <section className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr]">
          <div className="flex flex-col items-start gap-6 animate-fade-in-up">
            <span className="rounded-full bg-sauge px-3 py-1 text-xs font-bold uppercase tracking-wider text-vert">{t("surtitre")}</span>
            <h1 className="max-w-3xl font-heading text-4xl font-extrabold leading-tight text-ink-primary sm:text-6xl" style={{ letterSpacing: "-0.03em" }}>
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
          </div>
          <div className="relative animate-fade-in-up">
            <span className="absolute -inset-6 -z-10 rounded-[2rem] bg-sauge" aria-hidden />
            <CapturesAnimees captures={ECRANS.map((ecran) => ({ src: `/captures/${ecran}-${langue}.webp`, alt: t(`ecrans.${ecran}.alt`), titre: t(`ecrans.${ecran}.titre`) }))} />
            {FLOTTANTS.map(({ icon: Icone, pastille, place, rythme }, n) => (
              <span key={n} aria-hidden className={`absolute hidden h-14 w-14 items-center justify-center rounded-2xl border border-space-border shadow-flottante sm:flex ${pastille} ${place} ${rythme}`}>
                <Icone className="h-7 w-7" strokeWidth={1.75} />
              </span>
            ))}
          </div>
        </section>

        <section id="fonctionnalites" className="flex flex-col gap-6">
          <h2 className="section-title">{t("fonctionnalites")}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {MODULES.map(({ cle, icon: Icone, pastille }, n) => (
              <Revele key={cle} delai={n * 80}>
                <article className="card flex h-full flex-col gap-3 p-6 transition-transform duration-200 hover:-translate-y-1 hover:border-vert/50">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${pastille}`}>
                    <Icone className="h-6 w-6" strokeWidth={1.75} aria-hidden />
                  </span>
                  <h3 className="font-heading text-lg font-bold text-ink-primary">{t(`modules.${cle}.titre`)}</h3>
                  <p className="text-sm text-ink-secondary">{t(`modules.${cle}.texte`)}</p>
                </article>
              </Revele>
            ))}
          </div>
        </section>

        <section id="apercu" className="flex flex-col gap-6">
          <div>
            <h2 className="section-title">{t("captures")}</h2>
            <p className="mt-1 text-sm text-ink-secondary">{t("capturesIntro")}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {ECRANS.map((ecran, n) => (
              <Revele key={ecran} delai={(n % 2) * 80}>
              <figure className="card flex flex-col gap-3 p-3 transition-transform duration-200 hover:-translate-y-1">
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
              </Revele>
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
            {PUBLICS.map(({ cle, icon: Icone, pastille }, n) => (
              <Revele key={cle} delai={n * 80}>
                <article className="card flex h-full flex-col gap-3 p-6 transition-transform duration-200 hover:-translate-y-1 hover:border-vert/50">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${pastille}`}>
                    <Icone className="h-6 w-6" strokeWidth={1.75} aria-hidden />
                  </span>
                  <h3 className="font-heading text-lg font-bold text-ink-primary">{t(`publics.${cle}.titre`)}</h3>
                  <p className="text-sm text-ink-secondary">{t(`publics.${cle}.texte`)}</p>
                </article>
              </Revele>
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
