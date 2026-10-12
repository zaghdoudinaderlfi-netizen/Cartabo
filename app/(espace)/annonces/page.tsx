import { getFormatter, getTranslations } from "next-intl/server";
import { exigerConnexion } from "@/lib/acces";
import { listerAnnoncesRecues } from "@/lib/annonces";
import { marquerNotificationsLues } from "@/lib/notifications";
import { IconeModule } from "@/components/ui/icone-module";

const BADGE = { NORMALE: "", IMPORTANTE: "badge bg-attention-fond text-attention-texte", URGENTE: "badge bg-erreur-fond text-erreur-texte" } as const;

/** Annonces de l'établissement adressées au compte connecté. Ouvrir la page marque leurs notifications comme lues. */
export default async function AnnoncesPage() {
  const acces = await exigerConnexion();
  const [t, format, annonces] = await Promise.all([getTranslations("annonces"), getFormatter(), listerAnnoncesRecues(acces)]);
  if (!acces.isDemo) await marquerNotificationsLues(acces.id, { type: "ANNONCE" });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="page-title animate-fade-in-up">{t("titre")}</h1>
      {annonces.length === 0 ? (
        <p className="card animate-fade-in-up p-6 text-center text-ink-secondary">{t("aucuneRecue")}</p>
      ) : (
        <ul className="flex animate-fade-in-up flex-col gap-3">
          {annonces.map((a) => (
            <li key={a.id} className="card flex items-start gap-4 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mod-messages-fond text-mod-messages">
                <IconeModule icone="annonces" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-heading text-lg font-bold text-ink-primary">
                  <span dir="auto">{a.titre}</span>
                  {a.priorite !== "NORMALE" && <span className={BADGE[a.priorite]}>{t(`priorites.${a.priorite}`)}</span>}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-secondary" dir="auto">{a.texte}</p>
                <p className="mt-2 text-xs text-ink-muted">{format.dateTime(a.createdAt, { dateStyle: "long", timeStyle: "short" })}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
