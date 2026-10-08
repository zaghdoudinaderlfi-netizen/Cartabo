import { useTranslations } from "next-intl";
import { Eye } from "lucide-react";

/** Bandeau des comptes de démonstration : tout est visible, rien n'est modifiable. */
export function BandeauDemo() {
  const t = useTranslations("commun");
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-center text-sm font-medium text-amber-300 print:hidden">
      <Eye className="h-4 w-4 shrink-0" />
      {t("bandeauDemo")}
    </div>
  );
}
