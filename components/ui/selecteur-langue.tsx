"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import { COOKIE_LANGUE, LANGUES, NOM_LANGUE, type Langue } from "@/i18n/config";

const UN_AN_EN_SECONDES = 60 * 60 * 24 * 365;

/** Bascule entre les langues de l'interface (bouton unique : il n'y en a que deux). */
export function SelecteurLangue({ className = "" }: { className?: string }) {
  const router = useRouter();
  const langue = useLocale() as Langue;
  const t = useTranslations("commun");
  const autre = LANGUES.find((l) => l !== langue) ?? langue;

  function basculer() {
    document.cookie = `${COOKIE_LANGUE}=${autre}; path=/; max-age=${UN_AN_EN_SECONDES}; samesite=lax`;
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={basculer}
      lang={autre}
      aria-label={t("changerLangue", { langue: NOM_LANGUE[autre] })}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary ${className}`}
    >
      <Languages className="h-4 w-4 shrink-0" />
      {NOM_LANGUE[autre]}
    </button>
  );
}
