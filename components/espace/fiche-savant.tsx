import { getLocale, getTranslations } from "next-intl/server";
import { savantDuJour } from "@/lib/savants";
import type { ThemeCouverture } from "@/lib/couvertures";

/** « Figure du jour » de la couverture enseignant : photo, nom, dates et court texte, sur un fond clair (lisible quelle que soit l'image). */
export async function FicheSavant({ theme }: { theme: ThemeCouverture }) {
  const [langue, t] = await Promise.all([getLocale(), getTranslations("commun.couverture")]);
  const l = langue === "ar" ? "ar" : "fr";
  const s = savantDuJour(theme);
  return (
    <figure className="flex items-start gap-3 rounded-2xl bg-space-surface/95 p-3 text-ink-primary shadow-flottante [text-shadow:none] sm:p-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- petite image fixe du dossier public */}
      <img src={s.photo} alt={s.nom[l]} width={72} height={72} className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-vert/30 sm:h-[4.5rem] sm:w-[4.5rem]" />
      <figcaption className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-widest text-vert">{t(s.sorte === "experience" ? "experienceDuJour" : "figureDuJour")}</p>
        <p className="font-heading text-base font-extrabold leading-tight" dir="auto">
          {s.nom[l]} <span className="text-xs font-semibold text-ink-muted">· {s.dates}</span>
        </p>
        <p className="mt-1 text-sm leading-snug text-ink-secondary" dir="auto">{s.texte[l]}</p>
      </figcaption>
    </figure>
  );
}
