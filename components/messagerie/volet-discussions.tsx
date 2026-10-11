"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CornerUpLeft, Flag, MessageSquarePlus, Users } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Monogramme } from "@/components/ui/monogramme";
import { Compteur, PointNouveau } from "@/components/notifications/compteur";
import { PAGE_MESSAGES } from "@/lib/roles";

export type DiscussionListee = {
  id: string;
  objet: string;
  quand: string;
  nombre: number;
  nonLu: boolean;
  /** Nombre de messages non lus : le compteur à droite de la ligne. */
  nonLus: number;
  dernierDeMoi: boolean;
  apercu: string;
  personnes: { nom: string; classe: string | null }[];
};

/**
 * La liste des discussions : « Nouvelle discussion », recherche, filtre « Non
 * lues ». Sur téléphone, elle occupe tout l'écran sur /messages et s'efface
 * dès qu'une discussion est ouverte.
 */
export function VoletDiscussions({ discussions, demo, signalements }: { discussions: DiscussionListee[]; demo: boolean; /** Nombre de signalements à traiter ; nul pour qui ne modère pas. */ signalements: number | null }) {
  const t = useTranslations("messagerie");
  const pathname = usePathname();
  const [nonLues, setNonLues] = useState(false);
  const [recherche, setRecherche] = useState("");
  const surLaListe = pathname === PAGE_MESSAGES;

  const cherche = recherche.trim().toLocaleLowerCase();
  const visibles = discussions.filter((d) => {
    const ouverte = pathname === `${PAGE_MESSAGES}/${d.id}`;
    if (nonLues && (!d.nonLu || ouverte)) return false;
    if (!cherche) return true;
    return [d.objet, d.apercu, ...d.personnes.map((p) => p.nom)].some((texte) => texte.toLocaleLowerCase().includes(cherche));
  });

  return (
    <aside className={`card flex-col overflow-hidden lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100vh-7rem)] ${surLaListe ? "flex" : "hidden"}`} aria-label={t("titre")}>
      <div className="flex flex-col gap-3 border-b border-space-border p-4">
        <h1 className="page-title lg:text-xl">{t("titre")}</h1>
        {!demo && (
          <Link href={`${PAGE_MESSAGES}/nouvelle`} className="btn-primary">
            <MessageSquarePlus className="h-4 w-4" aria-hidden />
            {t("nouvelle")}
          </Link>
        )}
        {signalements !== null && (
          <Link href={`${PAGE_MESSAGES}/signalements`} aria-current={pathname === `${PAGE_MESSAGES}/signalements` ? "page" : undefined} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-ink-primary hover:bg-sauge/50 aria-[current=page]:bg-sauge">
            <Flag className="h-4 w-4 text-mod-absences" aria-hidden />
            <span className="flex-1">{t("signalement.titre")}</span>
            {signalements > 0 && <span className="badge-nouveau h-5 min-w-5 px-1.5 text-xs">{signalements}</span>}
          </Link>
        )}
        <label className="relative block">
          <span className="sr-only">{t("rechercher")}</span>
          <Icon name="recherche" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t("rechercher")} className="input ps-9" />
        </label>
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-ink-secondary">
          <input type="checkbox" checked={nonLues} onChange={(e) => setNonLues(e.target.checked)} />
          {t("nonLues")}
        </label>
      </div>

      {visibles.length === 0 ? (
        <p className="p-6 text-sm text-ink-muted">{discussions.length === 0 ? t("aucune") : t("aucunResultat")}</p>
      ) : (
        <ul className="flex-1 divide-y divide-space-border overflow-y-auto">
          {visibles.map((d) => {
            const ouverte = pathname === `${PAGE_MESSAGES}/${d.id}`;
            const nonLu = d.nonLu && !ouverte;
            const noms = d.personnes.map((p) => (p.classe ? `${p.nom} (${p.classe})` : p.nom)).join(", ") || t("seul");
            return (
              <li key={d.id}>
                <Link
                  href={`${PAGE_MESSAGES}/${d.id}`}
                  aria-current={ouverte ? "page" : undefined}
                  className={`flex gap-3 px-4 py-3 transition-colors hover:bg-sauge/50 ${ouverte ? "bg-sauge" : ""}`}
                >
                  <Monogramme nom={d.personnes[0]?.nom ?? "?"} taille="md" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline gap-2">
                      <span className={`min-w-0 flex-1 truncate text-sm ${nonLu ? "font-bold text-ink-primary" : "font-semibold text-ink-primary"}`}>{noms}</span>
                      <span className="shrink-0 text-xs text-ink-muted" dir="ltr">{d.quand}</span>
                    </span>
                    <span className={`truncate text-sm ${nonLu ? "font-bold text-ink-primary" : "text-ink-secondary"}`} dir="auto">
                      {d.objet || t("sansObjet")}
                      {d.nombre > 1 && <span className="ms-1.5 text-xs font-normal text-ink-muted">{d.nombre}</span>}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                      {d.dernierDeMoi && <CornerUpLeft className="h-3 w-3 shrink-0 rtl:-scale-x-100" aria-label={t("deMoi")} />}
                      {d.personnes.length > 1 && <Users className="h-3 w-3 shrink-0" aria-label={t("aPlusieurs")} />}
                      <span className="truncate" dir="auto">{d.apercu}</span>
                    </span>
                  </span>
                  {nonLu && (
                    <span className="flex shrink-0 flex-col items-end gap-1.5 pt-1">
                      <PointNouveau className="!shadow-none" />
                      <Compteur nombre={d.nonLus} libelle={t("nonLue")} className="!shadow-none" />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
