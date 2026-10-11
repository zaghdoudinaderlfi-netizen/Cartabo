import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { isoler } from "@/i18n/config";
import { exigerConnexion } from "@/lib/acces";
import { lireDiscussion } from "@/lib/messagerie";
import { formaterDateHeure, peutJoindreUnFichier } from "@/lib/messagerie-regles";
import { PAGE_MESSAGES } from "@/lib/roles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { Fil } from "@/components/messagerie/fil";
import { repondreAction } from "../actions";

export default async function DiscussionPage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerConnexion();
  const { id } = await params;
  const [t, tr, langue, discussion] = await Promise.all([getTranslations("messagerie"), getTranslations("roles"), getLocale(), lireDiscussion(acces, id)]);
  // Inconnue, ou d'un autre : même réponse, pour ne rien révéler.
  if (!discussion) notFound();

  const noms = new Map(discussion.participants.map((u) => [u.id, nomCompletLocalise(langue, u)]));
  const autres = discussion.participants.filter((u) => u.id !== acces.id);

  return (
    <section className="card flex min-h-[28rem] flex-col lg:h-[calc(100vh-7rem)]">
      <header className="flex flex-col gap-1 border-b border-space-border p-4 sm:px-6">
        <Link href={PAGE_MESSAGES} className="link-muted mb-1 w-fit text-sm font-medium lg:hidden">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retourListe")}
        </Link>
        <h1 className="section-title" dir="auto">{discussion.objet || t("sansObjet")}</h1>
        <p className="text-sm text-ink-secondary">
          {autres.length === 0
            ? t("seul")
            : autres.map((u) => `${noms.get(u.id)} (${u.role === "ELEVE" && u.classe ? isoler(u.classe.nom) : tr(u.role)})`).join(" · ")}
        </p>
      </header>
      <Fil
        discussionId={discussion.id}
        nouveaux={discussion.nouveaux}
        demo={acces.isDemo}
        fichiersPermis={peutJoindreUnFichier(acces.role)}
        action={repondreAction}
        messages={discussion.messages.map((m) => ({
          id: m.id,
          texte: m.texte,
          quand: formaterDateHeure(langue, m.createdAt),
          deMoi: m.auteurId === acces.id,
          auteur: (m.auteurId && noms.get(m.auteurId)) || t("compteSupprime"),
          signale: m.signalements.length > 0,
          fichiers: m.fichiers.map((f) => ({ id: f.id, nom: f.nom, taille: f.taille })),
        }))}
      />
    </section>
  );
}
