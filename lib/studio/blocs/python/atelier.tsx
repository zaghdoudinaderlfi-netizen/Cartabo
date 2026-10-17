"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CircleCheck, CircleX, FlaskConical, Loader2, Play, RotateCcw, Square } from "lucide-react";
import { EditeurCode } from "./editeur-code";
import { executer, executerAvecEntrees, type Resultat } from "./moteur";
import { normaliserSortie, programmeAssertion, type PropsPython } from "./schema";

type Ligne = { sorte: "sortie" | "erreur" | "info" | "saisie"; texte: string };
export type ResultatTests = { reussis: number; total: number; details: { id: string; ok: boolean; obtenu: string }[] };

/** Lance les tests de l'enseignant sur un code ; aucun dessin, aucune saisie au clavier. */
export async function lancerTests(props: PropsPython, code: string): Promise<ResultatTests> {
  const details: ResultatTests["details"] = [];
  for (const t of props.tests) {
    if (t.sorte === "sortie") {
      const { resultat, sortie } = await executerAvecEntrees(code, t.entree, props.dureeMax);
      details.push({ id: t.id, ok: resultat.ok && normaliserSortie(sortie) === normaliserSortie(t.attendu), obtenu: resultat.ok ? sortie : texteErreur(resultat) });
    } else {
      const { resultat } = await executerAvecEntrees(programmeAssertion(code, t.attendu), t.entree, props.dureeMax);
      details.push({ id: t.id, ok: resultat.ok, obtenu: resultat.ok ? "" : texteErreur(resultat) });
    }
  }
  return { reussis: details.filter((d) => d.ok).length, total: details.length, details };
}

const texteErreur = (r: Resultat) => (r.ok ? "" : r.sorte === "erreur" ? r.message : r.sorte);

/**
 * L'atelier Python : l'éditeur de code, les boutons Exécuter, Arrêter et
 * Réinitialiser, la console (avec input()), la zone turtle et les tests.
 */
