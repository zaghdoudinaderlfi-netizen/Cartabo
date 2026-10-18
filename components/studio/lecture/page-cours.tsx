"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Monitor, Smartphone } from "lucide-react";

/**
 * Un cours du studio affiché comme une page web à part entière (plein écran,
 * sans le menu de l'espace), comme le voit l'élève : barre du haut fine, cours
 * en pleine largeur sur téléphone. Pour l'enseignant, un bouton montre la page
 * au format téléphone.
 */
export function PageCours({ titre, sousTitre, retour, libelleRetour, actions, bandeau, langue, commenceParUnTitre, children }: {
  titre: string;
  sousTitre?: string;
  /** Adresse de retour, ou action (fermer l'aperçu). */
  retour: string | (() => void);
  libelleRetour: string;
  actions?: ReactNode;
  /** Message au-dessus du cours. */
  bandeau?: ReactNode;
  langue: "fr" | "ar";
  /** Le cours commence par un bloc titre : pas de titre en double. */
  commenceParUnTitre: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("studio.pageCours");
  const [telephone, setTelephone] = useState(false);
  const classeRetour = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary hover:bg-sauge hover:text-vert";
  const fleche = <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden />;

  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-space-bg">
      <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-space-border bg-space-surface px-2 sm:px-4">
        {typeof retour === "string" ? (
          <Link href={retour} className={classeRetour} aria-label={libelleRetour} title={libelleRetour}>{fleche}</Link>
        ) : (
          <button type="button" onClick={retour} className={classeRetour} aria-label={libelleRetour} title={libelleRetour}>{fleche}</button>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-base font-extrabold text-ink-primary sm:text-lg" dir="auto">{titre}</p>
          {sousTitre && <p className="truncate text-xs text-ink-secondary">{sousTitre}</p>}
        </div>
        {/* Format téléphone : seulement utile sur un écran plus large qu'un téléphone. */}
        <div role="radiogroup" aria-label={t("format")} className="hidden rounded-xl bg-space-surface2 p-1 sm:flex">
          {([[false, Monitor, "ordinateur"], [true, Smartphone, "telephone"]] as const).map(([valeur, Icone, cle]) => (
            <button key={cle} type="button" role="radio" aria-checked={telephone === valeur} onClick={() => setTelephone(valeur)} title={t(cle)} className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-bold ${telephone === valeur ? "bg-space-surface text-vert shadow-sm" : "text-ink-secondary hover:text-vert"}`}>
              <Icone className="h-4 w-4" aria-hidden />
              <span className="hidden lg:inline">{t(cle)}</span>
            </button>
          ))}
        </div>
        {actions}
      </header>

      <div className={`min-h-0 flex-1 overflow-y-auto ${telephone ? "py-4" : ""}`}>
        <div className={telephone ? "mx-auto h-full w-[390px] max-w-full overflow-y-auto rounded-[2rem] border-8 border-encre bg-space-bg shadow-flottante" : ""}>
          <div className={`mx-auto flex w-full flex-col gap-3 px-0 py-3 ${telephone ? "" : "max-w-3xl sm:gap-4 sm:px-4 sm:py-6"}`}>
            {bandeau && <div className={telephone ? "px-3" : "px-3 sm:px-0"}>{bandeau}</div>}
            <article className={`flex flex-col gap-6 bg-space-surface px-4 py-5 ${telephone ? "" : "sm:rounded-2xl sm:border sm:border-space-border sm:p-8 sm:shadow-sm"}`} dir={langue === "ar" ? "rtl" : "ltr"} lang={langue}>
              {!commenceParUnTitre && <h1 className={`font-heading text-2xl font-extrabold text-ink-primary ${telephone ? "" : "sm:text-3xl"}`} dir="auto">{titre}</h1>}
              {children}
            </article>
          </div>
        </div>
      </div>
    </div>
  );
}
