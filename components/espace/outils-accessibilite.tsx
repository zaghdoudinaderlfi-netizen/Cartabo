"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ALargeSmall, Delete, Keyboard, Sparkles, Calculator as CalculatorIcon, Contrast, Minus, MoveHorizontal, Pause, Play, Volume2 } from "lucide-react";
import { Icon } from "@/components/ui/Icon";

const CLE_ACCESSIBILITE = "lfi-accessibilite";
const PALIERS_ZOOM = [100, 115, 130, 145, 160];

/**
 * Outils d'accessibilité ouverts à TOUS les élèves, sur toute l'appli — pas
 * seulement les pages de cours en HTML brut, où ces mêmes outils existent
 * déjà sous forme de JS injecté (voir injecterWidgetAccessibilite,
 * injecterWidgetLectureVoixHaute, injecterCalculatrice dans
 * lib/cours-interactif.ts, dont ce composant reprend le fonctionnement).
 * Un seul bouton flottant (plutôt que trois) pour ne pas encombrer le
 * tableau de bord ; les trois outils sont regroupés en sections repliables
 * dans le même panneau.
 *
 * Le zoom/contraste partage volontairement la clé localStorage
 * `lfi-accessibilite` avec les pages de cours : un même réglage garde un
 * rendu cohérent qu'on soit sur le tableau de bord ou dans un cours.
 */
