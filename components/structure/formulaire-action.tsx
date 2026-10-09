"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";
import { construireFiches, type EnteteFiche } from "@/lib/fiches-regles";

export type EtatAction =
  | {
      ok: boolean;
      message: string;
      /** Information à recopier (mot de passe provisoire) : reste affichée sous le formulaire. */
      secret?: string;
      /** Comptes créés ou réinitialisés : identifiants à remettre, affichés une seule fois. */
      acces?: { nomComplet: string; connexion: string; motDePasse: string; email?: string | null }[];
      /** En-tête des fiches d'identifiants à imprimer : l'établissement et son logo. */
      fiche?: EnteteFiche;
      /** Import refusé : chaque ligne du fichier en erreur, avec son numéro et sa raison. */
      lignesEnErreur?: { ligne: number; message: string }[];
    }
  | undefined;

export type ActionFormulaire = (precedent: EtatAction, formData: FormData) => Promise<EtatAction>;

/** Remet dans le formulaire ce que la personne venait d'envoyer. */
function restaurerSaisie(formulaire: HTMLFormElement, saisie: FormData) {
  for (const champ of Array.from(formulaire.elements)) {
    if (!(champ instanceof HTMLInputElement || champ instanceof HTMLTextAreaElement || champ instanceof HTMLSelectElement)) continue;
    if (!champ.name || champ.type === "hidden" || champ.type === "file") continue;
    if (champ instanceof HTMLInputElement && (champ.type === "radio" || champ.type === "checkbox")) {
      champ.checked = saisie.getAll(champ.name).includes(champ.value);
    } else {
      const valeur = saisie.get(champ.name);
      if (typeof valeur === "string") champ.value = valeur;
    }
  }
}

/**
 * Formulaire relié à une Server Action : le résultat s'affiche dans une
 * notification, les champs sont gelés pendant l'envoi. Les champs et le bouton
 * sont fournis par la page (rendue côté serveur, donc déjà traduite).
 */
