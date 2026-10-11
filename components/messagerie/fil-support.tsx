/** Les messages d'un fil de support, en bulles : à droite ceux de la personne qui lit, à gauche ceux de l'autre. */
export function FilSupportAffiche({ messages, cote, vide }: { messages: { id: string; texte: string; duSupport: boolean; quand: string }[]; /** Qui regarde : le compte, ou l'équipe du support. */ cote: "compte" | "support"; vide: string }) {
  if (messages.length === 0) return <p className="m-auto p-6 text-center text-sm text-ink-muted">{vide}</p>;
  return (
    <ol className="flex flex-col gap-3 p-4 sm:px-6">
      {messages.map((m) => {
        const deMoi = cote === "support" ? m.duSupport : !m.duSupport;
        return (
          <li key={m.id} className={`flex max-w-[85%] flex-col gap-1 ${deMoi ? "items-end self-end" : "items-start self-start"}`}>
            <p className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${deMoi ? "rounded-ee-md bg-vert text-accent-fg" : "rounded-es-md bg-sauge text-ink-primary"}`} dir="auto">{m.texte}</p>
            <span className="text-xs text-ink-muted" dir="ltr">{m.quand}</span>
          </li>
        );
      })}
    </ol>
  );
}
