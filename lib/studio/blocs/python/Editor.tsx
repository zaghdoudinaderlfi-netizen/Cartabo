"use client";

import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import { Atelier } from "./atelier";
import { TESTS_MAX, type PropsPython, type TestPython } from "./schema";

/** Consigne, code de départ (essayé ici même), tests. */
export function Editor({ props, onChange }: EditorProps<PropsPython>) {
  const t = useTranslations("studio.blocs.python");
  const majTest = (id: string, modif: Partial<TestPython>) => onChange({ ...props, tests: props.tests.map((x) => (x.id === id ? { ...x, ...modif } : x)) });
  const libre = () => {
    const pris = new Set(props.tests.map((x) => x.id));
    let n = 1;
    while (pris.has(`t${n}`)) n++;
    return `t${n}`;
  };
  return (
    <div className="flex flex-col gap-3">
      <textarea value={props.consigne} maxLength={2000} rows={2} onChange={(e) => onChange({ ...props, consigne: e.target.value })} placeholder={t("consigneExemple")} aria-label={t("consigne")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <p className="text-xs font-semibold text-ink-secondary">{t("codeDepart")}</p>
      <Atelier props={props} code={props.code} onCode={(code) => onChange({ ...props, code })} />
      <div className="flex flex-col gap-2 rounded-xl border border-space-border p-3">
        <p className="text-sm font-bold text-ink-primary">{t("tests")}</p>
        <p className="text-xs text-ink-muted">{t("testsAide")}</p>
        {props.tests.map((test, i) => (
          <div key={test.id} className="flex flex-col gap-2 rounded-lg bg-space-surface2 p-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-ink-primary">{t("testN", { n: i + 1 })}</span>
              <select value={test.sorte} onChange={(e) => majTest(test.id, { sorte: e.target.value === "assertion" ? "assertion" : "sortie" })} className="input min-h-11 w-auto" aria-label={t("sorteTest")}>
                <option value="sortie">{t("sortes.sortie")}</option>
                <option value="assertion">{t("sortes.assertion")}</option>
              </select>
              <button type="button" onClick={() => onChange({ ...props, tests: props.tests.filter((x) => x.id !== test.id) })} aria-label={t("retirerTest", { n: i + 1 })} className="ms-auto flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary hover:text-erreur-texte"><Trash2 className="h-4 w-4" aria-hidden /></button>
            </div>
            {test.sorte === "sortie" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Champ libelle={t("entree")} aide={t("entreeAide")}>
                  <textarea value={test.entree} maxLength={2000} rows={2} onChange={(e) => majTest(test.id, { entree: e.target.value })} className="input font-mono text-sm" dir="ltr" />
                </Champ>
                <Champ libelle={t("sortieAttendue")}>
                  <textarea value={test.attendu} maxLength={2000} rows={2} onChange={(e) => majTest(test.id, { attendu: e.target.value })} className="input font-mono text-sm" dir="ltr" />
                </Champ>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <Champ libelle={t("assertion")} aide={t("assertionAide")}>
                  <input value={test.attendu} maxLength={2000} onChange={(e) => majTest(test.id, { attendu: e.target.value })} placeholder="carre(3) == 9" className="input font-mono text-sm" dir="ltr" />
                </Champ>
                <Champ libelle={t("entree")} aide={t("entreeAide")}>
                  <textarea value={test.entree} maxLength={2000} rows={1} onChange={(e) => majTest(test.id, { entree: e.target.value })} className="input font-mono text-sm" dir="ltr" />
                </Champ>
              </div>
            )}
          </div>
        ))}
        {props.tests.length < TESTS_MAX && (
          <button type="button" onClick={() => onChange({ ...props, tests: [...props.tests, { id: libre(), sorte: "sortie", entree: "", attendu: "" }] })} className="flex min-h-11 w-fit items-center gap-1 rounded-lg px-3 text-sm font-semibold text-vert hover:bg-sauge">
            <Plus className="h-4 w-4" aria-hidden />{t("ajouterTest")}
          </button>
        )}
      </div>
    </div>
  );
}

/** Réglages : durée maximale, zone turtle. */
export function Reglages({ props, onChange }: EditorProps<PropsPython>) {
  const t = useTranslations("studio.blocs.python");
  return (
    <div className="flex flex-col gap-3">
      <Champ libelle={t("dureeMax")} aide={t("dureeMaxAide")}>
        <input type="number" min={1} max={60} value={props.dureeMax} onChange={(e) => onChange({ ...props, dureeMax: Math.max(1, Math.min(60, Math.round(Number(e.target.value) || 1))) })} className="input" />
      </Champ>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={props.turtle} onChange={(e) => onChange({ ...props, turtle: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
        {t("turtle")}
      </label>
    </div>
  );
}
