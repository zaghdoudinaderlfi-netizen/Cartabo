import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { lireBulletin } from "@/lib/bulletins";
import { Bulletin } from "@/components/bulletins/bulletin";

export default async function BulletinDUnElevePage({
  params,
  searchParams,
}: {
  params: Promise<{ eleveId: string }>;
  searchParams: Promise<{ periode?: string }>;
}) {
  const acces = await exigerRole("DIRECTION");
  const [{ eleveId }, { periode }, t] = await Promise.all([params, searchParams, getTranslations("bulletins.bulletin")]);

  // L'élève et le trimestre viennent de l'adresse : le bulletin n'est lu que dans cet établissement.
  const donnees = typeof periode === "string" ? await lireBulletin(etablissementDe(acces), eleveId, periode) : null;
  if (!donnees) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link href={`/direction/bulletins?classe=${donnees.classe.id}&periode=${donnees.periode.id}`} className="link-muted text-sm print:hidden">
        ← {t("retour")}
      </Link>
      <Bulletin donnees={donnees} />
    </div>
  );
}
