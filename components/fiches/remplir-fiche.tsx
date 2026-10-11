"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Eraser, Hand, Pencil } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/toast";
import { COULEURS, LARGEUR, TEINTES, type Couleur, type ErreurFiche, type Valeurs, type Zone } from "@/lib/fiches-interactives-regles";
import { Feuille, SurfaceDeDessin, Traits, type PageDeFeuille } from "./feuille";

type Outil = "saisir" | "crayon" | "gomme";
const centre = (z: Zone) => ({ x: z.x + z.l / 2, y: z.y + z.h / 2 });

/** Les liens tracés entre des points d'une page. */
export function Liens({ zones, liens, page, hauteur, couleur = "#2f6fd0" }: { zones: Zone[]; liens: [string, string][]; page: number; hauteur: number; couleur?: string }) {
  const parId = new Map(zones.filter((z) => z.page === page).map((z) => [z.id, z]));
  const visibles = liens.flatMap(([a, b]) => (parId.has(a) && parId.has(b) ? [[centre(parId.get(a)!), centre(parId.get(b)!)]] : []));
  if (visibles.length === 0) return null;
  return (
    <svg className="pointer-events-none absolute left-0 top-0" width={LARGEUR} height={hauteur} viewBox={`0 0 ${LARGEUR} ${hauteur}`} aria-hidden>
      {visibles.map(([a, b], i) => (
        <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={couleur} strokeWidth={5} strokeLinecap="round" />
      ))}
    </svg>
  );
}

/**
 * Le document, avec ses zones à remplir. En `lecture`, rien ne se modifie :
 * c'est le compte rendu remis (vu par l'élève ou par l'enseignant), avec la
 * correction automatique quand elle est fournie.
 *
 * La saisie s'enregistre toute seule par la route /api/fiches/… (et non par une
 * Server Action, fermée aux comptes de démonstration : ceux-ci peuvent essayer
 * le document, rien n'est enregistré).
 */
