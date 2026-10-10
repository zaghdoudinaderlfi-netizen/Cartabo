"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eraser, Pencil, Trash2 } from "lucide-react";
import { COULEURS, TEINTES, type Couleur, type Trait, type Zone } from "@/lib/fiches-interactives-regles";
import { Feuille, SurfaceDeDessin, Traits, type PageDeFeuille } from "@/components/fiches/feuille";

/**
 * Tableau du cours en direct : l'enseignant trace au crayon sur le document
 * qu'il montre à la classe. Ses traits partent vers le serveur une demi-seconde
 * après chaque geste ; les élèves qui ont ouvert le document les voient arriver.
 */
export function TableauDirect({ coursId, source, html, pages, zones, traitsInitiaux, gele }: { coursId: string; source: string; html: string; pages: PageDeFeuille[]; zones: Zone[]; traitsInitiaux: Trait[]; gele: boolean }) {
  const t = useTranslations("direct.tableau");
  const tc = useTranslations("fiches.remplir.couleurs");
  const [traits, setTraits] = useState<Trait[]>(traitsInitiaux);
  const [outil, setOutil] = useState<"crayon" | "gomme">("crayon");
  const [couleur, setCouleur] = useState<Couleur>("rouge");
  const [etat, setEtat] = useState<"enregistre" | "envoi" | "erreur">("enregistre");
  const premier = useRef(true);

  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    if (gele) return;
    setEtat("envoi");
    const minuteur = window.setTimeout(async () => {
      const reponse = await fetch(`/api/direct/${encodeURIComponent(coursId)}/tableau`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ traits }) }).catch(() => null);
      setEtat(reponse?.ok ? "enregistre" : "erreur");
    }, 500);
    return () => window.clearTimeout(minuteur);
  }, [traits, coursId, gele]);

  return (
    <div className="flex flex-col gap-4">
      <div className="card sticky top-16 z-20 flex flex-wrap items-center gap-2 p-2 lg:top-2" role="toolbar" aria-label={t("outils")}>
        {(
          [
            ["crayon", Pencil],
            ["gomme", Eraser],
          ] as const
        ).map(([nom, Icone]) => (
          <button key={nom} type="button" aria-pressed={outil === nom} onClick={() => setOutil(nom)} disabled={gele} className={outil === nom ? "btn-primary" : "btn-secondary"}>
            <Icone className="h-4 w-4" aria-hidden />
            {t(nom)}
          </button>
        ))}
        <div className="flex items-center gap-1" role="radiogroup" aria-label={t("couleur")}>
          {COULEURS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={couleur === c} aria-label={tc(c)} title={tc(c)} onClick={() => { setCouleur(c); setOutil("crayon"); }} className={`h-8 w-8 rounded-full border-2 ${couleur === c ? "scale-110 border-ink-primary" : "border-transparent"}`} style={{ background: TEINTES[c] }} />
          ))}
        </div>
        <button type="button" onClick={() => window.confirm(t("effacerConfirmer")) && setTraits([])} disabled={gele || traits.length === 0} className="btn-secondary">
          <Trash2 className="h-4 w-4" aria-hidden />
          {t("effacer")}
        </button>
        <p className="ms-auto text-xs text-ink-secondary" role="status">{t(gele ? "etat.demo" : `etat.${etat}`)}</p>
      </div>

      <Feuille
        source={source}
        html={html}
        pages={pages}
        texteImageAbsente={t("imageAbsente")}
        calque={(page, hauteur) => (
          <>
            {/* Les zones que les élèves remplissent, pour situer ses explications. */}
            {zones.map((z) => (z.page === page ? <div key={z.id} className={`absolute border-2 border-dashed border-info/60 bg-info-fond/40 ${z.type === "point" ? "rounded-full" : "rounded-md"}`} style={{ left: z.x, top: z.y, width: z.l, height: z.h }} /> : null))}
            <Traits traits={traits} page={page} hauteur={hauteur} />
            {!gele && <SurfaceDeDessin page={page} hauteur={hauteur} outil={outil} couleur={couleur} traits={traits} onTraits={setTraits} />}
          </>
        )}
      />
    </div>
  );
}

/**
 * Sur la page « cours en direct » de l'élève : le document que l'enseignant
 * montre en ce moment, s'il y en a un (relu toutes les cinq secondes).
 */
export function DocumentDuCours({ coursId }: { coursId: string }) {
  const t = useTranslations("direct.tableau");
  const [fiche, setFiche] = useState<{ id: string; titre: string } | null>(null);

  useEffect(() => {
    let actif = true;
    const lire = async () => {
      const reponse = await fetch(`/api/direct/${encodeURIComponent(coursId)}/tableau`, { cache: "no-store" }).catch(() => null);
      const corps: { ficheId: string | null; titre: string | null } | null = reponse?.ok ? await reponse.json().catch(() => null) : null;
      if (actif) setFiche(corps?.ficheId && corps.titre ? { id: corps.ficheId, titre: corps.titre } : null);
    };
    void lire();
    const minuteur = window.setInterval(lire, 5000);
    return () => {
      actif = false;
      window.clearInterval(minuteur);
    };
  }, [coursId]);

  if (!fiche) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-sauge p-3" role="status">
      <p className="min-w-0 flex-1 basis-48 text-sm text-ink-primary">
        {t("documentDuCours")} <strong dir="auto">{fiche.titre}</strong>
      </p>
      <a href={`/eleve/fiches/${fiche.id}?direct=${encodeURIComponent(coursId)}`} className="btn-primary">{t("ouvrirDocument")}</a>
    </div>
  );
}
