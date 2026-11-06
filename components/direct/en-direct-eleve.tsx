import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Radio, Video } from "lucide-react";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { coursEnDirectDeLEleve } from "@/lib/direct";
import { classeVirtuelleOuverte } from "@/lib/livekit";
import { nomCompletLocalise } from "@/lib/utilisateurs";

/**
 * Bandeau en tête de l'accueil de l'élève pendant un cours en direct de sa
 * classe : un seul bouton pour rejoindre. Rien quand aucun cours n'est ouvert.
 * La page appelle sa garde de rôle AVANT de rendre ce composant.
 */
export async function EnDirectEleve({ acces }: { acces: Acces }) {
  const cours = await coursEnDirectDeLEleve(etablissementDe(acces), acces.id);
  if (cours.length === 0) return null;
  const [t, langue] = await Promise.all([getTranslations("direct.eleve.bandeau"), getLocale()]);
  const virtuelle = classeVirtuelleOuverte();
  return (
    <section aria-labelledby="en-direct-eleve" className="animate-fade-in-up flex flex-col gap-3 rounded-2xl bg-[#0f1714] p-4 text-white shadow-flottante sm:p-5">
      <h2 id="en-direct-eleve" className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider">
        <span className="flex items-center gap-1.5 rounded-full bg-[#c23b2f] px-2.5 py-1 text-xs"><Radio className="h-3.5 w-3.5 motion-safe:animate-pulse" aria-hidden />{t("titre")}</span>
      </h2>
      <ul className="flex flex-col gap-2">
        {cours.map((c) => (
          <li key={c.id} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-heading text-xl font-extrabold" dir="auto">{nomLocalise(langue, c.matiere)}</p>
              <p className="text-sm text-white/75" dir="auto">{t("avec", { nom: nomCompletLocalise(langue, c.enseignant) })}</p>
            </div>
            <Link href={virtuelle ? `/eleve/direct/${c.id}` : "/eleve/direct"} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-vert px-5 font-bold text-craie hover:bg-vert/90 sm:w-auto">
              <Video className="h-5 w-5" aria-hidden />
              {t("rejoindre")}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
