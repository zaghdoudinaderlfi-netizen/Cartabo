"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { RoomEvent, type Room } from "livekit-client";
import { Send } from "lucide-react";
import { z } from "zod";
import { estProf } from "@/lib/livekit-regles";

// Classe virtuelle, phase 4 : la discussion écrite de la salle. Les messages
// passent par la salle (rien n'est enregistré) ; le prof peut fermer la
// discussion aux élèves, et renvoie l'historique à qui arrive en retard.

export const SUJET_DISCUSSION = "cartabo-discussion";
export const LONGUEUR_MAX = 500;
const HISTORIQUE_MAX = 100;

const message = z.discriminatedUnion("t", [
  z.object({ t: z.literal("msg"), texte: z.string().min(1).max(LONGUEUR_MAX) }),
  // Du prof seulement : discussion ouverte ou fermée aux élèves, et historique pour un retardataire.
  z.object({ t: z.literal("ouverte"), valeur: z.boolean() }),
  z.object({ t: z.literal("historique"), messages: z.array(z.object({ id: z.string().max(80), auteur: z.string().max(120), prof: z.boolean(), texte: z.string().max(LONGUEUR_MAX) })).max(HISTORIQUE_MAX) }),
]);

export type MessageSalle = { id: string; auteur: string; prof: boolean; texte: string; moi?: boolean };

export function useDiscussion({ prof, nomDe }: { prof: boolean; nomDe: (identite: string, nom?: string) => string }) {
  const roomRef = useRef<Room | null>(null);
  const [messages, setMessages] = useState<MessageSalle[]>([]);
  const [ouverte, setOuverte] = useState(true);
  const [nonLus, setNonLus] = useState(0);
  const visible = useRef(false);
  const etat = useRef({ messages, ouverte });
  useEffect(() => {
    etat.current = { messages, ouverte };
  }, [messages, ouverte]);

  const ajouter = useCallback((m: MessageSalle) => {
    setMessages((ms) => [...ms, m].slice(-HISTORIQUE_MAX));
    if (!visible.current && !m.moi) setNonLus((n) => n + 1);
  }, []);

  const envoyerBrut = useCallback(async (contenu: z.infer<typeof message>, destinataires?: string[]) => {
    const room = roomRef.current;
    if (!room || room.state !== "connected") return false;
    return room.localParticipant.sendText(JSON.stringify(contenu), { topic: SUJET_DISCUSSION, ...(destinataires ? { destinationIdentities: destinataires } : {}) }).then(() => true, () => false);
  }, []);

  const brancher = useCallback(
    (room: Room) => {
      roomRef.current = room;
      room.registerTextStreamHandler(SUJET_DISCUSSION, async (lecteur, info) => {
        const texte = await lecteur.readAll().catch(() => "");
        if (texte.length > 60_000) return;
        let lu: z.infer<typeof message>;
        try {
          const r = message.safeParse(JSON.parse(texte));
          if (!r.success) return;
          lu = r.data;
        } catch {
          return;
        }
        const duProf = estProf(info.identity);
        if (lu.t === "msg") {
          // Discussion fermée : le prof ignore les messages d'élèves qui arriveraient quand même.
          if (prof && !duProf && !etat.current.ouverte) return;
          const p = room.remoteParticipants.get(info.identity);
          ajouter({ id: `${info.identity}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, auteur: nomDe(info.identity, p?.name), prof: duProf, texte: lu.texte });
        } else if (duProf && lu.t === "ouverte") {
          setOuverte(lu.valeur);
        } else if (duProf && lu.t === "historique") {
          setMessages(lu.messages);
        }
      });
      if (prof) {
        room.on(RoomEvent.ParticipantConnected, (p) => {
          const { messages: ms, ouverte: o } = etat.current;
          void envoyerBrut({ t: "ouverte", valeur: o }, [p.identity]);
          if (ms.length) void envoyerBrut({ t: "historique", messages: ms.map(({ id, auteur, prof: pr, texte }) => ({ id, auteur, prof: pr, texte })) }, [p.identity]);
        });
      }
    },
    [prof, nomDe, ajouter, envoyerBrut]
  );

  async function envoyer(texte: string, monNom: string) {
    const propre = texte.trim().slice(0, LONGUEUR_MAX);
    if (!propre || (!prof && !ouverte)) return false;
    const ok = await envoyerBrut({ t: "msg", texte: propre });
    if (ok) ajouter({ id: `moi-${Date.now()}`, auteur: monNom, prof, texte: propre, moi: true });
    return ok;
  }
  function basculer() {
    const valeur = !ouverte;
    setOuverte(valeur);
    void envoyerBrut({ t: "ouverte", valeur });
  }
  const marquerVue = useCallback((v: boolean) => {
    visible.current = v;
    if (v) setNonLus(0);
  }, []);

  return { messages, ouverte, nonLus, brancher, envoyer, basculer, marquerVue };
}

export type Discussion = ReturnType<typeof useDiscussion>;

/** Le fil de la discussion et la zone de saisie (dans le panneau de la salle). */
export function FilDiscussion({ discussion: d, prof, monNom }: { discussion: Discussion; prof: boolean; monNom: string }) {
  const t = useTranslations("classe");
  const [saisie, setSaisie] = useState("");
  const fin = useRef<HTMLLIElement>(null);
  const { marquerVue } = d;
  useEffect(() => {
    marquerVue(true);
    return () => marquerVue(false);
  }, [marquerVue]);
  useEffect(() => fin.current?.scrollIntoView({ block: "end" }), [d.messages.length]);
  const peutEcrire = prof || d.ouverte;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {prof && (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-2 border-b border-space-border px-3 text-sm">
          <span className="font-semibold">{t("discussion.ouverteAuxEleves")}</span>
          <input type="checkbox" role="switch" checked={d.ouverte} onChange={d.basculer} className="h-5 w-5 accent-vert" />
        </label>
      )}
      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3" aria-live="polite" aria-label={t("onglets.discussion")}>
        {d.messages.length === 0 && <li className="text-sm text-ink-secondary">{t("discussion.vide")}</li>}
        {d.messages.map((m) => (
          <li key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.moi ? "self-end rounded-ee-sm bg-vert text-craie" : m.prof ? "self-start rounded-es-sm bg-[#2B5C9E] text-white" : "self-start rounded-es-sm bg-space-surface2 text-ink-primary"}`}>
            <span className={`block text-[11px] font-bold ${m.moi || m.prof ? "text-white/80" : "text-ink-muted"}`} dir="auto">{m.moi ? t("vous") : m.auteur}</span>
            <span className="whitespace-pre-wrap break-words" dir="auto">{m.texte}</span>
          </li>
        ))}
        <li ref={fin} aria-hidden />
      </ul>
      {peutEcrire ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await d.envoyer(saisie, monNom)) setSaisie("");
          }}
          className="flex gap-2 border-t border-space-border p-2"
        >
          <input value={saisie} onChange={(e) => setSaisie(e.target.value)} maxLength={LONGUEUR_MAX} placeholder={t("ecrire")} aria-label={t("ecrire")} className="input min-h-11 flex-1" dir="auto" />
          <button type="submit" aria-label={t("envoyer")} className="btn-primary min-h-11 px-3"><Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden /></button>
        </form>
      ) : (
        <p className="border-t border-space-border p-3 text-sm text-ink-secondary">{t("discussion.fermee")}</p>
      )}
    </div>
  );
}
