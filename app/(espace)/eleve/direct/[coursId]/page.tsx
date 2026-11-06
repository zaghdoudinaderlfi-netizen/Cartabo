import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { coursEnDirectDeLEleve } from "@/lib/direct";
import { classeVirtuelleOuverte } from "@/lib/livekit";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { SalleEnDirect } from "@/components/classe-virtuelle/salle-en-direct";

/** La classe virtuelle d'un cours en direct de la classe de l'élève (plein écran). Un autre cours, ou terminé : introuvable. */
export default async function ClasseVirtuelleElevePage({ params }: { params: Promise<{ coursId: string }> }) {
  const acces = await exigerRole("ELEVE");
  const [{ coursId }, langue, t] = await Promise.all([params, getLocale(), getTranslations("classe")]);
  const cours = (await coursEnDirectDeLEleve(etablissementDe(acces), acces.id)).find((c) => c.id === coursId);
  if (!cours || !classeVirtuelleOuverte()) notFound();
  return (
    <SalleEnDirect
      vue="eleve"
      coursId={cours.id}
      titre={nomLocalise(langue, cours.matiere)}
      classe={t("salle.avec", { nom: nomCompletLocalise(langue, cours.enseignant) })}
      mainInitiale={cours.mainLevee}
      retour="/eleve/direct"
    />
  );
}
