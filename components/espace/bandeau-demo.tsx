import { useTranslations } from "next-intl";
import { Eye } from "lucide-react";
import { Icon } from "@/components/ui/Icon";

/** Bandeau des comptes de démonstration : tout est visible, rien n'est modifiable. */
export function BandeauDemo() {
  const t = useTranslations("commun");
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-500/15 px-4 py-2 text-center text-sm font-medium text-amber-600 dark:text-amber-300 print:hidden">
      <span className="inline-flex items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" />
        {t("bandeauDemo")}
      </span>
      {/* Formulaire HTML vers une route API : une Server Action serait refusée à ce compte. */}
      <form action="/api/demo/quitter" method="post">
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 px-3 py-0.5 text-xs font-bold hover:bg-amber-500/20">
          <Icon name="deconnexion" className="h-3.5 w-3.5" />
          {t("quitterDemo")}
        </button>
      </form>
    </div>
  );
}
