"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Eraser, Pencil, Undo2 } from "lucide-react";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import { BarreVerification } from "../commun";
import { Feuille, SurfaceDeDessin, Traits } from "@/components/fiches/feuille";
import { COULEURS, TEINTES, type Couleur, type Trait } from "@/lib/fiches-interactives-regles";
import { choixJustes, grade, zoneCorrigee, zoneJuste } from "./grade";
import { ZoneChoix, ZoneCode, ZoneDessin } from "./zones";
import type { PropsDocument, ReponseDocument } from "./schema";

/** Le document, page par page, avec ses zones à remplir (ou corrigées). */
export function Viewer({ props, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsDocument, ReponseDocument>) {
  const t = useTranslations("studio.blocs.document");
  const { adresse } = useMedias();
  const champs = reponse?.champs ?? {};
  const traits = (reponse?.traits ?? []) as Trait[];
  const actif = !!onReponse && !corrige;
  const [crayon, setCrayon] = useState<"crayon" | "gomme" | null>(null);
  const [couleur, setCouleur] = useState<Couleur>("bleu");
  const note = corrige ? grade(props, reponse ?? { champs: {} }) : null;
  const dessins = reponse?.dessins ?? {};
  const saisir = (id: string, valeur: string | boolean | string[]) => onReponse?.({ champs: { ...champs, [id]: valeur }, traits, dessins });
  const dessiner = (suivants: Trait[]) => onReponse?.({ champs, traits: suivants, dessins });
  const dessinerZone = (id: string, suivants: number[][]) => onReponse?.({ champs, traits, dessins: { ...dessins, [id]: suivants } });
  // Texte des pages (PDF non scanné) : lu par « Écouter », et par les lecteurs d'écran.
  const texteDesPages = props.pages.map((p) => p.texte ?? "").filter((x) => x.trim());

  return (
    <div className="flex flex-col gap-3">
      {props.consigne && <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>}
      {props.dessin && actif && props.pages.length > 0 && (
        <div role="toolbar" aria-label={t("outilsDessin")} className="sticky top-0 z-20 flex flex-wrap items-center gap-1 rounded-2xl border border-space-border bg-space-surface/95 p-1.5 backdrop-blur">
          {([["crayon", Pencil], ["gomme", Eraser]] as const).map(([o, Icone]) => (
            <button key={o} type="button" aria-pressed={crayon === o} onClick={() => setCrayon(crayon === o ? null : o)} className={`flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${crayon === o ? "bg-vert text-craie" : "text-ink-secondary hover:bg-sauge"}`}>
              <Icone className="h-4 w-4" aria-hidden />
              {t(o)}
            </button>
          ))}
          <span aria-hidden className="mx-1 h-6 w-px bg-space-border" />
          {COULEURS.map((c) => (
            <button key={c} type="button" aria-pressed={couleur === c} aria-label={t(`couleurs.${c}`)} title={t(`couleurs.${c}`)} onClick={() => { setCouleur(c); setCrayon("crayon"); }} className={`h-8 w-8 rounded-full border-2 ${couleur === c ? "border-encre ring-2 ring-vert" : "border-white"}`} style={{ background: TEINTES[c] }} />
          ))}
          <button type="button" disabled={traits.length === 0} onClick={() => dessiner(traits.slice(0, -1))} aria-label={t("annulerTrait")} title={t("annulerTrait")} className="ms-auto flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary hover:bg-sauge disabled:opacity-30">
            <Undo2 className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          </button>
        </div>
      )}
      {props.pages.length === 0 ? (
        <p className="rounded-xl bg-space-surface2 p-6 text-center text-sm text-ink-muted">{t("absent")}</p>
      ) : (
        <div data-pas-lire>
        <Feuille
          source="PAGES"
          html=""
          texteImageAbsente={t("pageAbsente")}
          pages={props.pages.map((p) => ({ adresse: adresse(p.chemin), largeur: p.largeur, hauteur: p.hauteur }))}
          calque={(page, hauteurCalque) => (
            <>
            <Traits traits={traits} page={page} hauteur={hauteurCalque} />
            {props.zones
              .filter((z) => z.page === page)
              .map((z) => {
                const valeur = champs[z.id];
                const juste = corrige && zoneCorrigee(z) ? zoneJuste(props, z, valeur) : null;
                const bord = juste === true ? "border-succes-texte bg-succes-fond/80" : juste === false ? "border-erreur-texte bg-erreur-fond/80" : "border-vert/60 bg-white/85";
                const style = { left: z.x, top: z.y, width: z.l, height: z.h } as const;
                // Numéro dans tout le document (pas page par page) : chaque zone a un nom unique.
                const libelle = t("zoneN", { n: props.zones.indexOf(z) + 1 });
                return (
                  <div key={z.id} className="absolute" style={style}>
                    {z.type === "choix" ? (
                      <ZoneChoix options={z.options} valeur={Array.isArray(valeur) ? valeur : []} actif={actif} libelle={libelle} bord={bord} onChange={(v) => saisir(z.id, v)} />
                    ) : z.type === "dessin" ? (
                      <ZoneDessin traits={dessins[z.id] ?? []} actif={actif} libelle={libelle} bord={bord} largeur={z.l} hauteur={z.h} onChange={(v) => dessinerZone(z.id, v)} />
                    ) : z.type === "code" ? (
                      <ZoneCode valeur={typeof valeur === "string" ? valeur : ""} actif={actif} libelle={libelle} bord={bord} onChange={(v) => saisir(z.id, v)} />
                    ) : z.type === "liste" ? (
                      <select value={typeof valeur === "string" ? valeur : ""} disabled={!actif} onChange={(e) => saisir(z.id, e.target.value)} aria-label={libelle} className={`h-full w-full rounded-md border-2 px-1 text-[18px] text-encre ${bord}`}>
                        <option value="">—</option>
                        {z.options.filter((o) => o.trim()).map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : z.type === "case" ? (
                      <label className={`flex h-full w-full cursor-pointer items-center justify-center rounded-md border-2 ${bord}`}>
                        <input type="checkbox" checked={valeur === true} disabled={!actif} onChange={(e) => saisir(z.id, e.target.checked)} aria-label={libelle} className="h-[60%] w-[60%] accent-[rgb(var(--vert))]" />
                      </label>
                    ) : z.type === "texte" ? (
                      <textarea value={typeof valeur === "string" ? valeur : ""} disabled={!actif} onChange={(e) => saisir(z.id, e.target.value)} aria-label={libelle} maxLength={2000} className={`h-full w-full resize-none rounded-md border-2 p-1 text-[18px] leading-tight text-encre ${bord}`} dir="auto" />
                    ) : (
                      <input value={typeof valeur === "string" ? valeur : ""} disabled={!actif} onChange={(e) => saisir(z.id, e.target.value)} aria-label={libelle} maxLength={200} autoComplete="off" inputMode={z.type === "nombre" ? "decimal" : undefined} className={`h-full w-full rounded-md border-2 px-1 text-[18px] text-encre ${bord}`} dir="auto" />
                    )}
                    {juste === false && <span className="absolute left-0 top-full whitespace-nowrap rounded bg-succes-fond px-1 text-[14px] font-bold text-succes-texte">{z.type === "case" ? t(z.attendu.trim().toLowerCase() === "oui" ? "aCocher" : "aLaisser") : z.type === "choix" ? choixJustes(z).join(", ") : z.attendu.split("|")[0]}</span>}
                  </div>
                );
              })}
            {crayon && actif && <SurfaceDeDessin page={page} hauteur={hauteurCalque} outil={crayon} couleur={couleur} traits={traits} onTraits={dessiner} />}
            </>
          )}
        />
        </div>
      )}
      {texteDesPages.length > 0 && (
        <div className="texte-de-page" dir="auto">
          {texteDesPages.map((x, i) => <p key={i} className="whitespace-pre-line">{x}</p>)}
        </div>
      )}
      {note && <p className="text-sm font-semibold text-ink-secondary">{t("score", { points: note.points, sur: note.sur })}</p>}
      <BarreVerification corrige={corrige} juste={note ? note.points === note.sur : null} onVerifier={props.zones.some(zoneCorrigee) ? onVerifier : undefined} onRecommencer={onRecommencer} />
    </div>
  );
}
