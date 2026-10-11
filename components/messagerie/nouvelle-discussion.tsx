"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Send } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { DESTINATAIRES_MAX, OBJET_MAX, TEXTE_MAX } from "@/lib/messagerie-regles";
import { JoindreFichiers, type FichierPret } from "./joindre-fichiers";

type Action = (prev: string | undefined, formData: FormData) => Promise<string | undefined>;
type Personne = { id: string; nom: string; detail: string };
type Groupe = { role: string; titre: string; personnes: Personne[] };

/** Choix des destinataires (recherche, cases à cocher par groupe), objet et premier message. */
export function NouvelleDiscussion({ groupes, action, demo, fichiersPermis }: { groupes: Groupe[]; action: Action; demo: boolean; /** Enseignants et direction : ils peuvent joindre un fichier. */ fichiersPermis: boolean }) {
  const t = useTranslations("messagerie");
  const [erreur, formAction, envoi] = useActionState(action, undefined);
  const [choisis, setChoisis] = useState<string[]>([]);
  const [recherche, setRecherche] = useState("");
  const [objet, setObjet] = useState("");
  const [texte, setTexte] = useState("");
  const [fichiers, setFichiers] = useState<FichierPret[]>([]);

  const toutes = groupes.flatMap((g) => g.personnes);
  const parId = new Map(toutes.map((p) => [p.id, p]));
  const cherche = recherche.trim().toLocaleLowerCase();
  const basculer = (id: string) => setChoisis((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= DESTINATAIRES_MAX ? c : [...c, id]));
  const avecFamilles = choisis.length > 1 && choisis.some((id) => groupes.find((g) => g.personnes.some((p) => p.id === id))?.role.match(/^(ELEVE|PARENT)$/));

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <fieldset disabled={demo} className="contents">
        <div className="flex flex-col gap-2">
          <p className="field-label">{t("destinataires")}</p>
          {choisis.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {choisis.map((id) => (
                <li key={id} className="flex items-center gap-1 rounded-full bg-sauge py-1 pe-1 ps-3 text-sm font-semibold text-vert">
                  <input type="hidden" name="destinataires" value={id} />
                  {parId.get(id)?.nom}
                  <button type="button" onClick={() => basculer(id)} aria-label={t("retirer", { nom: parId.get(id)?.nom ?? "" })} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-vert/15">
                    <Icon name="fermer" className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="relative block">
            <span className="sr-only">{t("chercherPersonne")}</span>
            <Icon name="recherche" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t("chercherPersonne")} className="input ps-9" />
          </label>
          <div className="max-h-72 overflow-y-auto rounded-lg border border-space-border">
            {groupes.map((g) => {
              const personnes = g.personnes.filter((p) => !cherche || `${p.nom} ${p.detail}`.toLocaleLowerCase().includes(cherche));
              if (personnes.length === 0) return null;
              return (
                <div key={g.role}>
                  <p className="eyebrow sticky top-0 bg-space-surface2 px-3 py-1.5">{g.titre}</p>
                  <ul>
                    {personnes.map((p) => (
                      <li key={p.id}>
                        <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-sauge/50">
                          <input type="checkbox" checked={choisis.includes(p.id)} onChange={() => basculer(p.id)} />
                          <span className="font-semibold text-ink-primary">{p.nom}</span>
                          {p.detail && <span className="truncate text-ink-secondary">{p.detail}</span>}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          {avecFamilles && <p className="text-xs text-ink-secondary">{t("envoiSepare")}</p>}
        </div>

        <label className="flex flex-col gap-1">
          <span className="field-label">{t("objet")}</span>
          <input name="objet" value={objet} onChange={(e) => setObjet(e.target.value)} maxLength={OBJET_MAX} className="input" dir="auto" />
        </label>

        <label className="flex flex-col gap-1">
          <span className="field-label">{t("message")}</span>
          <textarea name="texte" required={fichiers.length === 0} rows={6} maxLength={TEXTE_MAX} value={texte} onChange={(e) => setTexte(e.target.value)} className="input resize-y" dir="auto" />
        </label>

        {fichiersPermis && <JoindreFichiers fichiers={fichiers} onChange={setFichiers} />}

        {erreur && <p role="alert" className="text-sm text-red-500">{erreur}</p>}
        <button type="submit" disabled={envoi || choisis.length === 0 || (!texte.trim() && fichiers.length === 0)} className="btn-primary w-fit">
          <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {envoi ? t("envoi") : t("envoyer")}
        </button>
      </fieldset>
    </form>
  );
}
