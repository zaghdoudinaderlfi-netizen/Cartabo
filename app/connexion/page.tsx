import Link from "next/link";
import { Backpack, Presentation } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { IconeModule, type IconeDeModule } from "@/components/ui/icone-module";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { COOKIE_PARTAGE } from "@/lib/appareil";
import { auth } from "@/auth";
import { accueilDuRole } from "@/lib/roles";
import { Logo } from "@/components/ui/logo";
import { LegalLinks } from "@/components/legal-links";
import { LoginForm } from "./login-form";
import { SceneConnexion } from "./scene-connexion";
import { Affiches } from "@/components/connexion/affiches";
import { affichesDuJour, tirerAffiches } from "@/lib/affiches";

// Les espaces proposés à l'arrivée. Le choix sert à guider la personne : c'est
// son compte, et lui seul, qui décide de l'espace où elle arrive une fois
// connectée (lib/roles.ts). L'administration de la plateforme n'a pas d'entrée :
// elle se connecte par n'importe laquelle.
const ESPACES: { cle: "direction" | "enseignants" | "vieScolaire" | "parents" | "eleves"; adresse: string; icone: IconeDeModule; pastille: string }[] = [
  { cle: "direction", adresse: "direction", icone: "etablissement", pastille: "bg-mod-reglages-fond text-mod-reglages" },
  { cle: "enseignants", adresse: "enseignants", icone: Presentation, pastille: "bg-mod-cours-fond text-mod-cours" },
  { cle: "vieScolaire", adresse: "vie-scolaire", icone: "vie-scolaire", pastille: "bg-mod-absences-fond text-mod-absences" },
  { cle: "parents", adresse: "parents", icone: "parents", pastille: "bg-mod-messages-fond text-mod-messages" },
  { cle: "eleves", adresse: "eleves", icone: Backpack, pastille: "bg-mod-notes-fond text-mod-notes" },
];

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ espace?: string }> }) {
  const session = await auth();
  const [t, ta, tc] = await Promise.all([getTranslations("connexion"), getTranslations("accueil"), getTranslations("commun")]);

  // Session PC partagé sans son cookie navigateur : le middleware la refuse,
  // donc ne pas rediriger vers l'espace (boucle infinie) — afficher le formulaire.
  const jar = await cookies();
  const sessionRefusee = session?.user?.appareil === "PARTAGE" && !jar.get(COOKIE_PARTAGE);

  if (session?.user && !sessionRefusee) {
    redirect(accueilDuRole(session.user.role));
  }

  const { espace: espaceDemande } = await searchParams;
  const espace = ESPACES.find((e) => e.adresse === espaceDemande);
  // Trois affiches au plus, tirées au sort à chaque ouverture de la page.
  const affiches = espace ? [] : tirerAffiches(affichesDuJour(await getLocale()));

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Le formulaire s'affiche devant le décor animé repris de Nadtech (le cycliste). */}
      {espace && <SceneConnexion />}
      <header className="relative z-10 border-b border-space-border bg-space-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex">
            <Logo />
          </Link>
          <SelecteurLangue />
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 sm:py-12">
        {espace ? (
          <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
            <Link href="/connexion" className="w-fit rounded-lg bg-space-surface/80 px-3 py-1.5 text-sm font-bold text-ink-primary hover:bg-space-surface">
              <span aria-hidden className="rtl:hidden">← </span>
              <span aria-hidden className="hidden rtl:inline">→ </span>
              {t("choix.changer")}
            </Link>
            <div className="connexion-verre w-full animate-fade-in-up p-6">
              <div className="mb-6 flex items-center gap-3">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${espace.pastille}`}>
                  <IconeModule icone={espace.icone} taille={24} />
                </span>
                <div>
                  <h1 className="section-title">{t("choix.espace", { nom: t(`espaces.${espace.cle}`) })}</h1>
                  <p className="text-sm text-ink-secondary">{t("sousTitre")}</p>
                </div>
              </div>
              <LoginForm />
            </div>
          </div>
        ) : (
          <div className="grid w-full items-center gap-8 lg:grid-cols-[1fr_22rem] lg:gap-10">
            <div className="order-2 flex min-w-0 animate-fade-in-up flex-col gap-4 lg:order-1">
              {/* Affiches qui défilent : le dossier public/connexion/affiches/ (voir son LISEZ-MOI.md). */}
              <Affiches affiches={affiches} />
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sauge px-5 py-4">
                <p className="font-heading text-lg font-extrabold text-vert" style={{ letterSpacing: "-0.02em" }}>{ta("slogan")}</p>
                <Link href="/demo" className="btn-secondary">{tc("voirDemo")}</Link>
              </div>
            </div>

            <section className="order-1 animate-fade-in-up lg:order-2" aria-labelledby="choix-espace">
              <h1 id="choix-espace" className="section-title">{t("choix.titre")}</h1>
              <p className="mb-4 mt-1 text-sm text-ink-secondary">{t("choix.intro")}</p>
              <ul className="card divide-y divide-space-border overflow-hidden">
                {ESPACES.map((e) => (
                  <li key={e.cle}>
                    <Link
                      href={`/connexion?espace=${e.adresse}`}
                      className="flex min-h-16 items-center gap-4 px-4 py-3 font-bold text-ink-primary transition-colors hover:bg-sauge/50"
                    >
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${e.pastille}`}>
                        <IconeModule icone={e.icone} taille={24} />
                      </span>
                      <span className="flex-1">{t(`espaces.${e.cle}`)}</span>
                      <Icon name="chevron" className="h-5 w-5 text-ink-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-space-border bg-space-surface px-4 py-4">
        <LegalLinks className="justify-center text-xs text-ink-secondary" />
      </footer>
    </div>
  );
}
