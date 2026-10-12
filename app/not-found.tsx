import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/logo";
import { Introuvable } from "@/components/ui/introuvable";

export default async function NotFound() {
  const t = await getTranslations("introuvable");
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-space-border bg-space-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4 sm:px-6">
          <Link href="/" className="inline-flex"><Logo /></Link>
        </div>
      </header>
      <main className="flex flex-1 items-center px-4">
        <Introuvable titre={t("titre")} texte={t("texte")} lien={t("accueil")} href="/" />
      </main>
    </div>
  );
}
