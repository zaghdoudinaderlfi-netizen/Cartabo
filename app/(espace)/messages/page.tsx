import { MessagesSquare } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { exigerConnexion } from "@/lib/acces";

// Aucune discussion ouverte : la liste suffit sur téléphone, un repère à droite sur ordinateur.
export default async function MessagesPage() {
  await exigerConnexion();
  const t = await getTranslations("messagerie");
  return (
    <section className="card hidden min-h-[28rem] flex-col items-center justify-center gap-3 p-10 text-center lg:flex">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-mod-messages-fond text-mod-messages">
        <MessagesSquare className="h-8 w-8" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="font-heading text-lg font-bold text-ink-primary">{t("aucuneSelection")}</p>
      <p className="max-w-sm text-sm text-ink-secondary">{t("aucuneSelectionAide")}</p>
    </section>
  );
}
