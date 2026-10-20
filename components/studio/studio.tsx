"use client";

import { IconeOutil } from "@/components/ui/icones-outils";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ArrowLeft, Eye, FileUp, LayoutGrid, Lightbulb, Maximize, Minimize, PanelsLeftRight, PencilLine, Plus, Send, Settings2, X } from "lucide-react";
import { DEFINITIONS, attendUneReponse, definition, nouveauBloc } from "@/lib/studio/blocs/registre";
import { COMPOSANTS } from "@/lib/studio/blocs/composants";
import type { MetaBloc } from "@/lib/studio/blocs/types";
import { idDeBloc, TITRE_MAX } from "@/lib/studio/regles";
import type { BlocCours, ContenuCours } from "@/lib/studio/types";
import { FournisseurMedias, type Medias } from "@/lib/studio/blocs/medias-contexte";
import type { SorteMedia } from "@/lib/studio/medias";
import { adresseDePage, adresseDePageEnseignant } from "@/lib/cours-html/catalogue-regles";
import { confirmerMediaAction, enregistrerCoursAction, preparerMediaAction, publierCoursAction, restaurerVersionAction } from "@/app/(espace)/enseignant/studio/actions";
import { useToast } from "@/components/ui/toast";
import { BlocStudio } from "./bloc-studio";
import { MenuInsertion } from "./menu-insertion";
import { DonnerCours } from "./donner-cours";
import { PanneauPartage, type InfosPartage } from "./panneau-partage";
import { Palette } from "./palette";
import { PageCours } from "./lecture/page-cours";

/** Outils proposés en grand sur un cours vide. */
const DEMARRAGE = ["titre", "texte", "qcm", "document", "video", "image"];
const CLE_ASTUCE = "cartabo-studio-astuce-vue";
const CLE_LARGE = "cartabo-studio-large";

/** Délai entre la dernière modification et l'enregistrement automatique. */
const DELAI_ENREGISTREMENT_MS = 1500;
const CLE_LOCALE = (id: string) => `cartabo-studio:${id}`;

type CoursStudio = {
  id: string;
  titre: string;
  titreAr: string | null;
  langue: "FR" | "AR";
  statut: "BROUILLON" | "PUBLIE" | "ARCHIVE";
  contenu: ContenuCours;
  /** Date du dernier enregistrement en base (ISO) : sert à ne pas écraser un autre onglet. */
  enregistreLe: string;
  matiere: string;
  niveau: string | null;
  versions: number;
};
type CopieLocale = { titre: string; titreAr: string | null; langue: "FR" | "AR"; contenu: ContenuCours; base: string };
type Etat = "enregistre" | "modifie" | "enregistrement" | "horsLigne" | "conflit" | "titreVide" | "erreur";

/**
 * Studio de création de cours, en plein écran : la palette des outils à
 * gauche, la page du cours au centre, les réglages du bloc choisi à droite
 * (des tiroirs sur tablette et téléphone). Enregistrement automatique 1,5 s
 * après la dernière modification, avec une copie sur l'appareil en cas de
 * coupure du réseau.
 */
