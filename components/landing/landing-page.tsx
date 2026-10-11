import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Sparkles, Video } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { CapturesAnimees, CapturesOnglets, Revele } from "./animations";
import { Galaxie } from "./galaxie";
import { LandingHeader } from "./landing-header";
import { LegalLinks } from "@/components/legal-links";
import { FormulaireDemande } from "./formulaire-demande";
import { BulleContact } from "./bulle-contact";
import { Logo } from "@/components/ui/logo";
import { IconeModule, type IconeDeModule } from "@/components/ui/icone-module";

// Ce que fait la plateforme. `bientot` : annoncé, pas encore en service — jamais présenté comme disponible.
const MODULES: { cle: "structure" | "absences" | "cahier" | "notes" | "edt" | "cours" | "quiz" | "direct" | "messages" | "vie" | "edtAuto" | "ia"; icon: IconeDeModule; pastille: string; bientot?: boolean }[] = [
  { cle: "structure", icon: "etablissement", pastille: "bg-mod-reglages-fond text-mod-reglages" },
  { cle: "absences", icon: "absences", pastille: "bg-mod-absences-fond text-mod-absences" },
  { cle: "cahier", icon: "cahier-textes", pastille: "bg-mod-cahier-fond text-mod-cahier" },
  { cle: "notes", icon: "notes", pastille: "bg-mod-notes-fond text-mod-notes" },
  { cle: "edt", icon: "emploi-du-temps", pastille: "bg-mod-cahier-fond text-mod-cahier" },
  { cle: "cours", icon: "cours", pastille: "bg-mod-cours-fond text-mod-cours" },
  { cle: "quiz", icon: "quiz", pastille: "bg-mod-quiz-fond text-mod-quiz" },
  { cle: "direct", icon: Video, pastille: "bg-mod-liens-fond text-mod-liens" },
  { cle: "messages", icon: "messages", pastille: "bg-mod-messages-fond text-mod-messages" },
  { cle: "vie", icon: "annonces", pastille: "bg-mod-messages-fond text-mod-messages" },
  { cle: "edtAuto", icon: "emploi-du-temps", pastille: "bg-mod-cahier-fond text-mod-cahier", bientot: true },
  { cle: "ia", icon: Sparkles, pastille: "bg-mod-quiz-fond text-mod-quiz", bientot: true },
];

// Pastilles qui flottent autour de l'aperçu, en haut de page (décor).
const FLOTTANTS: { icon: IconeDeModule; pastille: string; place: string; rythme: string }[] = [
  { icon: "messages", pastille: "bg-mod-messages-fond text-mod-messages", place: "start-8 -bottom-5", rythme: "flotte-lent" },
  { icon: "notes", pastille: "bg-mod-notes-fond text-mod-notes", place: "end-10 -top-5", rythme: "flotte" },
];

// Captures de la démonstration (public/captures/, une par langue), refaites
// par scripts/captures-demo.mjs.
const ECRANS = ["appel", "cahier", "notes", "bulletin"] as const;

const FORMULES: { cle: "gestion" | "avancee"; bientot: boolean }[] = [
  { cle: "gestion", bientot: false },
  { cle: "avancee", bientot: true },
];

const PUBLICS: { cle: "direction" | "enseignants" | "familles"; icon: IconeDeModule; pastille: string }[] = [
  { cle: "direction", icon: "etablissement", pastille: "bg-mod-reglages-fond text-mod-reglages" },
  { cle: "enseignants", icon: "classes", pastille: "bg-mod-cours-fond text-mod-cours" },
  { cle: "familles", icon: "parents", pastille: "bg-mod-messages-fond text-mod-messages" },
];

const ATOUTS = ["langues", "appareils", "accompagnement"] as const;