export function Atelier({ props, code, onCode, lectureSeule, onTests, resultatTests }: {
  props: PropsPython;
  code: string;
  onCode?: (code: string) => void;
  lectureSeule?: boolean;
  /** Tests passés : le score part dans la réponse de l'élève. */
  onTests?: (r: ResultatTests) => void;
  resultatTests?: { reussis: number; total: number } | null;
}) {
  const t = useTranslations("studio.blocs.python");
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const cible = `turtle-${id}`;
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [etat, setEtat] = useState<"pret" | "chargement" | "execution" | "tests">("pret");
  const [demande, setDemande] = useState<{ invite: string; repondre: (v: string) => void } | null>(null);
  const [saisie, setSaisie] = useState("");
  const [tests, setTests] = useState<ResultatTests | null>(null);
  const arret = useRef(false);
  const console_ = useRef<HTMLDivElement>(null);

  useEffect(() => {
    console_.current?.scrollTo({ top: console_.current.scrollHeight });
  }, [lignes, demande]);

  const ecrire = (sorte: Ligne["sorte"], texte: string) => setLignes((l) => [...l.slice(-500), { sorte, texte }]);

  async function lancer() {
    arret.current = false;
    setLignes([]);
    setTests(null);
    const zone = document.getElementById(cible);
    zone?.replaceChildren();
    setEtat("chargement");
    let sortie = "";
    const r = await executer({
      code,
      sortie: (txt) => {
        sortie += txt;
        // Une ligne de console par ligne affichée.
        const morceaux = sortie.split("\n");
        sortie = morceaux.pop() ?? "";
        for (const m of morceaux) ecrire("sortie", m);
      },
      lire: (invite) =>
        new Promise<string>((resoudre, rejeter) => {
          if (sortie) {
            ecrire("sortie", sortie);
            sortie = "";
          }
          setDemande({
            invite,
            repondre: (v) => {
              ecrire("saisie", `${invite}${v}`);
              setDemande(null);
              setSaisie("");
              if (arret.current) rejeter(new Error("arrêt"));
              else resoudre(v);
            },
          });
        }),
      cibleTurtle: props.turtle ? cible : null,
      dureeMaxS: props.dureeMax,
      arrete: () => arret.current,
    }).catch(() => ({ ok: false as const, sorte: "erreur" as const, message: t("chargementImpossible") }));
    setEtat("pret");
    setDemande(null);
    if (sortie) ecrire("sortie", sortie);
    if (!r.ok) ecrire(r.sorte === "erreur" ? "erreur" : "info", r.sorte === "erreur" ? r.message : t(r.sorte === "duree" ? "dureeDepassee" : "arrete", { s: props.dureeMax }));
  }

  async function verifierTests() {
    setEtat("tests");
    try {
      const r = await lancerTests(props, code);
      setTests(r);
      onTests?.(r);
    } catch {
      ecrire("erreur", t("chargementImpossible"));
    } finally {
      setEtat("pret");
    }
  }

  const occupe = etat !== "pret";
  const score = tests ?? resultatTests ?? null;

  return (
    <div className="flex flex-col gap-2">
      <EditeurCode valeur={code} onChange={lectureSeule ? undefined : onCode} lectureSeule={lectureSeule} libelle={t("code")} />
      <div className="flex flex-wrap items-center gap-2">
        {occupe && etat !== "tests" ? (
          <button type="button" onClick={() => { arret.current = true; demande?.repondre(""); }} className="btn-secondary min-h-11">
            <Square className="h-4 w-4" aria-hidden />{t("arreter")}
          </button>
        ) : (
          <button type="button" onClick={() => void lancer()} disabled={occupe} className="btn-primary min-h-11">
            <Play className="h-4 w-4" aria-hidden />{t("executer")}
          </button>
        )}
        {!lectureSeule && onCode && (
          <button type="button" disabled={occupe} onClick={() => { if (window.confirm(t("confirmerReinitialiser"))) onCode(props.code); }} className="btn-ghost min-h-11">
            <RotateCcw className="h-4 w-4" aria-hidden />{t("reinitialiser")}
          </button>
        )}
        {props.tests.length > 0 && (
          <button type="button" onClick={() => void verifierTests()} disabled={occupe} className="btn-secondary min-h-11">
            {etat === "tests" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FlaskConical className="h-4 w-4" aria-hidden />}
            {t("lancerTests")}
          </button>
        )}
        {etat === "chargement" && lignes.length === 0 && <span className="text-xs text-ink-muted">{t("enCours")}</span>}
        {score && (
          <span role="status" className={`ms-auto rounded-lg px-2 py-1 text-sm font-bold ${score.reussis === score.total ? "bg-succes-fond text-succes-texte" : "bg-attention-fond text-attention-texte"}`}>
            {t("testsReussis", { reussis: score.reussis, total: score.total })}
          </span>
        )}
      </div>
      <div ref={console_} role="log" aria-live="polite" aria-label={t("console")} dir="ltr" className="max-h-64 min-h-16 overflow-y-auto rounded-xl bg-encre p-3 text-left font-mono text-sm text-craie">
        {lignes.length === 0 && !demande && <span className="text-craie/50">{t("consoleVide")}</span>}
        {lignes.map((l, i) => (
          <div key={i} className={`whitespace-pre-wrap break-words ${l.sorte === "erreur" ? "text-[#ff9b8f]" : l.sorte === "info" ? "text-[#f2c81e]" : l.sorte === "saisie" ? "text-[#9fd6ff]" : ""}`}>{l.texte || " "}</div>
        ))}
        {demande && (
          <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); demande.repondre(saisie); }}>
            <label htmlFor={`saisie-${id}`} className="whitespace-pre">{demande.invite}</label>
            <input id={`saisie-${id}`} autoFocus value={saisie} onChange={(e) => setSaisie(e.target.value)} className="min-w-0 flex-1 rounded bg-white/10 px-1 text-craie outline-none focus:ring-2 focus:ring-[#9fd6ff]" autoComplete="off" spellCheck={false} />
          </form>
        )}
      </div>
      {props.turtle && <div id={cible} aria-label={t("dessin")} role="img" dir="ltr" className="mx-auto w-fit overflow-hidden rounded-xl border border-space-border bg-white empty:hidden" />}
      {tests && tests.details.some((d) => !d.ok) && (
        <ul className="flex flex-col gap-1 text-sm">
          {props.tests.map((test, i) => {
            const d = tests.details.find((x) => x.id === test.id);
            return (
              <li key={test.id} className="flex items-start gap-2">
                {d?.ok ? <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-succes-texte" aria-hidden /> : <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-erreur-texte" aria-hidden />}
                <span className="min-w-0 flex-1">
                  <span className="font-semibold text-ink-primary">{t("testN", { n: i + 1 })}</span>
                  {!d?.ok && <span className="block whitespace-pre-wrap font-mono text-xs text-ink-secondary" dir="ltr">{test.sorte === "assertion" ? test.attendu : t("attendu", { attendu: test.attendu })}{d?.obtenu ? `\n→ ${d.obtenu}` : ""}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
