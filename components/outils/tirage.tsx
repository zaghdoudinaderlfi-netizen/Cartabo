"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Dices, Users } from "lucide-react";
import { faireGroupes, tirer, TAILLE_MAX_GROUPE, TAILLE_MIN_GROUPE } from "@/lib/tirage-regles";

type Eleve = { id: string; nom: string };
type Classe = { id: string; nom: string; eleves: Eleve[] };

/**
 * Tirage au sort et groupes au hasard, à partir de la liste d'une classe. Tout
 * se passe dans le navigateur : rien n'est envoyé ni enregistré.
 */
export function Tirage({ classes }: { classes: Classe[] }) {
  const t = useTranslations("tirage");
  const [classeId, setClasseId] = useState(classes[0]?.id ?? "");
  const [absents, setAbsents] = useState<Set<string>>(new Set());
  const [sansRemise, setSansRemise] = useState(true);
  const [passes, setPasses] = useState<string[]>([]);
  const [tire, setTire] = useState<string | null>(null);
  const [fini, setFini] = useState(false);
  const [taille, setTaille] = useState(3);
  const [groupes, setGroupes] = useState<string[][] | null>(null);

  const classe = classes.find((c) => c.id === classeId) ?? classes[0];
  const presents = useMemo(() => (classe?.eleves ?? []).filter((e) => !absents.has(e.id)), [classe, absents]);
  const nom = (id: string) => classe?.eleves.find((e) => e.id === id)?.nom ?? "";

  function repartir() {
    setPasses([]);
    setTire(null);
    setFini(false);
    setGroupes(null);
  }

  function changerClasse(id: string) {
    setClasseId(id);
    setAbsents(new Set());
    repartir();
  }

  function basculer(id: string) {
    setAbsents((precedent) => {
      const suivant = new Set(precedent);
      if (suivant.has(id)) suivant.delete(id);
      else suivant.add(id);
      return suivant;
    });
    setGroupes(null);
  }

  function tirerUnEleve() {
    const choisi = tirer(presents.map((e) => e.id), new Set(sansRemise ? passes : []));
    if (!choisi) {
      setTire(null);
      setFini(true);
      return;
    }
    setTire(choisi);
    if (sansRemise) setPasses((p) => [...p, choisi]);
  }

  if (!classe) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
      <section className="card p-5">
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("classe")}</span>
          <select value={classe.id} onChange={(e) => changerClasse(e.target.value)} className="input">
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.nom}</option>
            ))}
          </select>
        </label>
        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-ink-primary" aria-live="polite">{t("presents", { n: presents.length })}</p>
          {absents.size > 0 && (
            <button type="button" className="link-muted text-sm" onClick={() => { setAbsents(new Set()); setGroupes(null); }}>{t("tousCocher")}</button>
          )}
        </div>
        {classe.eleves.length === 0 ? (
          <p className="mt-2 text-sm text-ink-secondary">{t("aucunEleve")}</p>
        ) : (
          <ul className="mt-2 flex max-h-96 flex-col overflow-y-auto">
            {classe.eleves.map((e) => (
              <li key={e.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm text-ink-primary hover:bg-sauge/50 sm:min-h-9">
                  <input type="checkbox" checked={!absents.has(e.id)} onChange={() => basculer(e.id)} />
                  <span className={absents.has(e.id) ? "text-ink-muted line-through" : ""}>{e.nom}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card flex flex-col p-5">
        <h2 className="section-title mb-4 flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mod-absences-fond text-mod-absences"><Dices className="h-5 w-5" strokeWidth={1.75} aria-hidden /></span>
          {t("tirage.titre")}
        </h2>
        <div className="flex min-h-32 flex-1 items-center justify-center rounded-lg bg-sauge/60 p-4 text-center" aria-live="assertive">
          {tire ? (
            <p key={tire + passes.length} className="animate-pop-in font-heading text-3xl font-extrabold text-vert">{nom(tire)}</p>
          ) : (
            <p className="text-sm text-ink-secondary">{t(fini ? "tirage.tousPasses" : "tirage.attente")}</p>
          )}
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-ink-primary">
          <input type="checkbox" checked={sansRemise} onChange={(e) => { setSansRemise(e.target.checked); setPasses([]); setFini(false); }} />
          {t("tirage.sansRemise")}
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={presents.length === 0} onClick={tirerUnEleve}>{t(tire ? "tirage.suivant" : "tirage.tirer")}</button>
          {(passes.length > 0 || fini) && <button type="button" className="btn-secondary" onClick={repartir}>{t("tirage.recommencer")}</button>}
        </div>
        {sansRemise && passes.length > 0 && <p className="mt-3 text-xs text-ink-muted">{t("tirage.dejaPasses", { noms: passes.map(nom).join(" · ") })}</p>}
      </section>

      <section className="card flex flex-col p-5">
        <h2 className="section-title mb-4 flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mod-cours-fond text-mod-cours"><Users className="h-5 w-5" strokeWidth={1.75} aria-hidden /></span>
          {t("groupes.titre")}
        </h2>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="field-label">{t("groupes.taille")}</span>
            <input type="number" min={TAILLE_MIN_GROUPE} max={TAILLE_MAX_GROUPE} value={taille} onChange={(e) => setTaille(Number(e.target.value))} className="input w-24" dir="ltr" />
          </label>
          <button type="button" className="btn-primary" disabled={presents.length === 0} onClick={() => setGroupes(faireGroupes(presents.map((e) => e.id), taille))}>
            {t(groupes ? "groupes.reformer" : "groupes.former")}
          </button>
        </div>
        {groupes ? (
          <ol className="mt-4 flex flex-col gap-2" aria-live="polite">
            {groupes.map((g, i) => (
              <li key={i} className="rounded-lg border border-space-border p-3">
                <p className="eyebrow mb-1">{t("groupes.groupe", { n: i + 1 })}</p>
                <p className="text-sm text-ink-primary">{g.map(nom).join(" · ")}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-ink-secondary">{t("groupes.attente")}</p>
        )}
      </section>
    </div>
  );
}