export function OutilsAccessibilite({ calculatrice = "toujours" }: { /** « selonLaPage » : la calculatrice n'apparaît que dans les contenus d'une matière qui l'autorise (élève sans aménagement). */ calculatrice?: "toujours" | "selonLaPage" }) {
  const t = useTranslations("accessibilite");
  const pathname = usePathname();
  const [ouvert, setOuvert] = useState(false);
  const [section, setSection] = useState<null | "affichage" | "lecture" | "clavier" | "calculatrice">(null);
  // La page d'un contenu dont la matière autorise la calculatrice porte un repère (components/espace/calculatrice-de-la-matiere.tsx).
  // Dernier champ de texte où l'on a cliqué : le clavier y écrit. Suivi ici, et non dans la section du clavier, parce que le champ est choisi AVANT d'ouvrir le panneau.
  const champ = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const TYPES = ["text", "search", "url", "tel", "email", ""];
    function retenir(e: FocusEvent) {
      const cible = e.target;
      const texte = cible instanceof HTMLTextAreaElement || (cible instanceof HTMLInputElement && TYPES.includes(cible.type));
      if (texte && !cible.readOnly && !cible.disabled) champ.current = cible;
    }
    document.addEventListener("focusin", retenir);
    return () => document.removeEventListener("focusin", retenir);
  }, []);
  // Un autre écran (barre d'aménagements du lecteur de devoirs) peut ouvrir une section : événement « cartabo:outils ».
  useEffect(() => {
    const ouvrir = (e: Event) => {
      const voulu = (e as CustomEvent<string>).detail;
      if (voulu === "calculatrice" || voulu === "affichage" || voulu === "lecture" || voulu === "clavier") {
        setOuvert(true);
        setSection(voulu);
      }
    };
    window.addEventListener("cartabo:outils", ouvrir);
    return () => window.removeEventListener("cartabo:outils", ouvrir);
  }, []);
  const [calculatriceIci, setCalculatriceIci] = useState(calculatrice === "toujours");
  useEffect(() => {
    setCalculatriceIci(calculatrice === "toujours" || !!document.querySelector("[data-calculatrice]"));
  }, [calculatrice, pathname, ouvert]);

  const [pret, setPret] = useState(false);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [contraste, setContraste] = useState(false);
  const [espacement, setEspacement] = useState(false);
  const [largeurReduite, setLargeurReduite] = useState(false);
  const [regle, setRegle] = useState(false);

  useEffect(() => {
    let zoomIndexInit = 0;
    let contrasteInit = false;
    let espacementInit = false;
    let largeurInit = false;
    let regleInit = false;
    try {
      const sauvegarde = JSON.parse(localStorage.getItem(CLE_ACCESSIBILITE) || "{}");
      if (
        typeof sauvegarde.zoomIndex === "number" &&
        sauvegarde.zoomIndex >= 0 &&
        sauvegarde.zoomIndex < PALIERS_ZOOM.length
      ) {
        zoomIndexInit = sauvegarde.zoomIndex;
      }
      if (typeof sauvegarde.contraste === "boolean") contrasteInit = sauvegarde.contraste;
      if (typeof sauvegarde.espacement === "boolean") espacementInit = sauvegarde.espacement;
      if (typeof sauvegarde.largeurReduite === "boolean") largeurInit = sauvegarde.largeurReduite;
      if (typeof sauvegarde.regle === "boolean") regleInit = sauvegarde.regle;
    } catch {
      // Stockage indisponible (navigation privée...) — réglages par défaut.
    }
    setZoomIndex(zoomIndexInit);
    setContraste(contrasteInit);
    setEspacement(espacementInit);
    setLargeurReduite(largeurInit);
    setRegle(regleInit);
    setPret(true);

    return () => {
      document.body.style.zoom = "";
      document.documentElement.classList.remove(
        "lfi-contraste-eleve",
        "lfi-espacement-eleve",
        "lfi-largeur-reduite-eleve"
      );
    };
  }, []);

  useEffect(() => {
    if (!pret) return;
    document.body.style.zoom = `${PALIERS_ZOOM[zoomIndex]}%`;
    document.documentElement.classList.toggle("lfi-contraste-eleve", contraste);
    document.documentElement.classList.toggle("lfi-espacement-eleve", espacement);
    document.documentElement.classList.toggle("lfi-largeur-reduite-eleve", largeurReduite);
    try {
      // `concentration` n'existe que sur les pages de cours : on le relit
      // pour ne pas l'effacer en réécrivant les autres réglages.
      const existant = JSON.parse(localStorage.getItem(CLE_ACCESSIBILITE) || "{}");
      localStorage.setItem(
        CLE_ACCESSIBILITE,
        JSON.stringify({
          zoomIndex,
          contraste,
          espacement,
          largeurReduite,
          regle,
          concentration: existant.concentration === true,
        })
      );
    } catch {
      // Sans conséquence — le réglage reste actif pour la session en cours.
    }
  }, [zoomIndex, contraste, espacement, largeurReduite, regle, pret]);

  function basculerSection(nom: "affichage" | "lecture" | "clavier" | "calculatrice") {
    setSection((actuelle) => (actuelle === nom ? null : nom));
  }

  return (
    <div className="fixed bottom-20 end-4 z-40 lg:bottom-4">
      {ouvert && (
        <div className="card absolute bottom-full end-0 mb-2 w-72 max-w-[calc(100vw-2rem)] animate-fade-in-up p-3 text-ink-primary">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-sm font-bold">{t("titre")}</p>
            <button
              type="button"
              onClick={() => setOuvert(false)}
              aria-label={t("fermer")}
              className="rounded-lg p-1 text-ink-secondary hover:bg-space-surface2 hover:text-ink-primary"
            >
              <Icon name="fermer" className="h-4 w-4" />
            </button>
          </div>

          <SectionAffichage
            actif={section === "affichage"}
            onToggle={() => basculerSection("affichage")}
            zoomIndex={zoomIndex}
            setZoomIndex={setZoomIndex}
            contraste={contraste}
            setContraste={setContraste}
            espacement={espacement}
            setEspacement={setEspacement}
            largeurReduite={largeurReduite}
            setLargeurReduite={setLargeurReduite}
            regle={regle}
            setRegle={setRegle}
          />
          <SectionLecture actif={section === "lecture"} onToggle={() => basculerSection("lecture")} />
          <SectionClavier actif={section === "clavier"} onToggle={() => basculerSection("clavier")} champ={champ} />
          {calculatriceIci && (
            <SectionCalculatrice
              actif={section === "calculatrice"}
              onToggle={() => basculerSection("calculatrice")}
            />
          )}
        </div>
      )}

      {regle && <RegleDeLecture zoomPourcent={PALIERS_ZOOM[zoomIndex]} />}

      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-label={t("titre")}
        aria-expanded={ouvert}
        className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-neon-cyan/50 bg-space-surface text-ink-primary shadow-glow-soft transition-transform hover:scale-105"
      >
        <Sparkles className="h-6 w-6" />
      </button>
    </div>
  );
}

