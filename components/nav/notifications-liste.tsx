import type { Notification } from "@prisma/client";
import { CheckCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { MATIERE_LABELS } from "@/lib/classes-constants";

export function NotificationsListe({
  notifications,
  ouvrirAction,
  toutMarquerLuAction,
}: {
  notifications: Notification[];
  ouvrirAction: (formData: FormData) => Promise<void>;
  toutMarquerLuAction: () => Promise<void>;
}) {
  const nonLues = notifications.filter((notif) => !notif.lu).length;
  const t = useTranslations("notifications");
  const format = useFormatter();

  return (
    <>
      <div className="flex items-center justify-between gap-4 animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        {notifications.length > 0 && (
          <form action={toutMarquerLuAction}>
            <button type="submit" className="btn-ghost text-sm" title={t("infoBulle")}>
              <CheckCheck className="h-4 w-4" />
              {nonLues > 0 ? t("toutLuEffacer") : t("toutEffacer")}
            </button>
          </form>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="card animate-fade-in-up p-6 text-center">
          <p className="text-ink-secondary">
            {t("aucune")}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2 animate-fade-in-up [animation-delay:60ms]">
          {notifications.map((notif) => (
            <li key={notif.id}>
              <form action={ouvrirAction}>
                <input type="hidden" name="id" value={notif.id} />
                <input type="hidden" name="lien" value={notif.lien ?? ""} />
                <button
                  type="submit"
                  className={`card-interactive flex w-full flex-col gap-1 p-4 text-start sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${
                    notif.lu ? "" : "border-neon-cyan/40 bg-space-surface2/80"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {!notif.lu && (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-neon-pink shadow-[0_0_8px_rgba(244,114,182,0.7)]"
                        aria-hidden="true"
                      />
                    )}
                    {notif.matiere && (
                      <span className="badge shrink-0 bg-space-surface2 px-2 text-ink-muted ring-1 ring-space-border">
                        {MATIERE_LABELS[notif.matiere]}
                      </span>
                    )}
                    <span className="text-sm text-ink-primary">{notif.message}</span>
                  </span>
                  <span className="text-xs text-ink-muted sm:shrink-0">
                    {format.dateTime(notif.createdAt, { dateStyle: "short", timeStyle: "short" })}
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
