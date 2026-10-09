import Link from "next/link";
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

export default async function ConnexionPage() {
  const session = await auth();
  const t = await getTranslations("connexion");

  // Session PC partagé sans son cookie navigateur : le middleware la refuse,
  // donc ne pas rediriger vers l'espace (boucle infinie) — afficher le formulaire.
  const jar = await cookies();
  const sessionRefusee = session?.user?.appareil === "PARTAGE" && !jar.get(COOKIE_PARTAGE);

  if (session?.user && !sessionRefusee) {
    redirect(accueilDuRole(session.user.role));
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="card w-full animate-fade-in-up p-6">
          <div className="mb-6 flex items-center justify-between gap-2">
            <Link href="/" className="inline-block">
              <Logo />
            </Link>
            <SelecteurLangue />
          </div>

          <h1 className="page-title mb-1">{t("titre")}</h1>
          <p className="mb-6 text-sm text-ink-secondary">{t("sousTitre")}</p>

          <LoginForm />
        </div>

        <LegalLinks className="justify-center text-xs text-ink-secondary" />
      </div>
    </main>
  );
}
