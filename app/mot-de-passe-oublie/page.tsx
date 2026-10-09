import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LegalLinks } from "@/components/legal-links";
import { ReinitMdpWizard } from "./reinit-mdp-wizard";

export default async function MotDePasseOublieePage() {
  const t = await getTranslations("oubli");
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: [
            "radial-gradient(circle at 20% 15%, rgba(255,177,61,0.07) 0%, transparent 40%)",
            "radial-gradient(circle at 80% 10%, rgba(61,214,245,0.07) 0%, transparent 40%)",
          ].join(","),
        }}
      />

      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <div className="arcade-screen w-full animate-fade-in-up">
          <div className="arcade-topbar">
            <div className="flex gap-[6px]">
              <span style={{ width: 13, height: 13, borderRadius: "50%", background: "rgb(var(--arcade-techno))", display: "block" }} />
              <span style={{ width: 13, height: 13, borderRadius: "50%", background: "rgb(var(--arcade-snt))", display: "block" }} />
              <span style={{ width: 13, height: 13, borderRadius: "50%", background: "rgb(var(--arcade-nsi))", display: "block" }} />
            </div>
            <span className="arcade-winname">reinit-mdp.cartabo</span>
            <div className="ms-auto">
              <ThemeToggle />
            </div>
          </div>

          <div className="p-6">
            <Link href="/" className="mb-6 inline-block">
              <img src="/cartabo-logo.svg" alt="Cartabo" className="h-10 w-auto" />
            </Link>

            <h1 className="font-heading mb-1 text-2xl font-bold text-ink-primary">
              {t("titre")}
            </h1>
            <p className="mb-6 text-sm text-ink-secondary">
              {t("intro")}
            </p>

            <ReinitMdpWizard />

            <p className="mt-6 text-center text-sm text-ink-secondary">
              <Link
                href="/connexion"
                className="font-medium hover:underline"
                style={{ color: "rgb(var(--snt-txt))" }}
              >
                ← {t("retour")}
              </Link>
            </p>
          </div>
        </div>

        <LegalLinks className="justify-center text-xs text-ink-muted" />
      </div>
    </main>
  );
}