function SectionAffichage({
  actif,
  onToggle,
  zoomIndex,
  setZoomIndex,
  contraste,
  setContraste,
  espacement,
  setEspacement,
  largeurReduite,
  setLargeurReduite,
  regle,
  setRegle,
}: {
  actif: boolean;
  onToggle: () => void;
  zoomIndex: number;
  setZoomIndex: React.Dispatch<React.SetStateAction<number>>;
  contraste: boolean;
  setContraste: React.Dispatch<React.SetStateAction<boolean>>;
  espacement: boolean;
  setEspacement: React.Dispatch<React.SetStateAction<boolean>>;
  largeurReduite: boolean;
  setLargeurReduite: React.Dispatch<React.SetStateAction<boolean>>;
  regle: boolean;
  setRegle: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const t = useTranslations("accessibilite");
  return (
    <div className="border-b border-space-border py-2">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between text-sm font-medium"
      >
        <span className="flex items-center gap-2">
          <ALargeSmall className="h-4 w-4" /> {t("affichage")}
        </span>
        <span className="text-xs text-ink-muted">{actif ? "−" : "+"}</span>
      </button>
      {actif && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-space-border bg-space-surface2/60 px-2 py-1.5">
            <button
              type="button"
              aria-label={t("reduire")}
              onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
              className="rounded-md p-1 hover:bg-space-surface2"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-ink-secondary">{PALIERS_ZOOM[zoomIndex]}%</span>
            <button
              type="button"
              aria-label={t("agrandir")}
              onClick={() => setZoomIndex((i) => Math.min(PALIERS_ZOOM.length - 1, i + 1))}
              className="rounded-md p-1 hover:bg-space-surface2"
            >
              <Icon name="ajouter" className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setContraste((c) => !c)}
            aria-pressed={contraste}
            className={`btn-secondary justify-start text-xs ${contraste ? "border-neon-cyan text-neon-cyan" : ""}`}
          >
            <Contrast className="h-4 w-4" /> {t("contraste")}
          </button>
          {[
            { actif: espacement, set: setEspacement, label: t("espacement") },
            { actif: largeurReduite, set: setLargeurReduite, label: t("largeur") },
            { actif: regle, set: setRegle, label: t("regle") },
          ].map(({ actif: on, set, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => set((v) => !v)}
              aria-pressed={on}
              className={`btn-secondary justify-start text-xs ${on ? "border-neon-cyan text-neon-cyan" : ""}`}
            >
              <MoveHorizontal className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Règle de lecture : deux bandes sombres qui laissent une fenêtre claire
 * autour du pointeur (souris ou doigt). Coordonnées divisées par le zoom
 * appliqué sur <body> (les éléments fixes y sont agrandis aussi).
 */
function RegleDeLecture({ zoomPourcent }: { zoomPourcent: number }) {
  const [y, setY] = useState<number | null>(null);
  const FENETRE = 64;

  useEffect(() => {
    function suivre(clientY: number) {
      setY(clientY / (zoomPourcent / 100));
    }
    const souris = (e: MouseEvent) => suivre(e.clientY);
    const doigt = (e: TouchEvent) => {
      if (e.touches[0]) suivre(e.touches[0].clientY);
    };
    suivre(window.innerHeight / 2);
    document.addEventListener("mousemove", souris);
    document.addEventListener("touchmove", doigt, { passive: true });
    return () => {
      document.removeEventListener("mousemove", souris);
      document.removeEventListener("touchmove", doigt);
    };
  }, [zoomPourcent]);

  if (y === null) return null;
  const bande = "pointer-events-none fixed start-0 end-0 z-30 bg-black/55";
  return (
    <>
      <div className={bande} style={{ top: 0, height: Math.max(0, y - FENETRE / 2) }} />
      <div className={bande} style={{ top: y + FENETRE / 2, bottom: 0 }} />
    </>
  );
}

const VITESSES = [0.75, 1, 1.25, 1.5, 2];

/** Découpe en phrases — identique à decouperEnPhrases côté cours. */
function decouperEnPhrases(texte: string): string[] {
  return texte.match(/[^.!?\n]+[.!?\n]*/g) || [texte];
}

function texteDeLaPage(): string {
  const zone = document.getElementById("contenu-principal");
  if (!zone) return "";
  const clone = zone.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("script, style, svg, button, input, textarea, select").forEach((el) => el.remove());
  return (clone.textContent || "").replace(/\s+/g, " ").trim();
}

function voixPourLangue(langue: string): SpeechSynthesisVoice | undefined {
  return window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(langue));
}

function SectionLecture({ actif, onToggle }: { actif: boolean; onToggle: () => void }) {
  const [supporte, setSupporte] = useState(true);
  const [enLecture, setEnLecture] = useState(false);
  const [enPause, setEnPause] = useState(false);
  const [vitesse, setVitesse] = useState(1);
  const [etat, setEtat] = useState<"" | "rienALire" | "enCours" | "enPause">("");
  const t = useTranslations("accessibilite");
  const langue = useLocale();

  const segments = useRef<string[]>([]);
  const segmentIndex = useRef(0);
  const annulationVolontaire = useRef(false);
  const vitesseRef = useRef(1);
  vitesseRef.current = vitesse;

  const pathname = usePathname();
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    setSupporte(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  function reinitialiser() {
    setEnLecture(false);
    setEnPause(false);
    segments.current = [];
    segmentIndex.current = 0;
    setEtat("");
  }

  // Changement de page pendant une lecture en cours : on arrête plutôt que
  // de continuer à lire le texte de la page qu'on vient de quitter.
  useEffect(() => {
    if (pathnameRef.current !== pathname) {
      pathnameRef.current = pathname;
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      reinitialiser();
    }
     
  }, [pathname]);

  function parlerPhrase(i: number) {
    if (i >= segments.current.length) {
      reinitialiser();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(segments.current[i]);
    utterance.lang = langue === "ar" ? "ar" : "fr-FR";
    utterance.rate = vitesseRef.current;
    const voix = voixPourLangue(langue);
    if (voix) utterance.voice = voix;

    utterance.onend = () => {
      if (annulationVolontaire.current) {
        annulationVolontaire.current = false;
        return;
      }
      segmentIndex.current = i + 1;
      parlerPhrase(segmentIndex.current);
    };
    utterance.onerror = () => {
      if (annulationVolontaire.current) {
        annulationVolontaire.current = false;
        return;
      }
      reinitialiser();
    };

    window.speechSynthesis.speak(utterance);
  }

  function lancerLecture() {
    const texte = texteDeLaPage();
    if (!texte) {
      setEtat("rienALire");
      return;
    }
    segments.current = decouperEnPhrases(texte);
    segmentIndex.current = 0;
    setEnLecture(true);
    setEnPause(false);
    setEtat("enCours");
    window.speechSynthesis.cancel();
    parlerPhrase(0);
  }

  function mettreEnPause() {
    annulationVolontaire.current = true;
    window.speechSynthesis.cancel();
    setEnPause(true);
    setEtat("enPause");
  }

  function reprendreLecture() {
    setEnPause(false);
    setEtat("enCours");
    parlerPhrase(segmentIndex.current);
  }

  function basculerLecture() {
    if (!enLecture) {
      lancerLecture();
      return;
    }
    if (enPause) reprendreLecture();
    else mettreEnPause();
  }

  function changerVitesse(v: number) {
    setVitesse(v);
    vitesseRef.current = v;
    if (enLecture && !enPause) {
      annulationVolontaire.current = true;
      window.speechSynthesis.cancel();
      parlerPhrase(segmentIndex.current);
    }
  }

  if (!supporte) return null;

  return (
    <div className="border-b border-space-border py-2">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between text-sm font-medium"
      >
        <span className="flex items-center gap-2">
          <Volume2 className="h-4 w-4" /> {t("lecture")}
        </span>
        <span className="text-xs text-ink-muted">{actif ? "−" : "+"}</span>
      </button>
      {actif && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button type="button" onClick={basculerLecture} className="btn-secondary flex-1 text-xs">
              {!enLecture ? (
                <>
                  <Play className="h-4 w-4" /> {t("lire")}
                </>
              ) : enPause ? (
                <>
                  <Play className="h-4 w-4" /> {t("reprendre")}
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" /> {t("pause")}
                </>
              )}
            </button>
            <select
              value={vitesse}
              onChange={(e) => changerVitesse(parseFloat(e.target.value))}
              className="input w-auto text-xs"
              aria-label={t("vitesse")}
            >
              {VITESSES.map((v) => (
                <option key={v} value={v}>
                  {v === 1 ? t("vitesseNormale") : `${v}x`}
                </option>
              ))}
            </select>
          </div>
          {etat && <p className="text-xs text-ink-muted">{t(etat)}</p>}
        </div>
      )}
    </div>
  );
}

type Touche =
  | { label: string; type: "chiffre" | "virgule" | "egale" | "effacer" | "retour" }
  | { label: string; type: "op"; op: string };

const TOUCHES: (Touche | null)[] = [
  { label: "C", type: "effacer" },
  { label: "⌫", type: "retour" },
  { label: "%", type: "op", op: "%" },
  { label: "÷", type: "op", op: "/" },
  { label: "7", type: "chiffre" },
  { label: "8", type: "chiffre" },
  { label: "9", type: "chiffre" },
  { label: "×", type: "op", op: "*" },
  { label: "4", type: "chiffre" },
  { label: "5", type: "chiffre" },
  { label: "6", type: "chiffre" },
  { label: "-", type: "op", op: "-" },
  { label: "1", type: "chiffre" },
  { label: "2", type: "chiffre" },
  { label: "3", type: "chiffre" },
  { label: "+", type: "op", op: "+" },
  { label: "0", type: "chiffre" },
  { label: ",", type: "virgule" },
  { label: "=", type: "egale" },
  null,
];

type EtatCalc = {
  valeur: string;
  precedente: number | null;
  operateur: string | null;
  effacerAuProchainChiffre: boolean;
};

const ETAT_CALC_INITIAL: EtatCalc = {
  valeur: "0",
  precedente: null,
  operateur: null,
  effacerAuProchainChiffre: false,
};

/** Calcul à deux opérandes classique — pas d'évaluation d'expression, pas d'`eval`. */
function calculerValeur(etat: EtatCalc): EtatCalc {
  if (etat.operateur === null || etat.precedente === null) return etat;
  const courante = parseFloat(etat.valeur);
  let resultat = courante;
  if (etat.operateur === "+") resultat = etat.precedente + courante;
  else if (etat.operateur === "-") resultat = etat.precedente - courante;
  else if (etat.operateur === "*") resultat = etat.precedente * courante;
  else if (etat.operateur === "/") resultat = courante === 0 ? NaN : etat.precedente / courante;
  else if (etat.operateur === "%") resultat = etat.precedente % courante;

  return {
    valeur: Number.isFinite(resultat) ? String(Math.round(resultat * 1e10) / 1e10) : "Erreur",
    precedente: null,
    operateur: null,
    effacerAuProchainChiffre: true,
  };
}

function reducerCalc(etat: EtatCalc, touche: Touche): EtatCalc {
  if (touche.type === "chiffre") {
    if (etat.effacerAuProchainChiffre) return { ...etat, valeur: touche.label, effacerAuProchainChiffre: false };
    return { ...etat, valeur: etat.valeur === "0" ? touche.label : etat.valeur + touche.label };
  }
  if (touche.type === "virgule") {
    if (etat.effacerAuProchainChiffre) return { ...etat, valeur: "0.", effacerAuProchainChiffre: false };
    return etat.valeur.includes(".") ? etat : { ...etat, valeur: etat.valeur + "." };
  }
  if (touche.type === "op") {
    const base = etat.operateur && !etat.effacerAuProchainChiffre ? calculerValeur(etat) : etat;
    return { ...base, precedente: parseFloat(base.valeur), operateur: touche.op, effacerAuProchainChiffre: true };
  }
  if (touche.type === "egale") return calculerValeur(etat);
  if (touche.type === "effacer") return ETAT_CALC_INITIAL;
  if (touche.type === "retour") {
    return { ...etat, valeur: etat.valeur.length > 1 ? etat.valeur.slice(0, -1) : "0" };
  }
  return etat;
}

// Caractères qu'un clavier ordinaire ne donne pas facilement : accents du français, lettres arabes, signes de maths.
const CARACTERES = {
  francais: "é è ê ë à â ç ù û î ï ô œ æ É È À Ç « » … ’".split(" "),
  arabe: "ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ء ة ى أ إ آ ؤ ئ ، ؟".split(" "),
  maths: "× ÷ ± √ π ² ³ ≤ ≥ ≠ ≈ ° % ∞ ½ ¼ → ∈ Δ".split(" "),
} as const;
type Clavier = keyof typeof CARACTERES;

/** Écrit dans un champ comme le ferait une frappe : React (champs contrôlés) voit le changement. */
function ecrireDans(champ: HTMLInputElement | HTMLTextAreaElement, transformer: (valeur: string, debut: number, fin: number) => { valeur: string; curseur: number }) {
  const debut = champ.selectionStart ?? champ.value.length;
  const fin = champ.selectionEnd ?? champ.value.length;
  const { valeur, curseur } = transformer(champ.value, debut, fin);
  const prototype = champ instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(champ, valeur);
  champ.dispatchEvent(new Event("input", { bubbles: true }));
  try {
    champ.setSelectionRange(curseur, curseur);
  } catch {
    // Champ sans sélection de texte (type « number », « email »…) : le caractère est écrit en fin de champ.
  }
}

/**
 * Clavier de caractères spéciaux, pour tout le monde : il écrit dans le
 * dernier champ de texte où l'on a cliqué (réponse d'un quiz, message, zone
 * d'un document…). Les touches ne prennent pas le focus, le champ le garde.
 */
function SectionClavier({ actif, onToggle, champ }: { actif: boolean; onToggle: () => void; champ: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null> }) {
  const t = useTranslations("accessibilite");
  const langue = useLocale();
  const [clavier, setClavier] = useState<Clavier>(langue === "ar" ? "arabe" : "francais");
  // Relu à chaque ouverture de la section : y a-t-il un champ où écrire ?
  const [champPret, setChampPret] = useState(false);
  useEffect(() => {
    if (actif) setChampPret(!!champ.current?.isConnected);
  }, [actif, champ]);

  function agir(transformer: Parameters<typeof ecrireDans>[1]) {
    const cible = champ.current;
    if (!cible || !cible.isConnected) return setChampPret(false);
    setChampPret(true);
    cible.focus();
    ecrireDans(cible, transformer);
  }
  const taper = (caractere: string) => agir((v, d, f) => ({ valeur: v.slice(0, d) + caractere + v.slice(f), curseur: d + caractere.length }));
  const effacer = () => agir((v, d, f) => (d === f ? { valeur: v.slice(0, Math.max(0, d - 1)) + v.slice(f), curseur: Math.max(0, d - 1) } : { valeur: v.slice(0, d) + v.slice(f), curseur: d }));

  return (
    <div className="border-b border-space-border py-2">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between text-sm font-medium">
        <span className="flex items-center gap-2">
          <Keyboard className="h-4 w-4" /> {t("clavier.titre")}
        </span>
        <span className="text-xs text-ink-muted">{actif ? "−" : "+"}</span>
      </button>
      {actif && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="flex gap-1" role="tablist" aria-label={t("clavier.titre")}>
            {(Object.keys(CARACTERES) as Clavier[]).map((c) => (
              <button key={c} type="button" role="tab" aria-selected={clavier === c} onClick={() => setClavier(c)} className={`flex-1 rounded-lg px-2 py-1 text-xs font-bold ${clavier === c ? "bg-vert text-accent-fg" : "bg-space-surface2 text-ink-secondary"}`}>
                {t(`clavier.${c}`)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1" dir={clavier === "arabe" ? "rtl" : "ltr"}>
            {CARACTERES[clavier].map((caractere) => (
              // onMouseDown : la touche ne prend pas le focus, le champ garde le sien.
              <button key={caractere} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => taper(caractere)} className="flex h-9 items-center justify-center rounded-lg border border-space-border bg-space-surface text-base font-semibold hover:bg-sauge">
                {caractere}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => taper(" ")} className="h-9 flex-1 rounded-lg border border-space-border bg-space-surface text-xs text-ink-secondary hover:bg-sauge">{t("clavier.espace")}</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={effacer} aria-label={t("clavier.effacer")} title={t("clavier.effacer")} className="flex h-9 w-12 items-center justify-center rounded-lg border border-space-border bg-space-surface hover:bg-sauge">
              <Delete className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
            </button>
          </div>
          <p className="text-xs text-ink-muted" role="status">{t(champPret ? "clavier.aide" : "clavier.choisirChamp")}</p>
        </div>
      )}
    </div>
  );
}

function SectionCalculatrice({ actif, onToggle }: { actif: boolean; onToggle: () => void }) {
  const [etat, envoyer] = useReducer(reducerCalc, ETAT_CALC_INITIAL);
  const t = useTranslations("accessibilite");

  return (
    <div className="py-2">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between text-sm font-medium"
      >
        <span className="flex items-center gap-2">
          <CalculatorIcon className="h-4 w-4" /> {t("calculatrice")}
        </span>
        <span className="text-xs text-ink-muted">{actif ? "−" : "+"}</span>
      </button>
      {actif && (
        <div className="mt-2">
          <div className="mb-2 overflow-x-auto rounded-lg border border-space-border bg-space-surface2/60 px-3 py-2 text-end font-mono text-lg font-semibold">
            {etat.valeur === "Erreur" ? t("erreur") : etat.valeur.replace(".", ",")}
          </div>
          <div dir="ltr" className="grid grid-cols-4 gap-1.5">
            {TOUCHES.map((t, i) =>
              t === null ? (
                <span key={i} />
              ) : (
                <button
                  key={i}
                  type="button"
                  onClick={() => envoyer(t)}
                  className={`rounded-lg border border-space-border py-1.5 text-sm font-medium hover:border-neon-cyan/50 ${
                    t.type === "op" || t.type === "egale"
                      ? "text-neon-cyan"
                      : t.type === "effacer"
                        ? "text-red-400"
                        : ""
                  }`}
                >
                  {t.label}
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
