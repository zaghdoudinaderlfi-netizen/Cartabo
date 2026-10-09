import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { LegalLinks } from "@/components/legal-links";
import { ReinitMdpWizard } from "./reinit-mdp-wizard";

export default async function MotDePasseOublieePage() {
  const t = await getTranslations("oubli");
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="card w-full animate-fade-in-up">
          <div className="p-6">
            <Link href="/" className="mb-6 inline-block">
              <Logo />
            </Link>

            <h1 className="page-title mb-1">
              {t("titre")}
            </h1>
            <p className="mb-6 text-sm text-ink-secondary">
              {t("intro")}
            </p>

            <ReinitMdpWizard />

            <p className="mt-6 text-center text-sm text-ink-secondary">
              <Link
                href="/connexion"
                className="font-bold text-vert hover:underline"
              >
                ← {t("retour")}
              </Link>
            </p>
          </div>
        </div>

        <LegalLinks className="justify-center text-xs text-ink-secondary" />
      </div>
    </main>
  );
}
