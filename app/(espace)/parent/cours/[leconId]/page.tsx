import { notFound } from "next/navigation";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { leconPourLeParent } from "@/lib/cours";
import { LectureLecon } from "@/components/cours/lecture-lecon";

/** Une leçon publiée pour la classe d'un enfant lié à ce parent. Toute autre leçon : introuvable. */
export default async function LeconParentPage({ params }: { params: Promise<{ leconId: string }> }) {
  const acces = await exigerRole("PARENT");
  const lecon = await leconPourLeParent(etablissementDe(acces), acces.id, (await params).leconId);
  if (!lecon) notFound();
  return <LectureLecon lecon={lecon} base="/parent/cours" />;
}
