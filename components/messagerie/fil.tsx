"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { formaterTaille } from "@/lib/fichiers";
import { TEXTE_MAX } from "@/lib/messagerie-regles";
import { JoindreFichiers, type FichierPret } from "./joindre-fichiers";
import { Signaler } from "./signaler";

type Action = (prev: string | undefined, formData: FormData) => Promise<string | undefined>;
export type MessageAffiche = { id: string; texte: string; quand: string; deMoi: boolean; auteur: string; signale: boolean; fichiers: { id: string; nom: string; taille: number }[] };

/** Les messages d'une discussion et la zone de réponse. La page se relit seule toutes les vingt secondes. */
export function Fil({ discussionId, messages, action, demo, fichiersPermis }: { discussionId: string; messages: MessageAffiche[]; action: Action; demo: boolean; /** Enseignants et direction : ils peuvent joindre un fichier. */ fichiersPermis: boolean }) {
  const t = useTranslations("messagerie");
  const router = useRouter();
  const [retour, formAction, envoi] = useActionState(action, undefined);
  const [texte, setTexte] = useState("");
  const [fichiers, setFichiers] = useState<FichierPret[]>([]);
  const fin = useRef<HTMLDivElement>(null);
  const dernier = messages.at(-1)?.id;

  // Envoi réussi : la zone se vide. `retour` change de référence à chaque envoi.
  const [vu, setVu] = useState(retour);
  if (retour !== vu) {
    setVu(retour);
    if (retour === "ok") {
      setTexte("");
      setFichiers([]);
    }
  }

  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" });
  }, [dernier]);
  useEffect(() => {
    const minuteur = window.setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 20_000);
    return () => window.clearInterval(minuteur);
  }, [router]);

  return (
    <>
      <ol className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 sm:px-6" aria-label={t("messages")}>
        {messages.map((m) => (
          <li key={m.id} className={`flex max-w-[85%] flex-col gap-1 ${m.deMoi ? "items-end self-end" : "items-start self-start"}`}>
            <p className="text-xs text-ink-muted">
              {!m.deMoi && <span className="font-bold text-ink-secondary">{m.auteur} · </span>}
              <span dir="ltr">{m.quand}</span>
            </p>
            {m.texte && (
              <p className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.deMoi ? "rounded-ee-md bg-vert text-accent-fg" : "rounded-es-md bg-sauge text-ink-primary"}`} dir="auto">
                {m.texte}
              </p>
            )}
            {m.fichiers.map((f) => (
              // Lien simple, pas un lien Next.js : la route vérifie l'accès puis renvoie vers le stockage.
              <a key={f.id} href={`/api/messages/fichiers/${f.id}`} download className="flex max-w-full items-center gap-2 rounded-xl border border-space-border bg-space-surface px-3 py-2 text-sm font-semibold text-ink-primary hover:border-vert/50">
                <Icon name="documents" className="h-4 w-4 shrink-0 text-mod-cahier" aria-hidden />
                <span className="truncate" dir="auto">{f.nom}</span>
                <span className="shrink-0 text-xs font-normal text-ink-muted" dir="ltr">{formaterTaille(f.taille)}</span>
              </a>
            ))}
            {!m.deMoi && !demo && <Signaler messageId={m.id} dejaSignale={m.signale} />}
          </li>
        ))}
        <div ref={fin} />
      </ol>

      {!demo && (
        <form action={formAction} className="flex flex-col gap-2 border-t border-space-border p-4 sm:px-6">
          <input type="hidden" name="discussionId" value={discussionId} />
          {fichiersPermis && <JoindreFichiers fichiers={fichiers} onChange={setFichiers} />}
          <label htmlFor="reponse" className="sr-only">{t("repondre")}</label>
          <div className="flex items-end gap-2">
            <textarea
              id="reponse"
              name="texte"
              required={fichiers.length === 0}
              rows={2}
              maxLength={TEXTE_MAX}
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              placeholder={t("repondre")}
              className="input min-h-[3rem] flex-1 resize-y"
              dir="auto"
            />
            <button type="submit" disabled={envoi || (!texte.trim() && fichiers.length === 0)} className="btn-primary shrink-0">
              <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
              {envoi ? t("envoi") : t("envoyer")}
            </button>
          </div>
          {retour && retour !== "ok" && <p role="alert" className="text-sm text-red-500">{retour}</p>}
        </form>
      )}
    </>
  );
}