export function RemplirFiche({
  ficheId,
  source,
  html,
  pages,
  zones,
  valeursInitiales,
  lecture,
  correction,
  demo = false,
  coursDirect = null,
}: {
  ficheId: string;
  source: string;
  html: string;
  pages: PageDeFeuille[];
  zones: Zone[];
  valeursInitiales: Valeurs;
  lecture: boolean;
  /** Par zone corrigée automatiquement : juste ou non. */
  correction?: Record<string, boolean> | null;
  demo?: boolean;
  /** Cours en direct pendant lequel ce document est montré : les traits de l'enseignant s'y ajoutent. */
  coursDirect?: string | null;
}) {
  const t = useTranslations("fiches.remplir");
  const te = useTranslations("fiches.erreurs");
  const { addToast } = useToast();
  const router = useRouter();
  const [valeurs, setValeurs] = useState<Valeurs>(valeursInitiales);
  const [outil, setOutil] = useState<Outil>("saisir");
  const [couleur, setCouleur] = useState<Couleur>("bleu");
  const [pointChoisi, setPointChoisi] = useState<string | null>(null);
  const [etat, setEtat] = useState<"enregistre" | "modifie" | "envoi" | "erreur">("enregistre");
  const [traitsDuProf, setTraitsDuProf] = useState<Valeurs["traits"]>([]);
  const dernier = useRef(valeurs);
  const premier = useRef(true);
  const avecPoints = zones.some((z) => z.type === "point");
  const avecCouleurs = zones.some((z) => z.type === "couleur");

  async function envoyer(rendre: boolean): Promise<boolean> {
    setEtat("envoi");
    const reponse = await fetch(`/api/fiches/${encodeURIComponent(ficheId)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ valeurs: dernier.current, rendre }) }).catch(() => null);
    if (reponse?.ok) {
      setEtat("enregistre");
      return true;
    }
    const corps: { erreur?: ErreurFiche } | null = reponse ? await reponse.json().catch(() => null) : null;
    setEtat("erreur");
    addToast({ type: "error", message: corps?.erreur ? te(corps.erreur) : t("echec") });
    return false;
  }

  // Enregistrement automatique, une seconde et demie après la dernière modification.
  useEffect(() => {
    dernier.current = valeurs;
    if (premier.current) {
      premier.current = false;
      return;
    }
    if (lecture || demo) return;
    setEtat("modifie");
    const minuteur = window.setTimeout(() => void envoyer(false), 1500);
    return () => window.clearTimeout(minuteur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valeurs]);

  // Pendant un cours en direct : le tableau de l'enseignant, relu toutes les trois secondes.
  useEffect(() => {
    if (!coursDirect) return;
    let actif = true;
    const lire = async () => {
      const reponse = await fetch(`/api/direct/${encodeURIComponent(coursDirect)}/tableau`, { cache: "no-store" }).catch(() => null);
      const corps: { ficheId: string | null; traits: Valeurs["traits"] } | null = reponse?.ok ? await reponse.json().catch(() => null) : null;
      if (actif) setTraitsDuProf(corps?.ficheId === ficheId && Array.isArray(corps.traits) ? corps.traits : []);
    };
    void lire();
    const minuteur = window.setInterval(lire, 3000);
    return () => {
      actif = false;
      window.clearInterval(minuteur);
    };
  }, [coursDirect, ficheId]);

  // Une saisie pas encore enregistrée : le navigateur prévient avant de quitter la page.
  useEffect(() => {
    if (etat !== "modifie" && etat !== "envoi") return;
    const prevenir = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", prevenir);
    return () => window.removeEventListener("beforeunload", prevenir);
  }, [etat]);

  const champ = (id: string, valeur: string | boolean | null) =>
    setValeurs((v) => {
      const champs = { ...v.champs };
      if (valeur === null || valeur === "" || valeur === false) delete champs[id];
      else champs[id] = valeur;
      return { ...v, champs };
    });

  function relier(id: string) {
    if (!pointChoisi) return setPointChoisi(id);
    if (pointChoisi !== id) {
      const [a, b] = pointChoisi < id ? [pointChoisi, id] : [id, pointChoisi];
      setValeurs((v) => {
        const existe = v.liens.some(([x, y]) => x === a && y === b);
        return { ...v, liens: existe ? v.liens.filter(([x, y]) => x !== a || y !== b) : [...v.liens, [a, b]] };
      });
    }
    setPointChoisi(null);
  }

  async function rendre() {
    if (!window.confirm(t("rendreConfirmer"))) return;
    if (await envoyer(true)) {
      addToast({ type: "success", message: t("rendu") });
      router.refresh();
    }
  }

  const marque = (z: Zone) =>
    correction && z.id in correction ? (
      <span className={`absolute -end-3 -top-3 flex h-7 w-7 items-center justify-center rounded-full text-white ${correction[z.id] ? "bg-succes" : "bg-erreur"}`} title={t(correction[z.id] ? "juste" : "faux")}>
        {correction[z.id] ? <Icon name="valider" className="h-5 w-5" aria-hidden /> : <Icon name="fermer" className="h-5 w-5" aria-hidden />}
        <span className="sr-only">{t(correction[z.id] ? "juste" : "faux")}</span>
      </span>
    ) : null;

  function zone(z: Zone, rang: number) {
    const style = { left: z.x, top: z.y, width: z.l, height: z.h };
    const v = valeurs.champs[z.id];
    const libelle = t(`zone.${z.type}`, { n: rang + 1 });
    const cadre = "absolute rounded-md border-2 border-dashed border-info/70 bg-info-fond/90 text-encre focus-within:border-solid focus-within:border-info";
    if (z.type === "texte") {
      return (
        <div key={z.id} className={cadre} style={style}>
          <textarea aria-label={libelle} dir="auto" disabled={lecture} value={typeof v === "string" ? v : ""} onChange={(e) => champ(z.id, e.target.value)} className="h-full w-full resize-none rounded-md bg-transparent p-2 text-[22px] leading-snug outline-none" />
          {marque(z)}
        </div>
      );
    }
    if (z.type === "champ") {
      return (
        <div key={z.id} className={cadre} style={style}>
          <input aria-label={libelle} dir="auto" disabled={lecture} value={typeof v === "string" ? v : ""} onChange={(e) => champ(z.id, e.target.value)} className="h-full w-full rounded-md bg-transparent px-2 text-center font-bold outline-none" style={{ fontSize: Math.min(26, Math.max(16, z.h * 0.55)) }} />
          {marque(z)}
        </div>
      );
    }
    if (z.type === "case") {
      return (
        <button key={z.id} type="button" role="checkbox" aria-checked={v === true} aria-label={libelle} disabled={lecture} onClick={() => champ(z.id, v === true ? null : true)} className={`${cadre} flex items-center justify-center`} style={style}>
          {v === true && <Icon name="valider" className="h-4/5 w-4/5 text-info-texte" aria-hidden />}
          {marque(z)}
        </button>
      );
    }
    if (z.type === "couleur") {
      const teinte = typeof v === "string" && v in TEINTES ? TEINTES[v as Couleur] : null;
      return (
        <button key={z.id} type="button" aria-label={`${libelle}${teinte ? ` — ${t(`couleurs.${v as Couleur}`)}` : ""}`} disabled={lecture} onClick={() => champ(z.id, v === couleur ? null : couleur)} className="absolute rounded-md border-2 border-dashed border-info/70" style={{ ...style, background: teinte ? `${teinte}99` : "rgb(221 232 242 / 0.35)", mixBlendMode: teinte ? "multiply" : undefined }}>
          {marque(z)}
        </button>
      );
    }
    const lie = valeurs.liens.some(([a, b]) => a === z.id || b === z.id);
    return (
      <button key={z.id} type="button" aria-label={libelle} aria-pressed={pointChoisi === z.id} disabled={lecture} onClick={() => relier(z.id)} className={`absolute rounded-full border-4 ${pointChoisi === z.id ? "border-cuir bg-cuir" : lie ? "border-info bg-info" : "border-info bg-white"}`} style={style}>
        {marque(z)}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!lecture && (
        <div className="card sticky top-16 z-20 flex flex-wrap items-center gap-2 p-2 lg:top-2" role="toolbar" aria-label={t("outils")}>
          {(
            [
              ["saisir", Hand],
              ["crayon", Pencil],
              ["gomme", Eraser],
            ] as const
          ).map(([nom, Icone]) => (
            <button key={nom} type="button" aria-pressed={outil === nom} onClick={() => setOutil(nom)} className={outil === nom ? "btn-primary" : "btn-secondary"}>
              <Icone className="h-4 w-4" aria-hidden />
              {t(`outil.${nom}`)}
            </button>
          ))}
          {(outil === "crayon" || avecCouleurs) && (
            <div className="flex items-center gap-1" role="radiogroup" aria-label={t("couleur")}>
              {COULEURS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={couleur === c} aria-label={t(`couleurs.${c}`)} title={t(`couleurs.${c}`)} onClick={() => setCouleur(c)} className={`h-8 w-8 rounded-full border-2 ${couleur === c ? "scale-110 border-ink-primary" : "border-transparent"}`} style={{ background: TEINTES[c] }} />
              ))}
            </div>
          )}
          <p className="ms-auto text-xs text-ink-secondary" role="status">{t(demo ? "etat.demo" : `etat.${etat}`)}</p>
          {!demo && (
            <button type="button" onClick={rendre} disabled={etat === "envoi"} className="btn-primary">{t("rendre")}</button>
          )}
        </div>
      )}
      {coursDirect && <p className="rounded-lg bg-sauge px-3 py-2 text-sm text-ink-primary" role="status">{t("tableauEnDirect")}</p>}
      {!lecture && avecPoints && <p className="text-xs text-ink-secondary">{t("aidePoints")}</p>}

      <Feuille
        source={source}
        html={html}
        pages={pages}
        texteImageAbsente={t("imageAbsente")}
        calque={(page, hauteur) => (
          <>
            <Liens zones={zones} liens={valeurs.liens} page={page} hauteur={hauteur} />
            {zones.map((z, rang) => (z.page === page ? zone(z, rang) : null))}
            <Traits traits={valeurs.traits} page={page} hauteur={hauteur} />
            <Traits traits={traitsDuProf} page={page} hauteur={hauteur} />
            {!lecture && outil !== "saisir" && <SurfaceDeDessin page={page} hauteur={hauteur} outil={outil} couleur={couleur} traits={valeurs.traits} onTraits={(traits) => setValeurs((v) => ({ ...v, traits }))} />}
          </>
        )}
      />
    </div>
  );
}
