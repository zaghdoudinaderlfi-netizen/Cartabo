import Link from "next/link";
import { Backpack, ChevronRight, ClipboardCheck, Compass, House, Presentation, type LucideIcon } from "lucide-react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { COOKIE_PARTAGE } from "@/lib/appareil";
import { auth } from "@/auth";
import { accueilDuRole } from "@/lib/roles";
import { Logo } from "@/components/ui/logo";
import { LegalLinks } from "@/components/legal-links";
import { LoginForm } from "./login-form";

// Les espaces proposés à l'arrivée. Le choix sert à guider la personne : c'est
// son compte, et lui seul, qui décide de l'espace où elle arrive une fois
// connectée (lib/roles.ts). L'administration de la plateforme n'a pas d'entrée :
// elle se connecte par n'importe laquelle.
const ESPACES: { cle: "direction" | "enseignants" | "vieScolaire" | "parents" | "eleves"; adresse: string; icone: LucideIcon; pastille: string }[] = [
  { cle: "direction", adresse: "direction", icone: Compass, pastille: "bg-mod-reglages-fond text-mod-reglages" },
  { cle: "enseignants", adresse: "enseignants", icone: Presentation, pastille: "bg-mod-cours-fond text-mod-cours" },
  { cle: "vieScolaire", adresse: "vie-scolaire", icone: ClipboardCheck, pastille: "bg-mod-absences-fond text-mod-absences" },
  { cle: "parents", adresse: "parents", icone: House, pastille: "bg-mod-messages-fond text-mod-messages" },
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

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-space-border bg-space-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex">
            <Logo />
          </Link>
          <SelecteurLangue />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-8 sm:px-6 sm:py-12">
        {espace ? (
          <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
            <Link href="/connexion" className="link-muted text-sm">
              <span aria-hidden className="rtl:hidden">← </span>
              <span aria-hidden className="hidden rtl:inline">→ </span>
              {t("choix.changer")}
            </Link>
            <div className="card w-full animate-fade-in-up p-6">
              <div className="mb-6 flex items-center gap-3">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${espace.pastille}`}>
                  <espace.icone className="h-6 w-6" strokeWidth={1.75} aria-hidden />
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
          <div className="grid w-full items-center gap-8 lg:grid-cols-[1fr_22rem] lg:gap-12">
            {/* Carte d'accueil : sous la liste sur téléphone, à gauche sur ordinateur. */}
            <section className="order-2 animate-fade-in-up rounded-xl bg-sauge p-6 sm:p-10 lg:order-1">
              <p className="eyebrow mb-3">{t("choix.bienvenue")}</p>
              <p className="font-heading text-3xl font-extrabold text-vert sm:text-4xl" style={{ letterSpacing: "-0.02em" }}>
                {ta("slogan")}
              </p>
              <p className="mt-4 max-w-md text-ink-secondary">{t("choix.texte")}</p>
              <Link href="/demo" className="btn-secondary mt-6">
                {tc("voirDemo")}
              </Link>
            </section>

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
                        <e.icone className="h-6 w-6" strokeWidth={1.75} aria-hidden />
                      </span>
                      <span className="flex-1">{t(`espaces.${e.cle}`)}</span>
                      <ChevronRight className="h-5 w-5 text-ink-muted rtl:rotate-180" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-space-border px-4 py-4">
        <LegalLinks className="justify-center text-xs text-ink-secondary" />
      </footer>
    </div>
  );
}
