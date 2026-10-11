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
export function Fil({ discussionId, messages, action, demo, fichiersPermis, nouveaux = 0 }: { discussionId: string; /** Messages reçus depuis la dernière lecture : le séparateur « Nouveaux messages » se pose devant le premier. */ nouveaux?: number; messages: MessageAffiche[]; action: Action; demo: boolean; /** Enseignants et direction : ils peuvent joindre un fichier. */ fichiersPermis: boolean }) {
  const t = useTranslations("messagerie");
  const router = useRouter();
  const [retour, formAction, envoi] = useActionState(action, undefined);
  const [texte, setTexte] = useState("");
  const [fichiers, setFichiers] = useState<FichierPret[]>([]);
  const fin = useRef<HTMLDivElement>(null);
  const dernier = messages.at(-1)?.id;

  // Envoi optimiste : le message s'affiche tout de suite avec « Envoi… », puis « Envoyé ».
  // En cas de refus, il disparaît et son texte revient dans la zone de saisie.
  const [enAttente, setEnAttente] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);
  // L'action renvoie « ok » à chaque réussite : c'est la fin de l'envoi qui signale un nouveau résultat, pas la valeur.
  const partait = useRef(false);
  useEffect(() => {
    if (envoi) {
      partait.current = true;
      return;
    }
    if (!partait.current) return;
    partait.current = false;
    if (retour === "ok") {
      setFichiers([]);
      setEnvoye(true);
    } else if (enAttente !== null) {
      setTexte(enAttente);
    }
    setEnAttente(null);
  }, [envoi, retour, enAttente]);
  useEffect(() => {
    if (!envoye) return;
    const minuteur = window.setTimeout(() => setEnvoye(false), 4000);
    return () => window.clearTimeout(minuteur);
  }, [envoye]);

  // Le séparateur se pose devant le premier des `nouveaux` derniers messages reçus.
  // Figé à l'ouverture : il ne bouge pas quand la page se relit.
  const [premierNouveau] = useState(() => {
    let reste = nouveaux;
    for (let i = messages.length - 1; i >= 0 && reste > 0; i--) {
      if (!messages[i].deMoi && --reste === 0) return messages[i].id;
    }
    return null;
  });
  const dernierDeMoi = messages.findLast((m) => m.deMoi)?.id;

  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" });
  }, [dernier, enAttente]);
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
          <li key={m.id} className={`flex flex-col gap-1 ${m.id === premierNouveau ? "w-full" : `max-w-[85%] ${m.deMoi ? "items-end self-end" : "items-start self-start"}`}`}>
            {m.id === premierNouveau && (
              <p className="mb-2 flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-mod-absences" role="separator">
                <span aria-hidden className="h-px flex-1 bg-mod-absences/40" />
                {t("nouveauxMessages")}
                <span aria-hidden className="h-px flex-1 bg-mod-absences/40" />
              </p>
            )}
            <div className={`flex max-w-[85%] flex-col gap-1 ${m.deMoi ? "items-end self-end" : "items-start self-start"}`}>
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
            {envoye && enAttente === null && m.id === dernierDeMoi && <p className="text-xs text-ink-muted" role="status">{t("envoye")}</p>}
            </div>
          </li>
        ))}
        {enAttente !== null && (
          <li className="flex max-w-[85%] flex-col items-end gap-1 self-end opacity-70">
            {enAttente && <p className="whitespace-pre-wrap break-words rounded-2xl rounded-ee-md bg-vert px-4 py-2.5 text-sm leading-relaxed text-accent-fg" dir="auto">{enAttente}</p>}
            <p className="text-xs text-ink-muted" role="status">{t("envoi")}</p>
          </li>
        )}
        <div ref={fin} />
      </ol>

      {!demo && (
        // Sur téléphone, la zone de saisie reste collée au-dessus de la barre du bas, donc au-dessus du clavier quand il s'ouvre.
        <form
          action={formAction}
          onSubmit={() => { setEnAttente(texte.trim()); setEnvoye(false); setTexte(""); }}
          className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 rounded-b-xl border-t border-space-border bg-space-surface p-4 sm:px-6 lg:static"
        >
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
              // Pendant l'envoi, le texte parti reste dans le formulaire transmis ; l'écran, lui, est déjà vide.
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              placeholder={t("repondre")}
              className="input min-h-[3rem] flex-1 resize-y"
              dir="auto"
            />
            <button type="submit" disabled={envoi || enAttente !== null || (!texte.trim() && fichiers.length === 0)} className="btn-primary shrink-0">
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
