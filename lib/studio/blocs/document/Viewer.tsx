"use client";

import { useTranslations } from "next-intl";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import { BarreVerification } from "../commun";
import { Feuille } from "@/components/fiches/feuille";
import { grade, zoneJuste } from "./grade";
import type { PropsDocument, ReponseDocument } from "./schema";

/** Le document, page par page, avec ses zones à remplir (ou corrigées). */
export function Viewer({ props, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsDocument, ReponseDocument>) {
  const t = useTranslations("studio.blocs.document");
  const { adresse } = useMedias();
  const champs = reponse?.champs ?? {};
  const actif = !!onReponse && !corrige;
  const note = corrige ? grade(props, reponse ?? { champs: {} }) : null;
  const saisir = (id: string, valeur: string | boolean) => onReponse?.({ champs: { ...champs, [id]: valeur } });

  return (
    <div className="flex flex-col gap-3">
      {props.consigne && <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>}
      {props.pages.length === 0 ? (
        <p className="rounded-xl bg-space-surface2 p-6 text-center text-sm text-ink-muted">{t("absent")}</p>
      ) : (
        <Feuille
          source="PAGES"
          html=""
          texteImageAbsente={t("pageAbsente")}
          pages={props.pages.map((p) => ({ adresse: adresse(p.chemin), largeur: p.largeur, hauteur: p.hauteur }))}
          calque={(page) =>
            props.zones
              .filter((z) => z.page === page)
              .map((z, i) => {
                const valeur = champs[z.id];
                const juste = corrige && z.attendu.trim() ? zoneJuste(props, z, valeur) : null;
                const bord = juste === true ? "border-succes-texte bg-succes-fond/80" : juste === false ? "border-erreur-texte bg-erreur-fond/80" : "border-vert/60 bg-white/85";
                const style = { left: z.x, top: z.y, width: z.l, height: z.h } as const;
                const libelle = t("zoneN", { n: i + 1 });
                return (
                  <div key={z.id} className="absolute" style={style}>
                    {z.type === "case" ? (
                      <label className={`flex h-full w-full cursor-pointer items-center justify-center rounded-md border-2 ${bord}`}>
                        <input type="checkbox" checked={valeur === true} disabled={!actif} onChange={(e) => saisir(z.id, e.target.checked)} aria-label={libelle} className="h-[60%] w-[60%] accent-[rgb(var(--vert))]" />
                      </label>
                    ) : z.type === "texte" ? (
                      <textarea value={typeof valeur === "string" ? valeur : ""} disabled={!actif} onChange={(e) => saisir(z.id, e.target.value)} aria-label={libelle} maxLength={2000} className={`h-full w-full resize-none rounded-md border-2 p-1 text-[18px] leading-tight text-encre ${bord}`} dir="auto" />
                    ) : (
                      <input value={typeof valeur === "string" ? valeur : ""} disabled={!actif} onChange={(e) => saisir(z.id, e.target.value)} aria-label={libelle} maxLength={200} autoComplete="off" className={`h-full w-full rounded-md border-2 px-1 text-[18px] text-encre ${bord}`} dir="auto" />
                    )}
                    {juste === false && <span className="absolute left-0 top-full whitespace-nowrap rounded bg-succes-fond px-1 text-[14px] font-bold text-succes-texte">{z.type === "case" ? t(z.attendu.trim().toLowerCase() === "oui" ? "aCocher" : "aLaisser") : z.attendu.split("|")[0]}</span>}
                  </div>
                );
              })
          }
        />
      )}
      {note && <p className="text-sm font-semibold text-ink-secondary">{t("score", { points: note.points, sur: note.sur })}</p>}
      <BarreVerification corrige={corrige} juste={note ? note.points === note.sur : null} onVerifier={props.zones.some((z) => z.attendu.trim()) ? onVerifier : undefined} onRecommencer={onRecommencer} />
    </div>
  );
}
