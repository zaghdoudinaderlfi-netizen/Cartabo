"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft } from "lucide-react";
import { TableauBlanc, useTableau } from "@/components/classe-virtuelle/tableau-blanc";

/** Le tableau blanc en plein écran, hors classe virtuelle : rien ne part sur le réseau. */
export function TableauSeul() {
  const t = useTranslations("classe.tableauBlanc");
  const tableau = useTableau({ prof: true });
  return (
    <div className="fixed inset-0 z-[55] flex flex-col gap-2 bg-[#0f1714] p-2 text-white sm:p-3">
      <div className="flex shrink-0 items-center gap-2">
        <Link href="/enseignant/outils" aria-label={t("retour")} className="flex h-10 w-10 items-center justify-center rounded-lg text-white/70 hover:bg-white/10"><ChevronLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden /></Link>
        <h1 className="font-heading text-lg font-extrabold">{t("titre")}</h1>
        <p className="hidden text-xs text-white/60 sm:block">{t("aideSeul")}</p>
      </div>
      <div className="min-h-0 flex-1"><TableauBlanc tableau={tableau} editable /></div>
    </div>
  );
}
