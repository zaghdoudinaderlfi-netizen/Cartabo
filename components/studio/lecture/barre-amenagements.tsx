"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { ALargeSmall, Calculator, ChevronDown, ChevronUp, Contrast, Footprints, Mic, MicOff, Ruler, SlidersHorizontal, Square, Type, Volume2 } from "lucide-react";
import type { PreferencesLecture } from "@/lib/studio/types";
import { texteALire, voix } from "@/lib/studio/voix";

/** Les quatre tailles de texte (zoom de l'article). */
export const TAILLES = [1, 1.15, 1.3, 1.5] as const;

/** Classes et style que les réglages posent sur l'article. */
export function styleDeLecture(p: PreferencesLecture): { className: string; zoom: number } {
  const classes = [p.police !== "standard" ? `lecture-police-${p.police}` : "", p.interligne ? "lecture-interligne" : "", p.espacement ? "lecture-espacement" : "", p.contraste ? "lecture-contraste" : ""];
  return { className: classes.filter(Boolean).join(" "), zoom: TAILLES[p.taille] ?? 1 };
}

type Reconnaissance = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
type ConstructeurReconnaissance = new () => Reconnaissance;

function reconnaissanceVocale(): ConstructeurReconnaissance | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: ConstructeurReconnaissance; webkitSpeechRecognition?: ConstructeurReconnaissance };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Écrit dans un champ contrôlé par React (la valeur passe par l'événement « input »). */
function ecrireDans(champ: HTMLInputElement | HTMLTextAreaElement, ajout: string) {
  const proto = champ instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  const valeur = champ.value ? `${champ.value.replace(/\s+$/, "")} ${ajout}` : ajout;
  setter?.call(champ, valeur);
  champ.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * Barre d'aménagements du lecteur de devoirs : toujours là, repliable.
 * Taille du texte, police, mise en page (interligne, espacement, règle de
 * lecture, contraste élevé), lecture à voix haute (bloc ou sélection),
 * calculatrice, consignes découpées, dictée vocale (si le navigateur la
 * permet). Les réglages sont gardés pour l'élève par la page (`onChange`).
 */
export function BarreAmenagements({ preferences, onChange, langue, article, calculatrice, enTete = false }: {
  preferences: PreferencesLecture;
  onChange: (p: PreferencesLecture) => void;
  /** Langue du contenu : polices proposées, voix et dictée. */
  langue: "fr" | "ar";
  article: RefObject<HTMLElement | null>;
  calculatrice: boolean;
  /** Dans la barre du haut du lecteur : un bouton, et les réglages en panneau par-dessus le cours. */
  enTete?: boolean;
}) {
  const t = useTranslations("studio.amenagements");
  const p = preferences;
  const maj = (modif: Partial<PreferencesLecture>) => onChange({ ...p, ...modif });
  const [lecture, setLecture] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dictee, setDictee] = useState(false);
  const [dicteePossible, setDicteePossible] = useState(false);
  const [syntheseOk, setSyntheseOk] = useState(true);
  const reconnaissance = useRef<Reconnaissance | null>(null);
  const champ = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [regleY, setRegleY] = useState<number | null>(null);

  useEffect(() => {
    setDicteePossible(!!reconnaissanceVocale());
    setSyntheseOk("speechSynthesis" in window);
  }, []);

  // Dernier champ de réponse touché dans l'article : la dictée y écrit.
  useEffect(() => {
    const el = article.current;
    if (!el) return;
    const retenir = (e: FocusEvent) => {
      const c = e.target;
      if ((c instanceof HTMLTextAreaElement || (c instanceof HTMLInputElement && (c.type === "text" || c.type === ""))) && !c.disabled) champ.current = c;
    };
    el.addEventListener("focusin", retenir);
    return () => el.removeEventListener("focusin", retenir);
  }, [article]);

  // Règle de lecture : une bande qui suit le doigt ou la souris.
  useEffect(() => {
    if (!p.regle) return setRegleY(null);
    const souris = (e: PointerEvent) => setRegleY(e.clientY);
    const doigt = (e: TouchEvent) => e.touches[0] && setRegleY(e.touches[0].clientY);
    window.addEventListener("pointermove", souris);
    window.addEventListener("touchmove", doigt, { passive: true });
    return () => {
      window.removeEventListener("pointermove", souris);
      window.removeEventListener("touchmove", doigt);
    };
  }, [p.regle]);

  // On arrête de lire et de dicter en quittant la page.
  useEffect(() => () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    reconnaissance.current?.stop();
  }, []);

  /** Le bloc à lire : celui qui a le focus, sinon le premier visible à l'écran. */
  const blocCourant = useCallback((): HTMLElement | null => {
    const racine = article.current;
    if (!racine) return null;
    const actif = document.activeElement?.closest<HTMLElement>("[data-bloc]");
    if (actif && racine.contains(actif)) return actif;
    return Array.from(racine.querySelectorAll<HTMLElement>("[data-bloc]")).find((b) => b.getBoundingClientRect().bottom > 140) ?? null;
  }, [article]);

  async function lire() {
    setMessage(null);
    if (lecture) {
      window.speechSynthesis.cancel();
      return setLecture(false);
    }
    const selection = window.getSelection()?.toString().trim();
    const bloc = blocCourant();
    const texte = (selection || (bloc ? texteALire(bloc) : "")).trim().slice(0, 4000);
    if (!texte) return setMessage(t("rienALire"));
    const langueTexte = /[؀-ۿ]/.test(texte) ? "ar" : langue;
    const choisie = (await voix()).find((v) => v.lang.toLowerCase().startsWith(langueTexte));
    if (!choisie) return setMessage(t(langueTexte === "ar" ? "aucuneVoixAr" : "aucuneVoixFr"));
    const enonce = new SpeechSynthesisUtterance(texte);
    enonce.voice = choisie;
    enonce.lang = choisie.lang;
    enonce.rate = 0.95;
    enonce.onend = () => setLecture(false);
    enonce.onerror = () => setLecture(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(enonce);
    setLecture(true);
  }

  function dicter() {
    setMessage(null);
    if (dictee) {
      reconnaissance.current?.stop();
      return;
    }
    const Construire = reconnaissanceVocale();
    if (!Construire) return;
    if (!champ.current || !document.body.contains(champ.current)) return setMessage(t("choisirChamp"));
    const r = new Construire();
    r.lang = langue === "ar" ? "ar-TN" : "fr-FR";
    r.interimResults = false;
    r.continuous = true;
    r.onresult = (e) => {
      const dernier = e.results[e.results.length - 1];
      const texte = dernier?.[0]?.transcript?.trim();
      if (texte && champ.current) ecrireDans(champ.current, texte);
    };
    r.onend = () => setDictee(false);
    r.onerror = () => {
      setDictee(false);
      setMessage(t("dicteeImpossible"));
    };
    reconnaissance.current = r;
    r.start();
    setDictee(true);
  }

  const bouton = (actif: boolean) => `flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${actif ? "border-vert bg-sauge text-vert" : "border-space-border bg-space-surface text-ink-secondary hover:border-vert/50"}`;
  const polices = langue === "ar" ? (["standard", "naskh"] as const) : (["standard", "luciole", "opendyslexic", "atkinson"] as const);

  return (
    <>
      <div role="region" aria-label={t("titre")} className={enTete ? "flex shrink-0 items-center gap-1" : "relative z-30 rounded-2xl md:sticky md:top-2 border border-space-border bg-space-surface/95 p-2 shadow-flottante backdrop-blur"} dir="auto">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => maj({ barreOuverte: !p.barreOuverte })} aria-expanded={p.barreOuverte} aria-label={enTete ? t("titre") : undefined} className={enTete ? `flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold ${p.barreOuverte ? "bg-sauge text-vert" : "text-ink-secondary hover:bg-sauge hover:text-vert"}` : "flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-ink-primary hover:bg-sauge"}>
            <SlidersHorizontal className="h-5 w-5 text-vert" aria-hidden />
            <span className={enTete ? "hidden lg:inline" : ""}>{t("titre")}</span>
            {!enTete && (p.barreOuverte ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />)}
          </button>
          {!p.barreOuverte && syntheseOk && (
            <button type="button" onClick={lire} className={enTete ? `flex h-11 w-11 items-center justify-center rounded-xl ${lecture ? "bg-vert text-craie" : "text-vert hover:bg-sauge"}` : bouton(lecture)} aria-pressed={lecture} aria-label={enTete ? t(lecture ? "arreter" : "lire") : undefined}>
              {lecture ? <Square className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
              {!enTete && <span className="hidden sm:inline">{t(lecture ? "arreter" : "lire")}</span>}
            </button>
          )}
        </div>
        {p.barreOuverte && (
          <div className={enTete ? "fixed inset-x-0 top-14 z-40 flex max-h-[70vh] flex-wrap items-center gap-2 overflow-y-auto border-b border-space-border bg-space-surface p-3 shadow-flottante sm:px-6" : "mt-2 flex flex-wrap items-center gap-2"}>
            <div role="group" aria-label={t("taille")} className="flex items-center gap-1 rounded-xl border border-space-border p-1">
              <ALargeSmall className="ms-1 h-4 w-4 text-ink-muted" aria-hidden />
              {TAILLES.map((_, i) => (
                <button key={i} type="button" onClick={() => maj({ taille: i })} aria-pressed={p.taille === i} aria-label={t("tailleN", { n: i + 1 })} className={`flex h-9 min-w-9 items-center justify-center rounded-lg font-bold ${p.taille === i ? "bg-vert text-craie" : "text-ink-secondary hover:bg-sauge"}`} style={{ fontSize: `${0.75 + i * 0.15}rem` }}>
                  A
                </button>
              ))}
            </div>
            <label className="flex min-h-11 items-center gap-1.5 rounded-xl border border-space-border px-2 text-sm text-ink-secondary">
              <Type className="h-4 w-4" aria-hidden />
              <span className="sr-only">{t("police")}</span>
              <select value={polices.includes(p.police as never) ? p.police : "standard"} onChange={(e) => maj({ police: e.target.value as PreferencesLecture["police"] })} className="min-h-9 bg-transparent font-semibold text-ink-primary outline-none" aria-label={t("police")}>
                {polices.map((x) => <option key={x} value={x}>{t(`polices.${x}`)}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => maj({ interligne: !p.interligne })} aria-pressed={p.interligne} className={bouton(p.interligne)}>{t("interligne")}</button>
            <button type="button" onClick={() => maj({ espacement: !p.espacement })} aria-pressed={p.espacement} className={bouton(p.espacement)}>{t("espacement")}</button>
            <button type="button" onClick={() => maj({ regle: !p.regle })} aria-pressed={p.regle} className={bouton(p.regle)}><Ruler className="h-4 w-4" aria-hidden />{t("regle")}</button>
            <button type="button" onClick={() => maj({ contraste: !p.contraste })} aria-pressed={p.contraste} className={bouton(p.contraste)}><Contrast className="h-4 w-4" aria-hidden />{t("contraste")}</button>
            {syntheseOk && (
              <button type="button" onClick={lire} aria-pressed={lecture} className={bouton(lecture)}>
                {lecture ? <Square className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
                {t(lecture ? "arreter" : "lire")}
              </button>
            )}
            {calculatrice && (
              <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("cartabo:outils", { detail: "calculatrice" }))} className={bouton(false)}>
                <Calculator className="h-4 w-4" aria-hidden />{t("calculatrice")}
              </button>
            )}
            <button type="button" onClick={() => maj({ pasAPas: !p.pasAPas })} aria-pressed={p.pasAPas} className={bouton(p.pasAPas)}><Footprints className="h-4 w-4" aria-hidden />{t("pasAPas")}</button>
            {dicteePossible && (
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={dicter} aria-pressed={dictee} className={bouton(dictee)}>
                {dictee ? <MicOff className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
                {t(dictee ? "arreterDictee" : "dicter")}
              </button>
            )}
            {enTete && (
              <button type="button" onClick={() => maj({ barreOuverte: false })} className="btn-primary ms-auto min-h-11">{t("fermer")}</button>
            )}
          </div>
        )}
        {message && <p role="status" className={enTete ? "fixed inset-x-3 top-16 z-40 rounded-xl bg-attention-fond px-3 py-2 text-sm text-attention-texte shadow-flottante" : "mt-2 rounded-xl bg-attention-fond px-3 py-2 text-sm text-attention-texte"}>{message}</p>}
      </div>
      {regleY !== null && (
        <div aria-hidden className="pointer-events-none fixed inset-x-0 z-40 h-12 -translate-y-1/2 border-y-2 border-vert/60 bg-cuir/20" style={{ top: regleY }} />
      )}
    </>
  );
}