/** En-tête d'une section de l'accueil : un trait cuir, un grand titre, une phrase. */
function EnTeteSection({ titre, intro, children }: { titre: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-3">
        <span aria-hidden className="h-1 w-10 rounded-full bg-cuir" />
        <h2 className="font-heading text-3xl font-extrabold text-ink-primary sm:text-4xl" style={{ letterSpacing: "-0.03em" }}>{titre}</h2>
        {intro && <p className="max-w-2xl text-base text-ink-secondary">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

export function LandingPage() {
  const t = useTranslations("accueil");
  const tc = useTranslations("commun");
  const td = useTranslations("demande");
  const langue = useLocale() === "ar" ? "ar" : "fr";
  const captures = ECRANS.map((ecran) => ({ src: `/captures/${ecran}-${langue}.webp`, alt: t(`ecrans.${ecran}.alt`), titre: t(`ecrans.${ecran}.titre`) }));

  return (
    <div className="flex min-h-screen flex-col bg-space-bg">
      <LandingHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 overflow-x-clip px-4 py-8 sm:px-6 sm:py-12 lg:gap-28 lg:px-8">
        {/* Haut de page : la galaxie de Nadtech tourne derrière le texte, sur un panneau nuit (elle ne se voit pas sur fond clair). */}
        <section className="hero-galaxie relative isolate grid items-center gap-12 overflow-hidden rounded-3xl px-6 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1fr_1.05fr] lg:py-20">
          <Galaxie className="-z-10" />
          {/* Voile côté texte : le paragraphe reste lisible devant les étoiles. */}
          <span aria-hidden className="hero-galaxie-voile pointer-events-none absolute inset-0 -z-10" />
          <div className="flex flex-col items-start gap-6 animate-fade-in-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white/90">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-cuir" />
              {t("surtitre")}
            </span>
            <h1 className="max-w-3xl font-heading text-4xl font-extrabold leading-[1.05] text-white [text-wrap:balance] sm:text-6xl" style={{ letterSpacing: "-0.03em" }}>
              {t("slogan")}
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-white/85">{t("intro")}</p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <a href="#demande" className="btn bg-white px-5 text-vert hover:bg-sauge">
                {tc("demanderDemo")}
              </a>
              <Link href="/demo" className="btn border border-white/40 bg-white/5 px-5 text-white backdrop-blur-sm hover:bg-white/15">
                {tc("voirDemo")}
              </Link>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
              {ATOUTS.map((cle) => (
                <li key={cle} className="flex items-center gap-1.5">
                  <Icon name="valider" className="h-4 w-4 text-cuir" aria-hidden />
                  {t(`atouts.${cle}`)}
                </li>
              ))}
            </ul>
            <p className="border-t border-white/15 pt-5 text-sm text-white/70">
              {t("dejaCompte")}{" "}
              <Link href="/connexion" className="inline-flex items-center gap-1 font-bold text-white underline underline-offset-4 hover:text-sauge">
                {tc("seConnecter")}
                <Icon name="chevron" className="h-4 w-4" />
              </Link>
              <span className="mt-1 block">{t("identifiants")}</span>
            </p>
          </div>
          <div className="relative animate-fade-in-up">
            <CapturesAnimees captures={captures} />
            {FLOTTANTS.map(({ icon: Icone, pastille, place, rythme }, n) => (
              <span key={n} aria-hidden className={`absolute hidden h-14 w-14 items-center justify-center rounded-2xl border border-space-border shadow-flottante sm:flex ${pastille} ${place} ${rythme}`}>
                <IconeModule icone={Icone} taille={28} />
              </span>
            ))}
          </div>
        </section>

        <section id="fonctionnalites" className="flex scroll-mt-24 flex-col gap-8">
          <EnTeteSection titre={t("fonctionnalites")} intro={t("fonctionnalitesIntro")} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {MODULES.map(({ cle, icon: Icone, pastille, bientot }, n) => (
              <Revele key={cle} delai={(n % 4) * 80}>
                <article className={`carte-option card flex h-full flex-col gap-3 p-6 ${bientot ? "border-dashed bg-space-surface/60" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`carte-option-icone flex h-12 w-12 items-center justify-center rounded-xl ${pastille}`}>
                      <IconeModule icone={Icone} taille={24} />
                    </span>
                    {bientot && <span className="rounded-full bg-sauge px-2.5 py-0.5 text-xs font-bold text-vert">{t("bientot")}</span>}
                  </div>
                  <h3 className="mt-2 font-heading text-lg font-bold leading-snug text-ink-primary">{t(`modules.${cle}.titre`)}</h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">{t(`modules.${cle}.texte`)}</p>
                </article>
              </Revele>
            ))}
          </div>
        </section>

        <section id="apercu" className="flex scroll-mt-24 flex-col gap-8">
          <EnTeteSection titre={t("captures")} intro={t("capturesIntro")}>
            <Link href="/demo" className="btn-secondary">
              {tc("voirDemo")}
              <Icon name="chevron" className="h-4 w-4" />
            </Link>
          </EnTeteSection>
          <Revele>
            <CapturesOnglets captures={captures} libelle={t("captures")} />
          </Revele>
        </section>

        <section id="pour-qui" className="flex scroll-mt-24 flex-col gap-8">
          <EnTeteSection titre={t("pourQui")} intro={t("pourQuiIntro")} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {PUBLICS.map(({ cle, icon: Icone, pastille }, n) => (
              <Revele key={cle} delai={n * 80}>
                <article className="card flex h-full items-start gap-4 p-6 transition-colors duration-200 hover:border-vert/50">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${pastille}`}>
                    <IconeModule icone={Icone} taille={24} />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="font-heading text-lg font-bold text-ink-primary">{t(`publics.${cle}.titre`)}</h3>
                    <p className="text-sm leading-relaxed text-ink-secondary">{t(`publics.${cle}.texte`)}</p>
                  </div>
                </article>
              </Revele>
            ))}
          </div>
        </section>

        <section id="tarifs" className="flex scroll-mt-24 flex-col gap-8">
          <EnTeteSection titre={t("tarifs")} intro={t("tarifsIntro")} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FORMULES.map(({ cle, bientot }) => (
              <article key={cle} className={`card flex flex-col gap-4 p-6 sm:p-8 ${bientot ? "" : "border-vert"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-heading text-xl font-bold text-ink-primary">{t(`formules.${cle}.titre`)}</h3>
                  {bientot && <span className="rounded-full bg-sauge px-2.5 py-0.5 text-xs font-bold text-vert">{t("bientot")}</span>}
                </div>
                <p className="text-sm leading-relaxed text-ink-secondary">{t(`formules.${cle}.texte`)}</p>
                <ul className="flex flex-col gap-2 text-sm text-ink-primary">
                  {t(`formules.${cle}.points`).split(" · ").map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <Icon name="valider" className="mt-0.5 h-4 w-4 shrink-0 text-vert" aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-space-border pt-5">
                  <p className="font-heading text-2xl font-extrabold text-ink-primary">{t("surDevis")}</p>
                  <a href="#demande" className={bientot ? "btn-secondary" : "btn-primary"}>{tc("demanderDemo")}</a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="demande" className="grid scroll-mt-24 items-start gap-8 rounded-3xl border border-space-border bg-sauge/50 p-6 sm:p-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
          <div className="flex flex-col gap-6">
            <EnTeteSection titre={td("titre")} intro={td("intro")} />
            <ul className="flex flex-col gap-3 text-sm font-bold text-ink-primary">
              {ATOUTS.map((cle) => (
                <li key={cle} className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-vert text-accent-fg">
                    <Icon name="valider" className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  {t(`atouts.${cle}`)}
                </li>
              ))}
            </ul>
          </div>
          <div className="card relative p-6 sm:p-8">
            <FormulaireDemande />
          </div>
        </section>
      </main>

      <BulleContact devis={<div className="relative"><FormulaireDemande /></div>} />

      <footer className="border-t border-space-border bg-space-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <Logo taille="sm" />
            <p className="text-xs text-ink-muted">{t("slogan")}</p>
          </div>
          <LegalLinks className="justify-center text-xs text-ink-muted" />
        </div>
      </footer>
    </div>
  );
}