export function Studio({ cours, outils, medias: mediasInitiaux, classes, versionsPubliees = [], partage }: { cours: CoursStudio; outils: string[]; /** Partage et co-édition (absent : cours personnel, propriétaire). */ partage?: InfosPartage; /** Adresses de lecture des fichiers du cours, par chemin. */ medias: Record<string, string>; /** Classes où donner le cours. */ classes: { id: string; nom: string }[]; /** Versions publiées, la plus récente d'abord. */ versionsPubliees?: { id: string; numero: number; publieLe: string }[] }) {
  const t = useTranslations("studio");
  const { addToast } = useToast();
  const [titre, setTitre] = useState(cours.titre);
  const [titreAr, setTitreAr] = useState(cours.titreAr ?? "");
  const [langueCours, setLangueCours] = useState(cours.langue);
  const [blocs, setBlocs] = useState<ContenuCours>(cours.contenu);
  const [statut, setStatut] = useState(cours.statut);
  const [versions, setVersions] = useState(cours.versions);
  const [selection, setSelection] = useState<string | null>(cours.contenu[0]?.id ?? null);
  const [focusSur, setFocusSur] = useState<string | null>(null);
  const [apercu, setApercu] = useState(false);
  // Cours vide : la palette des outils s'ouvre d'emblée (tiroir sur tablette ; toujours visible sur ordinateur).
  const [tiroir, setTiroir] = useState<"palette" | "reglages" | null>(cours.contenu.length === 0 ? "palette" : null);
  const [insertion, setInsertion] = useState<{ apres: string | null; remplacer: boolean } | null>(null);
  const [etat, setEtat] = useState<Etat>("enregistre");
  const [copieTrouvee, setCopieTrouvee] = useState<CopieLocale | null>(null);
  // Relance l'enregistrement quand une modification est arrivée pendant le précédent.
  const [relance, setRelance] = useState(0);
  const base = useRef(cours.enregistreLe);
  const modifications = useRef(0);
  const enCours = useRef(false);
  const langue = langueCours === "AR" ? "ar" : "fr";
  // Un collègue invité modifie le cours ; seul son auteur le publie et le donne.
  const proprietaire = partage?.proprietaire ?? true;

  // ── Fichiers (images, vidéos) : envoi direct vers le stockage, adresses de lecture signées ──
  const [adresses, setAdresses] = useState(mediasInitiaux);
  const envoyerMedia = useCallback(async (fichier: File, sorte: SorteMedia) => {
    try {
      const prepare = await preparerMediaAction({ coursId: cours.id, sorte, nom: fichier.name, taille: fichier.size });
      if (!prepare.ok) return { ok: false as const, erreur: prepare.erreur };
      const depot = await fetch(prepare.adresse, { method: "PUT", headers: { "content-type": prepare.type, "x-upsert": "false" }, body: fichier }).catch(() => null);
      if (!depot?.ok) return { ok: false as const, erreur: "stockage" };
      const confirme = await confirmerMediaAction(cours.id, sorte, prepare.chemin);
      if (!confirme.ok) return { ok: false as const, erreur: confirme.erreur };
      setAdresses((a) => ({ ...a, [confirme.chemin]: confirme.adresse }));
      return { ok: true as const, chemin: confirme.chemin };
    } catch {
      return { ok: false as const, erreur: "reseau" };
    }
  }, [cours.id]);
  const medias = useMemo<Medias>(() => ({ adresse: (chemin) => adresses[chemin] ?? null, envoyer: envoyerMedia, pageBibliotheque: (page, langue) => adresseDePage(page, langue, { cours: cours.id }), pageEnseignant: (bloc, langue) => adresseDePageEnseignant(bloc, langue, { cours: cours.id }) }), [adresses, envoyerMedia, cours.id]);

  // ── Aperçu élève : réponses d'essai, gardées le temps de l'aperçu ──
  const [reponses, setReponses] = useState<Record<string, unknown>>({});
  const [corriges, setCorriges] = useState<Set<string>>(new Set());

  const metas = useMemo(() => DEFINITIONS.map((d) => d.meta).filter((m) => outils.includes(m.type)), [outils]);
  const nomDe = useCallback((type: string) => {
    const m = definition(type)?.meta;
    return m ? t(`blocs.${m.cle}.nom`) : type;
  }, [t]);

  // ── Copie locale ──
  // À l'ouverture : une copie faite sur la version en base (modifications non envoyées) est reprise d'office ;
  // une copie plus ancienne que la base est proposée.
  useEffect(() => {
    try {
      const brut = localStorage.getItem(CLE_LOCALE(cours.id));
      if (!brut) return;
      const copie = JSON.parse(brut) as CopieLocale;
      if (copie.base === cours.enregistreLe) {
        setTitre(copie.titre);
        setTitreAr(copie.titreAr ?? "");
        setLangueCours(copie.langue);
        setBlocs(copie.contenu);
        modifications.current++;
        setEtat("modifie");
      } else if (new Date(copie.base) < new Date(cours.enregistreLe)) {
        setCopieTrouvee(copie);
      }
    } catch {
      // Copie illisible ou stockage indisponible : on part de la base.
    }
  }, [cours.id, cours.enregistreLe]);

  const enregistrerLocalement = useCallback((copie: CopieLocale) => {
    try {
      localStorage.setItem(CLE_LOCALE(cours.id), JSON.stringify(copie));
    } catch {
      // Stockage plein ou indisponible : l'enregistrement en ligne reste.
    }
  }, [cours.id]);

  // ── Enregistrement automatique ──
  const enregistrer = useCallback(async () => {
    if (enCours.current) return;
    if (!titre.trim()) {
      setEtat("titreVide");
      return;
    }
    enCours.current = true;
    const numero = modifications.current;
    setEtat("enregistrement");
    try {
      const resultat = await enregistrerCoursAction({ coursId: cours.id, titre, titreAr: titreAr.trim() || null, langue: langueCours, contenu: blocs, base: base.current });
      if (resultat.ok) {
        base.current = resultat.enregistreLe;
        if (modifications.current === numero) {
          setEtat("enregistre");
          try {
            localStorage.removeItem(CLE_LOCALE(cours.id));
          } catch {
            // Rien à faire.
          }
        } else {
          setEtat("modifie");
          setRelance((r) => r + 1);
        }
      } else setEtat(resultat.erreur === "conflit" ? "conflit" : "erreur");
    } catch {
      setEtat("horsLigne");
    } finally {
      enCours.current = false;
    }
  }, [blocs, cours.id, langueCours, titre, titreAr]);

  useEffect(() => {
    if (etat !== "modifie" && etat !== "titreVide") return;
    enregistrerLocalement({ titre, titreAr: titreAr || null, langue: langueCours, contenu: blocs, base: base.current });
    const minuteur = window.setTimeout(() => void enregistrer(), DELAI_ENREGISTREMENT_MS);
    return () => window.clearTimeout(minuteur);
  }, [blocs, titre, titreAr, langueCours, etat, relance, enregistrer, enregistrerLocalement]);

  // Réseau revenu : on renvoie.
  useEffect(() => {
    const retour = () => etat === "horsLigne" && setEtat("modifie");
    window.addEventListener("online", retour);
    return () => window.removeEventListener("online", retour);
  }, [etat]);

  // Quitter avec des modifications non envoyées : le navigateur prévient.
  useEffect(() => {
    const avant = (e: BeforeUnloadEvent) => {
      if (etat !== "enregistre") e.preventDefault();
    };
    window.addEventListener("beforeunload", avant);
    return () => window.removeEventListener("beforeunload", avant);
  }, [etat]);

  const modifier = useCallback(() => {
    modifications.current++;
    setEtat((e) => (e === "conflit" ? e : "modifie"));
  }, []);

  // ── Blocs ──
  const majBlocs = (suivants: ContenuCours) => {
    setBlocs(suivants);
    modifier();
  };
  const ajouter = (type: string, apres: string | null, remplacer = false) => {
    const bloc = nouveauBloc(type, idDeBloc(new Set(blocs.map((b) => b.id))));
    if (!bloc) return;
    const i = apres ? blocs.findIndex((b) => b.id === apres) : blocs.length - 1;
    const suivants = [...blocs];
    if (remplacer && i >= 0) suivants.splice(i, 1, bloc);
    else suivants.splice(i + 1, 0, bloc);
    majBlocs(suivants);
    setSelection(bloc.id);
    setFocusSur(bloc.id);
    setInsertion(null);
    setTiroir(null);
  };
  const deplacer = (id: string, sens: -1 | 1) => {
    const i = blocs.findIndex((b) => b.id === id);
    const j = i + sens;
    if (i < 0 || j < 0 || j >= blocs.length) return;
    majBlocs(arrayMove(blocs, i, j));
  };
  const dupliquer = (id: string) => {
    const i = blocs.findIndex((b) => b.id === id);
    if (i < 0) return;
    const copie: BlocCours = { ...structuredClone(blocs[i]), id: idDeBloc(new Set(blocs.map((b) => b.id))) };
    majBlocs([...blocs.slice(0, i + 1), copie, ...blocs.slice(i + 1)]);
    setSelection(copie.id);
  };
  const supprimer = (id: string) => {
    const i = blocs.findIndex((b) => b.id === id);
    majBlocs(blocs.filter((b) => b.id !== id));
    setSelection(blocs[i + 1]?.id ?? blocs[i - 1]?.id ?? null);
  };
  const changerProps = (id: string, props: Record<string, unknown>) => majBlocs(blocs.map((b) => (b.id === id ? { ...b, props } : b)));

  const capteurs = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const finDuGlisser = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    majBlocs(arrayMove(blocs, blocs.findIndex((b) => b.id === active.id), blocs.findIndex((b) => b.id === over.id)));
  };

  // ── Publier ──
  const [publication, setPublication] = useState(false);
  const [donner, setDonner] = useState(false);
  // Les trois étapes du studio, montrées jusqu'à ce que l'enseignant ferme l'astuce.
  const [astuce, setAstuce] = useState(false);
  useEffect(() => {
    try {
      setAstuce(!localStorage.getItem(CLE_ASTUCE));
    } catch {
      // Stockage indisponible : pas d'astuce.
    }
  }, []);
  // ── Place pour travailler : panneaux latéraux masquables, plein écran ──
  const [large, setLarge] = useState(false);
  const [pleinEcran, setPleinEcran] = useState(false);
  useEffect(() => {
    try {
      setLarge(localStorage.getItem(CLE_LARGE) === "1");
    } catch {
      // Stockage indisponible : panneaux visibles.
    }
    const suivre = () => setPleinEcran(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", suivre);
    return () => document.removeEventListener("fullscreenchange", suivre);
  }, []);
  const basculerLarge = () => {
    setLarge((l) => {
      try { localStorage.setItem(CLE_LARGE, l ? "0" : "1"); } catch { /* rien */ }
      return !l;
    });
  };
  const basculerPleinEcran = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  // Studio ouvert dans un onglet à part (depuis la bibliothèque) : « Quitter » ferme l'onglet et rafraîchit la bibliothèque.
  const quitter = (e: React.MouseEvent) => {
    if (!window.opener || window.opener.closed) return;
    e.preventDefault();
    try { window.opener.location.reload(); } catch { /* autre origine : rien */ }
    window.close();
  };

  const publier = async () => {
    setPublication(true);
    try {
      if (etat !== "enregistre") await enregistrer();
      const resultat = await publierCoursAction(cours.id);
      if (resultat.ok) {
        setStatut("PUBLIE");
        setVersions(resultat.numero);
        addToast({ type: "success", message: t("publie", { numero: resultat.numero }) });
        // Publié : on propose aussitôt de le donner à une classe.
        setDonner(true);
      } else if (resultat.probleme) {
        // Un bloc incomplet : on l'affiche et on dit ce qui manque.
        const { blocId, cle, raison } = resultat.probleme;
        setApercu(false);
        setSelection(blocId);
        document.getElementById(`bloc-${blocId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        addToast({ type: "error", message: t("erreurs.incomplet", { probleme: t(`blocs.${cle}.problemes.${raison}`) }) });
      } else addToast({ type: "error", message: t(`erreurs.${resultat.erreur}`) });
    } catch {
      addToast({ type: "error", message: t("erreurs.reseau") });
    } finally {
      setPublication(false);
    }
  };

  // ── Restaurer une version publiée dans le brouillon ──
  const restaurer = async (versionId: string, numero: number) => {
    if (!window.confirm(t("versions.confirmer", { numero }))) return;
    const r = await restaurerVersionAction(cours.id, versionId).catch(() => null);
    if (r?.ok) {
      try {
        localStorage.removeItem(CLE_LOCALE(cours.id));
      } catch {
        // Rien à faire.
      }
      // Le contenu restauré est relu depuis la base.
      window.location.reload();
    } else addToast({ type: "error", message: t(`erreurs.${r && !r.ok ? r.erreur : "reseau"}`) });
  };

  const blocChoisi = blocs.find((b) => b.id === selection) ?? null;
  const Reglages = blocChoisi ? COMPOSANTS[blocChoisi.type]?.Reglages : undefined;

  const panneauReglages = (
    <div className="flex flex-col gap-4">
      <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("reglages.bloc")}</p>
      {blocChoisi ? (
        <>
          {(() => {
            const m = definition(blocChoisi.type)?.meta;
            const Icone = m?.icone;
            return (
              <div className="flex items-center gap-2">
                {Icone && <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sauge/70"><IconeOutil type={blocChoisi.type} icone={Icone} taille={30} /></span>}
                <span className="min-w-0">
                  <span className="block font-bold text-ink-primary">{nomDe(blocChoisi.type)}</span>
                  {m && <span className="block text-xs text-ink-secondary">{t(`blocs.${m.cle}.description`)}</span>}
                </span>
              </div>
            );
          })()}
          {Reglages ? <Reglages props={blocChoisi.props} onChange={(p) => changerProps(blocChoisi.id, p)} langue={langue} /> : <p className="text-sm text-ink-muted">{t("reglages.aucun")}</p>}
        </>
      ) : (
        <p className="rounded-xl border border-dashed border-space-border p-3 text-sm text-ink-secondary">{t("reglages.choisir")}</p>
      )}
      <hr className="border-space-border" />
      <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("reglages.cours")}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ink-muted">{t("reglages.matiere")}</dt>
        <dd className="text-ink-primary">{cours.matiere}</dd>
        {cours.niveau && (
          <>
            <dt className="text-ink-muted">{t("reglages.niveau")}</dt>
            <dd className="text-ink-primary">{cours.niveau}</dd>
          </>
        )}
        <dt className="text-ink-muted">{t("reglages.statut")}</dt>
        <dd className="text-ink-primary">{t(`statuts.${statut}`)}{versions > 0 ? ` · ${t("reglages.versions", { n: versions })}` : ""}</dd>
      </dl>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("langueDuCours")}</span>
        <select value={langueCours} onChange={(e) => { setLangueCours(e.target.value === "AR" ? "AR" : "FR"); modifier(); }} className="input min-h-11">
          <option value="FR">Français</option>
          <option value="AR">العربية</option>
        </select>
        <span className="text-xs text-ink-muted">{t("langueAide")}</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("reglages.titreAr")}</span>
        <input value={titreAr} maxLength={TITRE_MAX} onChange={(e) => { setTitreAr(e.target.value); modifier(); }} className="input" dir="rtl" lang="ar" />
      </label>
      {partage && (
        <div className="flex flex-col gap-2">
          <hr className="border-space-border" />
          <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("partage.titre")}</p>
          <PanneauPartage coursId={cours.id} infos={partage} />
        </div>
      )}
      {proprietaire && versionsPubliees.length > 0 && (
        <div className="flex flex-col gap-2">
          <hr className="border-space-border" />
          <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("versions.titre")}</p>
          <ul className="flex flex-col gap-1">
            {versionsPubliees.map((v) => (
              <li key={v.id} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 text-ink-primary">{t("versions.ligne", { numero: v.numero, date: new Date(v.publieLe).toLocaleDateString(langue === "ar" ? "ar-TN" : "fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })}</span>
                <button type="button" onClick={() => void restaurer(v.id, v.numero)} className="btn-ghost min-h-9 px-2 text-xs">{t("versions.restaurer")}</button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-muted">{t("versions.aide")}</p>
        </div>
      )}
    </div>
  );

  const COULEUR_ETAT: Record<Etat, string> = {
    enregistre: "text-succes-texte",
    modifie: "text-ink-muted",
    enregistrement: "text-ink-muted",
    horsLigne: "text-attention-texte",
    conflit: "text-erreur-texte",
    titreVide: "text-attention-texte",
    erreur: "text-erreur-texte",
  };

  return (
    <FournisseurMedias value={medias}>
    <div className="fixed inset-0 z-40 flex flex-col bg-space-bg">
      {/* Barre du haut */}
      <header className="flex min-h-16 flex-wrap items-center gap-2 border-b border-space-border bg-space-surface px-3 py-2 lg:px-4">
        <Link href="/enseignant/studio" onClick={quitter} className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-ink-secondary hover:bg-sauge hover:text-vert" aria-label={t("quitter")}>
          <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
          <span className="hidden sm:inline">{t("quitter")}</span>
        </Link>
        <input
          value={titre}
          maxLength={TITRE_MAX}
          onChange={(e) => { setTitre(e.target.value); modifier(); }}
          aria-label={t("titreDuCours")}
          placeholder={t("titreDuCours")}
          className="min-h-11 min-w-[12rem] flex-1 rounded-lg border border-transparent bg-transparent px-2 font-heading text-lg font-extrabold text-ink-primary hover:border-space-border focus:border-vert focus:outline-none"
          dir="auto"
        />
        <span role="status" aria-live="polite" className={`order-last flex w-full items-center gap-1.5 text-xs font-semibold sm:order-none sm:w-auto ${COULEUR_ETAT[etat]}`}>
          <span aria-hidden className={`h-2 w-2 rounded-full ${etat === "enregistre" ? "bg-succes-texte" : etat === "conflit" || etat === "erreur" ? "bg-erreur-texte" : etat === "horsLigne" || etat === "titreVide" ? "bg-attention-texte" : "animate-pulse bg-ink-muted"}`} />
          {t(`etats.${etat}`)}
        </span>
        {/* Deux modes, côte à côte : écrire le cours, ou le voir comme l'élève. */}
        <div role="radiogroup" aria-label={t("mode")} className="flex rounded-xl bg-space-surface2 p-1">
          {([[false, PencilLine, "modifier"], [true, Eye, "apercu"]] as const).map(([valeur, Icone, cle]) => (
            <button key={cle} type="button" role="radio" aria-checked={apercu === valeur} onClick={() => setApercu(valeur)} className={`flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-bold ${apercu === valeur ? "bg-space-surface text-vert shadow-sm" : "text-ink-secondary hover:text-vert"}`}>
              <Icone className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">{t(cle)}</span>
            </button>
          ))}
        </div>
        {!apercu && (
          <>
            <button type="button" onClick={() => setTiroir("palette")} className={`btn-secondary min-h-11 ${large ? "" : "lg:hidden"}`}>
              <LayoutGrid className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">{t("palette.titre")}</span>
            </button>
            <button type="button" onClick={() => setTiroir("reglages")} className={`btn-secondary min-h-11 ${large ? "" : "lg:hidden"}`} aria-label={t("reglages.titre")}>
              <Settings2 className="h-4 w-4" aria-hidden />
            </button>
          </>
        )}
        <button type="button" onClick={basculerLarge} aria-pressed={large} className={`hidden min-h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-bold lg:flex ${large ? "border-vert bg-sauge text-vert" : "border-space-border text-ink-secondary hover:text-vert"}`} title={t(large ? "place.panneaux" : "place.large")}>
          <PanelsLeftRight className="h-4 w-4" aria-hidden />
          <span className="hidden whitespace-nowrap 2xl:inline">{t(large ? "place.panneaux" : "place.large")}</span>
          <span className="sr-only 2xl:hidden">{t(large ? "place.panneaux" : "place.large")}</span>
        </button>
        <button type="button" onClick={basculerPleinEcran} aria-pressed={pleinEcran} className="flex h-11 w-11 items-center justify-center rounded-xl border border-space-border text-ink-secondary hover:text-vert" title={t(pleinEcran ? "place.quitterPleinEcran" : "place.pleinEcran")} aria-label={t(pleinEcran ? "place.quitterPleinEcran" : "place.pleinEcran")}>
          {pleinEcran ? <Minimize className="h-4 w-4" aria-hidden /> : <Maximize className="h-4 w-4" aria-hidden />}
        </button>
        {proprietaire && versions > 0 && (
          <button type="button" onClick={() => setDonner(true)} className="btn-secondary min-h-11">
            <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
            <span className="hidden 2xl:inline">{t("donnerAUneClasse")}</span>
            <span className="sr-only 2xl:hidden">{t("donnerAUneClasse")}</span>
          </button>
        )}
        {proprietaire && <button type="button" onClick={publier} disabled={publication || blocs.length === 0} className="btn-primary min-h-11">
          {t(statut === "PUBLIE" ? "republier" : "publier")}
        </button>}
      </header>

      {copieTrouvee && (
        <div role="alert" className="flex flex-wrap items-center gap-2 border-b border-attention-texte/30 bg-attention-fond px-4 py-2 text-sm text-attention-texte">
          {t("copieLocale.texte")}
          <button type="button" className="btn-secondary min-h-11" onClick={() => { setTitre(copieTrouvee.titre); setTitreAr(copieTrouvee.titreAr ?? ""); setLangueCours(copieTrouvee.langue); setBlocs(copieTrouvee.contenu); setCopieTrouvee(null); modifier(); }}>{t("copieLocale.reprendre")}</button>
          <button type="button" className="btn-ghost min-h-11" onClick={() => { setCopieTrouvee(null); try { localStorage.removeItem(CLE_LOCALE(cours.id)); } catch { /* rien */ } }}>{t("copieLocale.ignorer")}</button>
        </div>
      )}
      {astuce && (
        <div className="flex items-center gap-3 border-b border-info-texte/20 bg-info-fond px-4 py-2 text-sm text-info-texte">
          <Lightbulb className="h-5 w-5 shrink-0" aria-hidden />
          <ol className="flex min-w-0 flex-1 flex-wrap gap-x-5 gap-y-1">
            {(["un", "deux", "trois"] as const).map((n, i) => (
              <li key={n}><strong>{i + 1}.</strong> {t(`astuce.${n}`)}</li>
            ))}
          </ol>
          <button type="button" onClick={() => { setAstuce(false); try { localStorage.setItem(CLE_ASTUCE, "1"); } catch { /* rien */ } }} aria-label={t("fermer")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-white/40"><X className="h-4 w-4" aria-hidden /></button>
        </div>
      )}
      {etat === "conflit" && <p role="alert" className="border-b border-erreur-texte/30 bg-erreur-fond px-4 py-2 text-sm text-erreur-texte">{t("conflit")}</p>}

      <div className="flex min-h-0 flex-1">
        {/* Palette (ordinateur) */}
        <aside aria-label={t("palette.titre")} className={`hidden w-72 shrink-0 overflow-y-auto border-e border-space-border bg-space-surface p-3 ${large ? "" : "lg:block"}`}>
          <Palette outils={metas} onAjouter={(type) => ajouter(type, selection)} />
        </aside>

        {/* Page du cours */}
        <main className="min-w-0 flex-1 overflow-y-auto px-3 py-6 sm:px-6">
          <div className={`mx-auto flex flex-col gap-3 ${large ? "max-w-5xl" : "max-w-3xl"}`} dir={langue === "ar" ? "rtl" : "ltr"} lang={langue}>
            {apercu ? (
              <PageCours
                titre={(langue === "ar" && titreAr ? titreAr : titre) || t("titreDuCours")}
                sousTitre={t("pageCours.apercu")}
                retour={() => setApercu(false)}
                libelleRetour={t("pageCours.retourEdition")}
                langue={langue}
                commenceParUnTitre={blocs[0]?.type === "titre"}
                actions={
                  <button type="button" onClick={() => setApercu(false)} className="btn-secondary min-h-11">
                    <PencilLine className="h-4 w-4" aria-hidden />
                    <span className="hidden sm:inline">{t("modifier")}</span>
                  </button>
                }
              >
                {blocs.map((b) => {
                  const C = COMPOSANTS[b.type];
                  if (!C) return null;
                  const repond = attendUneReponse(b.type);
                  const corrige = corriges.has(b.id);
                  const corrigeable = !!definition(b.type)?.grade;
                  return (
                    <C.Viewer
                      key={b.id}
                      props={b.props}
                      langue={langue}
                      blocId={b.id}
                      reponse={reponses[b.id]}
                      onReponse={repond ? (r: unknown) => setReponses((rs) => ({ ...rs, [b.id]: r })) : undefined}
                      corrige={corrige}
                      onVerifier={corrigeable ? () => setCorriges((c) => new Set(c).add(b.id)) : undefined}
                      onRecommencer={corrigeable ? () => { setCorriges((c) => { const s = new Set(c); s.delete(b.id); return s; }); setReponses((rs) => { const { [b.id]: _, ...reste } = rs; return reste; }); } : undefined}
                    />
                  );
                })}
              </PageCours>
            ) : (
              <>
                <DndContext sensors={capteurs} collisionDetection={closestCenter} onDragEnd={finDuGlisser}>
                  <SortableContext items={blocs.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                    {blocs.map((b, i) => (
                      <BlocStudio
                        key={b.id}
                        bloc={b}
                        nom={nomDe(b.type)}
                        langue={langue}
                        selectionne={b.id === selection}
                        premier={i === 0}
                        dernier={i === blocs.length - 1}
                        autoFocus={b.id === focusSur}
                        onSelect={() => setSelection(b.id)}
                        onChange={(p) => changerProps(b.id, p)}
                        onMonter={() => deplacer(b.id, -1)}
                        onDescendre={() => deplacer(b.id, 1)}
                        onDupliquer={() => dupliquer(b.id)}
                        onSupprimer={() => supprimer(b.id)}
                        onAjouterApres={() => setInsertion({ apres: b.id, remplacer: false })}
                        onSlash={() => setInsertion({ apres: b.id, remplacer: true })}
                      />
                    ))}
                  </SortableContext>
                </DndContext>
                {blocs.length === 0 && (
                  <section className="card flex flex-col items-center gap-4 p-6 text-center sm:p-8" aria-labelledby="titre-depart">
                    <h2 id="titre-depart" className="font-heading text-2xl font-extrabold text-ink-primary">{t("depart.titre")}</h2>
                    <p className="max-w-md text-sm text-ink-secondary">{t("depart.texte")}</p>
                    <ul className="grid w-full max-w-lg grid-cols-2 gap-2 sm:grid-cols-3">
                      {DEMARRAGE.filter((type) => outils.includes(type)).map((type) => {
                        const m = definition(type)!.meta;
                        const Icone = m.icone;
                        return (
                          <li key={type}>
                            <button type="button" onClick={() => ajouter(type, null)} className="flex min-h-20 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-space-border p-2 hover:border-vert/60 hover:bg-sauge/50">
                              <IconeOutil type={type} icone={Icone} taille={32} />
                              <span className="text-sm font-bold text-ink-primary">{t(`blocs.${m.cle}.nom`)}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <Link href="/enseignant/studio/nouveau?depuis=importer" className="btn-secondary min-h-11">
                      <FileUp className="h-4 w-4" aria-hidden />
                      {t("depart.ia")}
                    </Link>
                  </section>
                )}
                <button type="button" onClick={() => setInsertion({ apres: blocs.at(-1)?.id ?? null, remplacer: false })} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-space-border text-sm font-bold text-ink-secondary hover:border-vert hover:text-vert">
                  <Plus className="h-5 w-5" aria-hidden />
                  {t("ajouterBloc")}
                </button>
                <p className="text-center text-xs text-ink-muted">{t("astuceSlash")}</p>
              </>
            )}
          </div>
        </main>

        {/* Réglages (ordinateur) */}
        <aside aria-label={t("reglages.titre")} className={`hidden w-80 shrink-0 overflow-y-auto border-s border-space-border bg-space-surface p-4 ${large ? "" : "lg:block"}`}>
          {panneauReglages}
        </aside>
      </div>

      {/* Tiroirs (tablette et téléphone) */}
      {tiroir && (
        <div className={`fixed inset-0 z-[60] ${large ? "" : "lg:hidden"}`}>
          <div className="absolute inset-0 bg-encre/40" onClick={() => setTiroir(null)} />
          <div role="dialog" aria-modal="true" aria-label={t(tiroir === "palette" ? "palette.titre" : "reglages.titre")} className={`absolute inset-y-0 flex w-80 max-w-[90vw] flex-col bg-space-surface shadow-flottante ${tiroir === "palette" ? "start-0" : "end-0"}`}>
            <div className="flex items-center justify-between border-b border-space-border px-3 py-2">
              <p className="font-bold text-ink-primary">{t(tiroir === "palette" ? "palette.titre" : "reglages.titre")}</p>
              <button type="button" onClick={() => setTiroir(null)} aria-label={t("fermer")} className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-sauge"><X className="h-5 w-5" aria-hidden /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">{tiroir === "palette" ? <Palette outils={metas} onAjouter={(type) => ajouter(type, selection)} /> : panneauReglages}</div>
          </div>
        </div>
      )}

      {donner && <DonnerCours coursId={cours.id} classes={classes} onFermer={() => setDonner(false)} />}
      {insertion && <MenuInsertion outils={metas} onChoisir={(type) => ajouter(type, insertion.apres, insertion.remplacer)} onFermer={() => setInsertion(null)} />}
    </div>
    </FournisseurMedias>
  );
}

export type { CoursStudio, MetaBloc };
