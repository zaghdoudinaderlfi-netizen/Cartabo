import Link from "next/link";
import { BellRing, Lock } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { aujourdHui } from "@/lib/absences-regles";
import { appelsDuJour } from "@/lib/edt";
import { formaterPlage } from "@/lib/edt-regles";
import { dateIso } from "@/lib/structure-regles";

/**
 * Avertissement en tête du tableau de bord de l'enseignant : l'appel à faire
 * maintenant (le cours a lieu), et les appels du jour restés sans réponse.
 * La page appelle sa garde de rôle AVANT de rendre ce composant.
 */
export async function AlerteAppels({ acces }: { acces: Acces }) {
  const jour = aujourdHui();
  const [t, langue, cours] = await Promise.all([getTranslations("edt.alerte"), getLocale(), appelsDuJour(etablissementDe(acces), jour, { enseignantId: acces.id })]);
  const aFaire = cours.filter((c) => c.suivi === "aFaire");
  const nonFaits = cours.filter((c) => c.suivi === "nonFait");
  if (aFaire.length === 0 && nonFaits.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      {aFaire.map((c) => (
        <div key={c.id} role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-attention/40 bg-attention-fond p-4 animate-fade-in-up">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/70 text-attention-texte">
            <BellRing className="h-6 w-6 animate-wiggle" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0 flex-1 basis-48">
            <p className="font-heading font-bold text-attention-texte">{t("aFaire")}</p>
            <p className="text-sm text-ink-primary">{t("aFaireTexte", { classe: isoler(c.enseignement.classe.nom), matiere: nomLocalise(langue, c.enseignement.matiere), plage: formaterPlage(c) })}</p>
          </div>
          <Link href={`/enseignant/appel/${c.enseignement.classe.id}?date=${dateIso(jour)}&heure=${c.heure}`} className="btn-primary">{t("faire")}</Link>
        </div>
      ))}
      {nonFaits.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-erreur/30 bg-erreur-fond p-4 animate-fade-in-up">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/70 text-erreur-texte">
            <Lock className="h-6 w-6" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-heading font-bold text-erreur-texte">{t("nonFait", { n: nonFaits.length })}</p>
            <p className="text-sm text-ink-primary">{t("nonFaitTexte")}</p>
            <p className="mt-1 text-xs text-ink-secondary">{nonFaits.map((c) => `${isoler(c.enseignement.classe.nom)} · ${formaterPlage(c)}`).join("  ·  ")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
