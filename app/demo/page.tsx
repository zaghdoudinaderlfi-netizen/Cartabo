import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ROLES_DEMO } from "@/lib/demo";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { ChoixDemo } from "./choix-demo";

export default async function DemoPage() {
  const [t, tr] = await Promise.all([getTranslations("demo"), getTranslations("roles")]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label={t("retour")}>
          <img src="/cartabo-logo.svg" alt="Cartabo" className="h-10 w-auto" />
        </Link>
        <SelecteurLangue />
      </div>
      <div>
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-2 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <ChoixDemo roles={ROLES_DEMO.map((role) => ({ role, titre: tr(role), texte: t(`roles.${role}`) }))} />
      <Link href="/connexion" className="link-muted text-sm">
        {t("versConnexion")}
      </Link>
    </main>
  );
}