export function FormulaireAction({
  action,
  confirmation,
  className,
  children,
}: {
  action: ActionFormulaire;
  /** Question posée avant l'envoi (suppression). */
  confirmation?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { addToast } = useToast();
  const formulaire = useRef<HTMLFormElement>(null);
  const saisieRefusee = useRef<FormData | null>(null);
  // La notification part dès la réponse de l'action, et non dans un effet : une
  // suppression réussie retire ce formulaire de la page avant tout effet.
  const [etat, formAction, enCours] = useActionState(async (precedent: EtatAction, formData: FormData) => {
    const suivant = await action(precedent, formData);
    if (suivant) addToast({ type: suivant.ok ? "success" : "error", message: suivant.message });
    saisieRefusee.current = suivant && !suivant.ok ? formData : null;
    return suivant;
  }, undefined);

  // React vide le formulaire après chaque envoi. Si l'action a refusé, la saisie
  // est remise en place : un texte long n'est pas à retaper pour une date oubliée.
  useEffect(() => {
    if (saisieRefusee.current && formulaire.current) restaurerSaisie(formulaire.current, saisieRefusee.current);
    saisieRefusee.current = null;
  }, [etat]);

  return (
    <form
      ref={formulaire}
      action={formAction}
      onSubmit={(e) => {
        if (confirmation && !window.confirm(confirmation)) e.preventDefault();
      }}
      className={className}
    >
      <fieldset disabled={enCours} className="contents">
        {children}
      </fieldset>
      {etat?.lignesEnErreur && etat.lignesEnErreur.length > 0 && <RapportImport lignes={etat.lignesEnErreur} />}
      {etat?.acces && etat.acces.length > 0 && <AccesARemettre acces={etat.acces} entete={etat.fiche ?? null} />}
      {etat?.secret && (
        <p
          role="status"
          className="basis-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-ink-primary"
        >
          {etat.message}{" "}
          <code dir="ltr" className="select-all font-mono text-base font-bold">
            {etat.secret}
          </code>
        </p>
      )}
    </form>
  );
}

/** Rapport d'un import refusé : rien n'a été créé, voici les lignes à corriger. */
function RapportImport({ lignes }: { lignes: { ligne: number; message: string }[] }) {
  const t = useTranslations("imports.rapport");
  return (
    <div role="alert" className="basis-full rounded-lg border border-red-500/40 bg-red-500/10 p-3 sm:col-span-full">
      <p className="mb-2 text-sm font-semibold text-ink-primary">{t("titre", { n: lignes.length })}</p>
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto text-sm text-ink-primary">
        {lignes.map((l) => (
          <li key={`${l.ligne}-${l.message}`}>
            <span className="font-mono font-bold">{t("ligne", { n: l.ligne })}</span> <span dir="auto">{l.message}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-secondary">{t("aide")}</p>
    </div>
  );
}

type AccesCree = NonNullable<NonNullable<EtatAction>["acces"]>;

function champCsv(valeur: string): string {
  return `"${valeur.replace(/"/g, '""')}"`;
}

/**
 * Identifiants et mots de passe provisoires, tels que l'action vient de les
 * renvoyer. Ils ne sont pas relisibles ensuite : la liste se télécharge ou
 * s'imprime avant de quitter la page.
 */
function AccesARemettre({ acces, entete }: { acces: AccesCree; entete: EnteteFiche | null }) {
  const t = useTranslations("comptes.acces");
  const cadre = useRef<HTMLIFrameElement | null>(null);

  /**
   * Fiches à imprimer, une page par personne : le document est construit ici,
   * dans le navigateur (les mots de passe ne repartent pas vers le serveur),
   * puis imprimé depuis un cadre caché. « Enregistrer au format PDF » dans la
   * fenêtre d'impression en fait un PDF.
   */
  async function imprimerFiches() {
    const adresseConnexion = `${window.location.origin}/connexion`;
    const { toString: codeQr } = await import("qrcode");
    const qrSvg = await codeQr(adresseConnexion, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    const document_ = construireFiches(acces, { entete, adresseConnexion, qrSvg });

    cadre.current?.remove();
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.title = t("fiches");
    iframe.style.cssText = "position:fixed;width:0;height:0;border:0;inset-inline-start:-9999px";
    iframe.srcdoc = document_;
    iframe.onload = () => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    };
    document.body.appendChild(iframe);
    cadre.current = iframe;
  }

  function telecharger() {
    const lignes = [[t("nom"), t("connexion"), t("motDePasse")], ...acces.map((a) => [a.nomComplet, a.connexion, a.motDePasse])];
    // BOM : sans lui, Excel lit mal les accents et l'arabe.
    const contenu = "\ufeff" + lignes.map((l) => l.map(champCsv).join(";")).join("\r\n");
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(new Blob([contenu], { type: "text/csv;charset=utf-8" }));
    lien.download = "cartabo-acces.csv";
    lien.click();
    URL.revokeObjectURL(lien.href);
  }

  return (
    <div role="status" className="basis-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 sm:col-span-full">
      <p className="mb-2 text-sm font-semibold text-ink-primary">{t("titre", { n: acces.length })}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-start text-sm text-ink-primary">
          <thead>
            <tr className="text-xs text-ink-secondary">
              <th className="py-1 pe-3 text-start font-medium">{t("nom")}</th>
              <th className="py-1 pe-3 text-start font-medium">{t("connexion")}</th>
              <th className="py-1 text-start font-medium">{t("motDePasse")}</th>
            </tr>
          </thead>
          <tbody>
            {acces.map((a) => (
              <tr key={a.connexion} className="border-t border-emerald-500/20">
                <td className="py-1 pe-3">{a.nomComplet}</td>
                <td className="py-1 pe-3">
                  <code dir="ltr" className="select-all font-mono">{a.connexion}</code>
                </td>
                <td className="py-1">
                  <code dir="ltr" className="select-all font-mono font-bold">{a.motDePasse}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 print:hidden">
        <button type="button" onClick={telecharger} className="btn-secondary">{t("telecharger")}</button>
        <button type="button" onClick={imprimerFiches} className="btn-primary">{t("fiches")}</button>
        <button type="button" onClick={() => window.print()} className="btn-secondary">{t("imprimer")}</button>
        <span className="text-xs text-ink-secondary">{t("aide")}</span>
      </div>
    </div>
  );
}
