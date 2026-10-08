import Link from "next/link";
import { useTranslations } from "next-intl";

export function LegalLinks({ className = "" }: { className?: string }) {
  const t = useTranslations("commun");
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      <Link href="/mentions-legales" className="hover:underline">
        {t("mentionsLegales")}
      </Link>
      <span aria-hidden className="opacity-40">
        ·
      </span>
      <Link href="/politique-confidentialite" className="hover:underline">
        {t("confidentialite")}
      </Link>
    </div>
  );
}
