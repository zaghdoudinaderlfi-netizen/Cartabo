import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { accueilDuRole } from "@/lib/roles";
import { COOKIE_PARTAGE } from "@/lib/appareil";
import { lireAdresse } from "@/lib/adresse-regles";
import { affichesDuJour, tirerAffiches } from "@/lib/affiches";
import { nomLocalise } from "@/i18n/config";
import { Affiches } from "@/components/connexion/affiches";
import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/ui/logo";
import { Monogramme } from "@/components/ui/monogramme";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { LoginForm } from "@/app/connexion/login-form";

// Page de connexion propre à un établissement : son logo et son nom, en gras, au milieu de l'en-tête.
// L'adresse est réglée par la plateforme (lib/adresse-regles.ts). La page ne montre que ce qui est
// déjà public — le nom et le logo ; c'est toujours le compte qui décide de l'espace où l'on arrive.
export default async function ConnexionEcolePage({ params }: { params: Promise<{ adresse: string }> }) {
  const lecture = lireAdresse((await params).adresse);
  if (!lecture.ok || !lecture.adresse) notFound();
  const etablissement = await prisma.etablissement.findUnique({ where: { adresse: lecture.adresse }, select: { nom: true, nomAr: true, logoUrl: true } });
  if (!etablissement) notFound();

  // Même règle que /connexion : une session de PC partagé sans son cookie n'est plus valable.
  const session = await auth();
  const sessionRefusee = session?.user?.appareil === "PARTAGE" && !(await cookies()).get(COOKIE_PARTAGE);
  if (session?.user && !sessionRefusee) redirect(accueilDuRole(session.user.role));

  const [t, langue] = await Promise.all([getTranslations("connexion"), getLocale()]);
  const nom = nomLocalise(langue, etablissement);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-space-border bg-space-surface">
        <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="inline-flex justify-self-start">
            <Logo taille="sm" className="max-sm:[&>span]:hidden" />
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            {etablissement.logoUrl ? (
              <img src={etablissement.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-space-border bg-space-surface object-contain" />
            ) : (
              <Monogramme nom={etablissement.nom} forme="etablissement" taille="md" />
            )}
            <p className="min-w-0 font-heading text-lg font-extrabold leading-tight text-ink-primary sm:text-2xl" style={{ textWrap: "balance" }} dir="auto">{nom}</p>
          </div>
          <div className="justify-self-end"><SelecteurLangue /></div>
        </div>
      </header>

      <main className="flex w-full flex-1 flex-col">
        <Affiches affiches={tirerAffiches(affichesDuJour(langue))}>
          <section className="w-full max-w-sm animate-fade-in-up rounded-2xl bg-space-surface p-6 shadow-flottante" aria-labelledby="connexion-ecole">
            <h1 id="connexion-ecole" className="section-title" dir="auto">{nom}</h1>
            <p className="mb-5 mt-1 text-sm text-ink-secondary">{t("ecole.sousTitre")}</p>
            <LoginForm />
            <p className="mt-5 border-t border-space-border pt-4 text-xs text-ink-muted">
              {t("ecole.autre")} <Link href="/connexion" className="font-bold text-vert hover:underline">{t("ecole.generale")}</Link>
            </p>
          </section>
        </Affiches>
      </main>

      <footer className="border-t border-space-border bg-space-surface px-4 py-4">
        <LegalLinks className="justify-center text-xs text-ink-secondary" />
      </footer>
    </div>
  );
}
