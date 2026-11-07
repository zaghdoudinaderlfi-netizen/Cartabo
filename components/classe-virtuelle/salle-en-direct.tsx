"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  ConnectionQuality, DisconnectReason, type LocalParticipant, type Participant, Room, RoomEvent, Track, type TrackPublication, VideoPresets,
} from "livekit-client";
import { ChevronLeft, DoorOpen, MessageSquare, PencilRuler, Presentation, Hand, Headphones, LogOut, Mic, MicOff, MonitorUp, Radio, Signal, Users, Video, VideoOff, WifiOff, X } from "lucide-react";
import { BATTEMENT_MS, RAFRAICHISSEMENT_MS, type EtatDuCours } from "@/lib/direct-regles";
import { estProf, lireReglagesSalle, userIdDe } from "@/lib/livekit-regles";
import { admettreAction, baisserMainsAction, couperMicrosAction, reglerAttenteAction, resultatsDirectAction, terminerCoursAction } from "@/app/(espace)/enseignant/direct-actions";
import { Commande, teinte } from "./classe-virtuelle";
import { ChoixDuCours, SceneProjection, useProjection, type CoursProjetable } from "./projection";
import { FilDiscussion, useDiscussion } from "./discussion";
import { TableauBlanc, useTableau } from "./tableau-blanc";

// Classe virtuelle, phase 2 : la vraie salle vidéo (LiveKit), dans Cartabo.
// Le prof voit toute la classe en mosaïque ; l'élève voit le prof (ou l'écran
// qu'il partage) en grand, et n'entend que l'audio des autres : sur un petit
// forfait, il ne reçoit pas la vidéo de ses camarades. Présence et mains levées
// passent par Cartabo (lib/direct.ts), comme avant : elles restent notées.

type Eleve = { id: string; nom: string };
type Etat = "accueil" | "connexion" | "en-salle" | "reconnexion" | "termine" | "erreur";

/** Une piste vidéo attachée à un élément <video> ; rien tant qu'elle n'est pas reçue. */
function PisteVideo({ publication, miroir = false, ajuster = "cover" }: { publication: TrackPublication; miroir?: boolean; ajuster?: "cover" | "contain" }) {
  const ref = useRef<HTMLVideoElement>(null);
  const piste = publication.track;
  useEffect(() => {
    const el = ref.current;
    if (!piste || !el) return;
    piste.attach(el);
    return () => {
      piste.detach(el);
    };
  }, [piste]);
  if (!piste) return null;
  return <video ref={ref} autoPlay playsInline muted className={`absolute inset-0 h-full w-full ${ajuster === "contain" ? "object-contain" : "object-cover"} ${miroir ? "-scale-x-100" : ""}`} />;
}

/** Le son d'un participant distant (les éléments <audio> sont cachés). */
function Son({ publication }: { publication: TrackPublication }) {
  const ref = useRef<HTMLAudioElement>(null);
  const piste = publication.track;
  useEffect(() => {
    const el = ref.current;
    if (!piste || !el) return;
    piste.attach(el);
    return () => {
      piste.detach(el);
    };
  }, [piste]);
  return <audio ref={ref} autoPlay />;
}

const camera = (p: Participant) => p.getTrackPublication(Track.Source.Camera);
const ecranDe = (p: Participant) => p.getTrackPublication(Track.Source.ScreenShare);
const videoVisible = (pub?: TrackPublication) => !!pub && !pub.isMuted && !!pub.track;
const QUALITE: Record<string, "bon" | "moyen" | "faible"> = { [ConnectionQuality.Excellent]: "bon", [ConnectionQuality.Good]: "moyen", [ConnectionQuality.Poor]: "faible", [ConnectionQuality.Lost]: "faible" };

/** Vignette d'un participant : sa caméra, ou ses initiales ; le micro, le nom, et un liseré vert quand il parle. */
function Tuile({ participant, nom, grande = false, local = false }: { participant: Participant; nom: string; grande?: boolean; local?: boolean }) {
  const cam = camera(participant);
  const micro = participant.isMicrophoneEnabled;
  return (
    <div className={`relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-encre ${participant.isSpeaking ? "ring-[3px] ring-vert" : "ring-1 ring-white/10"} ${grande ? "w-full" : ""}`}>
      {videoVisible(cam) ? (
        <PisteVideo publication={cam!} miroir={local} />
      ) : (
        <span className={`relative flex items-center justify-center rounded-full font-heading font-extrabold text-white ${grande ? "h-20 w-20 text-3xl" : "h-12 w-12 text-lg"}`} style={{ background: teinte(nom) }}>
          {nom.slice(0, 1).toUpperCase()}
        </span>
      )}
      <span className="absolute bottom-1.5 start-1.5 flex max-w-[85%] items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] font-semibold text-white">
        {micro ? <Mic className="h-3 w-3 shrink-0" aria-hidden /> : <MicOff className="h-3 w-3 shrink-0 text-[#f08a6c]" aria-hidden />}
        <span className="truncate" dir="auto">{nom}</span>
      </span>
    </div>
  );
}

export function SalleEnDirect({ vue, coursId, titre, classe, eleves, etatInitial, mainInitiale = false, retour, coursProjetables = [], classeId, prevenus }: {
  vue: "prof" | "eleve";
  coursId: string;
  titre: string;
  classe: string;
  /** Prof : les élèves de la classe (présences et mains levées). */
  eleves?: Eleve[];
  etatInitial?: EtatDuCours;
  mainInitiale?: boolean;
  /** Où revenir en quittant. */
  retour: string;
  /** Prof : les cours du studio qu'il peut projeter pendant le direct (phase 3). */
  coursProjetables?: CoursProjetable[];
  /** Prof : la classe, pour faire l'appel à la fin du cours. */
  classeId?: string;
  /** Prof : nombre d'élèves prévenus au démarrage du cours. */
  prevenus?: number;
}) {
  const t = useTranslations("classe");
  const router = useRouter();
  const prof = vue === "prof";
  const langue = useLocale() === "ar" ? "ar" : "fr";
  const projection = useProjection({ prof, coursEnDirectId: coursId });
  const [choixCours, setChoixCours] = useState(false);
  const [onglet, setOnglet] = useState<"eleves" | "discussion">("eleves");
  const [bilan, setBilan] = useState(false);
  const [questions, setQuestions] = useState<{ blocId: string; enonce: string; justes: number; total: number }[]>([]);
  const nomDiscussion = useCallback(
    (identite: string, nom?: string) => nom || eleves?.find((e) => e.id === userIdDe(identite))?.nom || (estProf(identite) ? t("leProf") : ""),
    [eleves, t]
  );
  const discussion = useDiscussion({ prof, nomDe: nomDiscussion });
  const tableau = useTableau({ prof });
  const roomRef = useRef<Room | null>(null);
  const [etat, setEtat] = useState<Etat>("accueil");
  const [erreur, setErreur] = useState<string | null>(null);
  const [, setVersion] = useState(0);
  const rafraichir = useCallback(() => setVersion((v) => v + 1), []);
  const [microVoulu, setMicroVoulu] = useState(prof);
  const [cameraVoulue, setCameraVoulue] = useState(prof);
  const [audioSeul, setAudioSeul] = useState(false);
  const [panneau, setPanneau] = useState(prof);
  const [suivi, setSuivi] = useState<EtatDuCours | null>(etatInitial ?? null);
  const [main, setMain] = useState(mainInitiale);
  const [avis, setAvis] = useState<string | null>(null);
  const [debut] = useState(() => Date.now());
  const [maintenant, setMaintenant] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const duree = Math.max(0, Math.floor((maintenant - debut) / 1000));
  const chrono = `${String(Math.floor(duree / 60)).padStart(2, "0")}:${String(duree % 60).padStart(2, "0")}`;

  // Un message court en bas de l'écran, qui s'efface tout seul.
  useEffect(() => {
    if (!avis) return;
    const id = window.setTimeout(() => setAvis(null), 4000);
    return () => window.clearTimeout(id);
  }, [avis]);

  /** Élève : il ne reçoit que le prof en vidéo (et l'audio de tous) ; en « audio seul », aucune vidéo. */
  const abonner = useCallback(
    (room: Room, seulementAudio: boolean) => {
      if (prof) return;
      for (const p of room.remoteParticipants.values()) {
        for (const pub of p.trackPublications.values()) {
          const voulu = pub.kind === Track.Kind.Audio || (!seulementAudio && estProf(p.identity));
          if (pub.isSubscribed !== voulu) pub.setSubscribed(voulu);
        }
      }
    },
    [prof]
  );

  async function entrer() {
    setEtat("connexion");
    setErreur(null);
    const reponse = await fetch(`/api/direct/${coursId}/jeton`, { method: "POST" }).catch(() => null);
    if (!reponse?.ok) {
      setEtat(reponse?.status === 404 ? "termine" : "erreur");
      setErreur(t("salle.erreurJeton"));
      return;
    }
    const { url, jeton }: { url: string; jeton: string } = await reponse.json();
    const room = new Room({ adaptiveStream: true, dynacast: true, videoCaptureDefaults: { resolution: VideoPresets.h540.resolution }, publishDefaults: { simulcast: true } });
    roomRef.current = room;
    projection.brancher(room);
    discussion.brancher(room);
    tableau.brancher(room);
    const tout = [
      RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.ActiveSpeakersChanged, RoomEvent.ConnectionQualityChanged,
      RoomEvent.AudioPlaybackStatusChanged, RoomEvent.ParticipantPermissionsChanged, RoomEvent.RoomMetadataChanged,
    ] as const;
    for (const e of tout) room.on(e, rafraichir);
    room.on(RoomEvent.TrackPublished, () => {
      abonner(room, audioSeulRef.current);
      rafraichir();
    });
    room.on(RoomEvent.Reconnecting, () => setEtat("reconnexion"));
    room.on(RoomEvent.Reconnected, () => setEtat("en-salle"));
    room.on(RoomEvent.Disconnected, (raison) => {
      setEtat(raison === DisconnectReason.ROOM_DELETED || raison === DisconnectReason.CLIENT_INITIATED ? "termine" : "erreur");
      if (raison !== DisconnectReason.ROOM_DELETED && raison !== DisconnectReason.CLIENT_INITIATED) setErreur(t("salle.coupe"));
    });
    // Le prof coupe les micros : l'élève le voit tout de suite.
    room.on(RoomEvent.TrackMuted, (pub, p) => {
      if (p === room.localParticipant && pub.source === Track.Source.Microphone && !prof) setAvis(t("salle.microCoupeParProf"));
    });
    try {
      await room.connect(url, jeton, { autoSubscribe: prof });
    } catch {
      roomRef.current = null;
      setEtat("erreur");
      setErreur(t("salle.erreurConnexion"));
      return;
    }
    abonner(room, false);
    setEtat("en-salle");
    // Le son ne démarre qu'après un geste : le clic sur « Entrer » en est un.
    await room.startAudio().catch(() => undefined);
    // En salle d'attente, rien n'est publié avant que le prof fasse entrer l'élève.
    if (!prof && room.localParticipant.permissions && !room.localParticipant.permissions.canPublish) return rafraichir();
    await Promise.all([
      room.localParticipant.setMicrophoneEnabled(microVoulu).catch(() => setAvis(t("salle.microRefuse"))),
      room.localParticipant.setCameraEnabled(cameraVoulue).catch(() => setAvis(t("salle.cameraRefusee"))),
    ]);
    rafraichir();
  }

  const audioSeulRef = useRef(audioSeul);
  useEffect(() => {
    audioSeulRef.current = audioSeul;
    const room = roomRef.current;
    if (!room || etat !== "en-salle") return;
    abonner(room, audioSeul);
    if (audioSeul) void room.localParticipant.setCameraEnabled(false).then(rafraichir);
  }, [audioSeul, abonner, etat, rafraichir]);

  // Élève en salle d'attente : quand le prof le fait entrer, il reçoit le cours et allume ce qu'il avait choisi.
  const enAttente = !prof && etat === "en-salle" && !!roomRef.current?.localParticipant.permissions && !roomRef.current.localParticipant.permissions.canSubscribe;
  const etaitEnAttente = useRef(false);
  useEffect(() => {
    const room = roomRef.current;
    if (enAttente) {
      etaitEnAttente.current = true;
      return;
    }
    if (!etaitEnAttente.current || !room || etat !== "en-salle") return;
    etaitEnAttente.current = false;
    abonner(room, audioSeul);
    setAvis(t("salle.admis"));
    void Promise.all([
      room.localParticipant.setMicrophoneEnabled(microVoulu).catch(() => undefined),
      room.localParticipant.setCameraEnabled(cameraVoulue && !audioSeul).catch(() => undefined),
    ]).then(rafraichir);
  }, [enAttente, etat, abonner, audioSeul, microVoulu, cameraVoulue, rafraichir, t]);

  // Quitter la page : on sort de la salle.
  useEffect(() => () => void roomRef.current?.disconnect(), []);

  // Prof : présences et mains levées relues toutes les 5 s (comme l'écran de suivi).
  useEffect(() => {
    if (!prof) return;
    let actif = true;
    const relire = async () => {
      const r = await fetch(`/api/direct/${coursId}`, { cache: "no-store" }).catch(() => null);
      if (actif && r?.ok) setSuivi(await r.json());
    };
    const id = window.setInterval(relire, RAFRAICHISSEMENT_MS);
    return () => {
      actif = false;
      window.clearInterval(id);
    };
  }, [prof, coursId]);

  // Élève : signe de vie (présence notée) et main levée, comme sur la page des cours en direct.
  const signaler = useCallback(
    async (demande?: boolean) => {
      const r = await fetch(`/api/direct/${coursId}/presence`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(demande === undefined ? {} : { main: demande }) }).catch(() => null);
      if (!r) return false;
      if (r.status === 404) {
        void roomRef.current?.disconnect();
        setEtat("termine");
        return true;
      }
      if (!r.ok) return false;
      const e: { enCours: boolean; mainLevee: boolean } = await r.json();
      setMain(e.mainLevee);
      if (!e.enCours) {
        void roomRef.current?.disconnect();
        setEtat("termine");
      }
      return true;
    },
    [coursId]
  );
  useEffect(() => {
    if (prof || etat === "termine") return;
    void signaler();
    const id = window.setInterval(() => void signaler(), BATTEMENT_MS);
    return () => window.clearInterval(id);
  }, [prof, etat, signaler]);

  const room = roomRef.current;
  const local: LocalParticipant | undefined = room?.localParticipant;
  const distants = room ? [...room.remoteParticipants.values()] : [];
  const leProf = distants.find((p) => estProf(p.identity));
  const partage = [local, ...distants].find((p) => p && videoVisible(ecranDe(p)));
  const nomDe = (p: Participant) => (p === local ? t("vous") : p.name || (eleves?.find((e) => e.id === userIdDe(p.identity))?.nom ?? ""));
  const sons = distants.flatMap((p) => [...p.audioTrackPublications.values()].filter((pub) => pub.track));

  const mains = suivi?.mains ?? [];
  const enSalle = new Map(distants.map((p) => [userIdDe(p.identity), p]));
  const nomEleve = (id: string) => eleves?.find((e) => e.id === id)?.nom ?? "";

  async function basculerMicro() {
    if (!local) return setMicroVoulu((m) => !m);
    await local.setMicrophoneEnabled(!local.isMicrophoneEnabled).catch(() => setAvis(t("salle.microRefuse")));
    rafraichir();
  }
  async function basculerCamera() {
    if (!local) return setCameraVoulue((c) => !c);
    await local.setCameraEnabled(!local.isCameraEnabled).catch(() => setAvis(t("salle.cameraRefusee")));
    rafraichir();
  }
  async function basculerEcran() {
    if (!local) return;
    // Les navigateurs de téléphone (Android, iPhone) ne savent pas partager l'écran.
    if (!local.isScreenShareEnabled && !navigator.mediaDevices?.getDisplayMedia) return setAvis(t("salle.ecranImpossible"));
    try {
      await local.setScreenShareEnabled(!local.isScreenShareEnabled, { audio: false });
    } catch (e) {
      // Refus de la personne (fenêtre de choix fermée) : rien à signaler ; autre cause : on le dit.
      const nom = e instanceof Error ? e.name : "";
      if (nom !== "NotAllowedError" && nom !== "AbortError") setAvis(t("salle.ecranEchec"));
    }
    rafraichir();
  }
  async function couperTous() {
    setAvis((await couperMicrosAction(coursId)) ? t("salle.microsCoupes") : t("salle.echec"));
  }
  async function baisser(eleveId: string | null) {
    setSuivi((s) => (s ? { ...s, mains: eleveId ? s.mains.filter((id) => id !== eleveId) : [] } : s));
    await baisserMainsAction(coursId, eleveId);
  }
  async function leverOuBaisser() {
    const voulu = !main;
    setMain(voulu);
    if (!(await signaler(voulu))) {
      setMain(!voulu);
      setAvis(t("salle.echec"));
    }
  }
  async function terminer() {
    if (!window.confirm(t("salle.confirmerFin"))) return;
    const donnees = new FormData();
    donnees.set("coursId", coursId);
    const r = await terminerCoursAction({ ok: true, message: "" }, donnees);
    if (!r?.ok) return setAvis(r?.message ?? t("salle.echec"));
    // Bilan des présences, relu après la fin du cours.
    const lu = await fetch(`/api/direct/${coursId}`, { cache: "no-store" }).catch(() => null);
    if (lu?.ok) setSuivi(await lu.json());
    setQuestions((await resultatsDirectAction(coursId)) ?? []);
    await roomRef.current?.disconnect();
    setBilan(true);
  }
  async function quitter() {
    await roomRef.current?.disconnect();
    router.push(retour);
  }

  // ── Avant d'entrer, et après ──
  // ── Prof : bilan du cours terminé (présence notée automatiquement, appel en un clic) ──
  if (prof && bilan) {
    const presents = (eleves ?? []).filter((e) => suivi?.presences[e.id]);
    const absents = (eleves ?? []).filter((e) => !suivi?.presences[e.id]);
    return (
      <div className="fixed inset-0 z-[55] flex items-start justify-center overflow-y-auto bg-[#0f1714] p-4 text-white sm:items-center">
        <section aria-labelledby="bilan-titre" className="flex w-full max-w-lg flex-col gap-4 rounded-3xl bg-space-surface p-6 text-ink-primary shadow-flottante">
          <h1 id="bilan-titre" className="font-heading text-2xl font-extrabold">{t("bilan.titre")}</h1>
          <p className="text-sm text-ink-secondary">{t("bilan.intro", { n: presents.length, total: eleves?.length ?? 0 })}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h2 className="mb-1 text-sm font-bold text-vert">{t("bilan.presents", { n: presents.length })}</h2>
              <ul className="text-sm">{presents.map((e) => <li key={e.id} dir="auto">{e.nom}</li>)}</ul>
            </div>
            <div>
              <h2 className="mb-1 text-sm font-bold text-erreur-texte">{t("bilan.absents", { n: absents.length })}</h2>
              <ul className="text-sm">{absents.map((e) => <li key={e.id} dir="auto">{e.nom}</li>)}</ul>
            </div>
          </div>
          {questions.length > 0 && (
            <div>
              <h2 className="mb-1 text-sm font-bold">{t("bilan.questions")}</h2>
              <ul className="flex flex-col gap-1 text-sm">
                {questions.map((q, i) => (
                  <li key={q.blocId} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate" dir="auto">{i + 1}. {q.enonce}</span>
                    <span className="shrink-0 font-bold text-vert">{t("bilan.justes", { n: q.justes, total: q.total })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {classeId && <Link href={`/enseignant/appel/${classeId}`} className="btn-primary min-h-11">{t("bilan.faireAppel")}</Link>}
            <Link href={retour} className="btn-secondary min-h-11">{t("retour")}</Link>
          </div>
          <p className="text-xs text-ink-muted">{t("bilan.aide")}</p>
        </section>
      </div>
    );
  }

  if (etat === "accueil" || etat === "connexion" || etat === "termine" || (etat === "erreur" && !room)) {
    const fini = etat === "termine";
    return (
      <div className="fixed inset-0 z-[55] flex items-center justify-center overflow-y-auto bg-[#0f1714] p-4 text-white">
        <div className="flex w-full max-w-md flex-col items-center gap-5 rounded-3xl bg-white/5 p-6 text-center ring-1 ring-white/10 sm:p-8">
          <span className="flex items-center gap-1.5 rounded-full bg-[#c23b2f] px-2.5 py-1 text-xs font-bold uppercase tracking-wider"><Radio className="h-3.5 w-3.5" aria-hidden />{t("enDirect")}</span>
          <div>
            <h1 className="font-heading text-2xl font-extrabold" dir="auto">{titre}</h1>
            <p className="mt-1 text-sm text-white/65" dir="auto">{classe}</p>
          </div>
          {fini ? (
            <p className="text-white/80" role="status">{t("salle.termine")}</p>
          ) : (
            <>
              {prof && prevenus !== undefined && (
                <p role="status" className={`rounded-xl px-3 py-2 text-sm font-bold ${prevenus > 0 ? "bg-vert/30 text-[#bfe8d1]" : "bg-[#4a2723] text-[#f6c3b5]"}`}>
                  {prevenus > 0 ? t("salle.prevenus", { n: prevenus }) : t("salle.personnePrevenu")}
                </p>
              )}
              <p className="text-sm text-white/75">{t(prof ? "salle.accueilProf" : "salle.accueilEleve")}</p>
              <div className="flex gap-4">
                <Commande icone={microVoulu ? Mic : MicOff} libelle={t(microVoulu ? "micro" : "microCoupe")} actif={microVoulu} coupe={!microVoulu} onClick={() => setMicroVoulu((m) => !m)} />
                <Commande icone={cameraVoulue ? Video : VideoOff} libelle={t(cameraVoulue ? "camera" : "cameraCoupee")} actif={cameraVoulue} coupe={!cameraVoulue} onClick={() => setCameraVoulue((c) => !c)} />
              </div>
              <button type="button" onClick={entrer} disabled={etat === "connexion"} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-vert px-5 text-base font-bold text-craie hover:bg-vert/90 disabled:opacity-60">
                {etat === "connexion" ? t("salle.connexion") : t("salle.entrer")}
              </button>
              {erreur && <p role="alert" className="text-sm text-[#f08a6c]">{erreur}</p>}
              <p className="text-xs text-white/50">{t("salle.confidentialite")}</p>
            </>
          )}
          <Link href={retour} className="text-sm font-semibold text-white/70 underline">{t("retour")}</Link>
        </div>
      </div>
    );
  }

  // ── Dans la salle ──
  const attente = lireReglagesSalle(room?.metadata).attente;
  const quiAttend = distants.filter((p) => !estProf(p.identity) && p.permissions && !p.permissions.canSubscribe);
  const admis = distants.filter((p) => !quiAttend.includes(p));
  const mosaique = prof ? [local!, ...admis] : [local!, ...(partage && leProf ? [leProf] : [])];
  const scene = partage ? (
    <div className="relative h-full w-full overflow-hidden rounded-2xl bg-black">
      <PisteVideo publication={ecranDe(partage)!} ajuster="contain" />
      <span className="absolute start-2 top-2 rounded-md bg-[#2B5C9E] px-2 py-1 text-xs font-bold">{t("ecranPartage")}</span>
    </div>
  ) : !prof ? (
    leProf ? (
      <div className="mx-auto w-full max-w-5xl"><Tuile participant={leProf} nom={nomDe(leProf)} grande /></div>
    ) : (
      <p className="m-auto text-center text-white/70">{t("salle.profPasLa")}</p>
    )
  ) : null;

  return (
    <div className="fixed inset-0 z-[55] flex flex-col bg-[#0f1714] text-white">
      <div className="hidden">{sons.map((pub) => <Son key={pub.trackSid} publication={pub} />)}</div>
      <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-white/10 px-3 sm:px-5">
        <button type="button" onClick={quitter} aria-label={t("retour")} className="flex h-10 w-10 items-center justify-center rounded-lg text-white/70 hover:bg-white/10"><ChevronLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden /></button>
        <span className="flex items-center gap-1.5 rounded-full bg-[#c23b2f] px-2.5 py-1 text-xs font-bold uppercase tracking-wider"><Radio className="h-3.5 w-3.5 motion-safe:animate-pulse" aria-hidden />{t("enDirect")}</span>
        <span className="font-mono text-sm text-white/70" dir="ltr">{chrono}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-base font-extrabold" dir="auto">{titre}</p>
          <p className="truncate text-xs text-white/60" dir="auto">{classe}</p>
        </div>
        <span className="hidden items-center gap-1.5 text-sm text-white/75 sm:flex"><Users className="h-4 w-4" aria-hidden />{t("presents", { n: distants.filter((p) => !estProf(p.identity)).length + (prof ? 0 : 1) })}</span>
        {prof ? (
          <button type="button" onClick={terminer} className="flex min-h-10 items-center gap-1.5 rounded-lg bg-[#c23b2f] px-3 text-sm font-bold hover:bg-[#a8322a]"><LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden /><span className="hidden sm:inline">{t("terminer")}</span></button>
        ) : (
          <button type="button" onClick={quitter} className="flex min-h-10 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm font-bold hover:bg-white/20"><LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden /><span className="hidden sm:inline">{t("quitter")}</span></button>
        )}
      </header>

      {etat === "reconnexion" && <p role="status" className="flex shrink-0 items-center justify-center gap-2 bg-[#f4b93a] px-3 py-1.5 text-sm font-bold text-encre"><WifiOff className="h-4 w-4" aria-hidden />{t("salle.reconnexion")}</p>}
      {etat === "erreur" && (
        <div role="alert" className="flex shrink-0 flex-wrap items-center justify-center gap-3 bg-[#4a2723] px-3 py-2 text-sm">
          {erreur}
          <button type="button" onClick={() => { void roomRef.current?.disconnect(); roomRef.current = null; void entrer(); }} className="rounded-lg bg-white/15 px-3 py-1 font-bold">{t("salle.reessayer")}</button>
        </div>
      )}
      {room && !room.canPlaybackAudio && (
        <button type="button" onClick={() => void room.startAudio().then(rafraichir)} className="shrink-0 bg-[#2B5C9E] px-3 py-2 text-sm font-bold">{t("salle.activerSon")}</button>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          {enAttente ? (
            <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
              <DoorOpen className="h-14 w-14 text-white/80" aria-hidden />
              <p className="font-heading text-xl font-extrabold">{t("salle.enAttente")}</p>
              <p className="max-w-sm text-sm text-white/70">{t("salle.enAttenteAide")}</p>
            </div>
          ) : tableau.ouvert ? (
            // Le tableau blanc occupe le centre ; les vidéos passent en bandeau.
            <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 sm:p-3">
              {!audioSeul && (
                <div className="flex shrink-0 gap-2 overflow-x-auto [&>*]:w-24 [&>*]:shrink-0 sm:[&>*]:w-32" role="group" tabIndex={0} aria-label={t("participants")}>
                  {(prof ? [local!, ...admis] : [...(leProf ? [leProf] : []), local!]).map((p) => <Tuile key={p.identity} participant={p} nom={nomDe(p)} local={p === local} />)}
                </div>
              )}
              <div className="min-h-0 flex-1"><TableauBlanc tableau={tableau} prof={prof} eleves={prof ? admis.filter((p) => !estProf(p.identity)).map((p) => ({ identite: p.identity, nom: nomDe(p) })) : []} monNom={local?.name ?? ""} onFermer={prof ? () => tableau.ouvrir(false) : undefined} /></div>
            </div>
          ) : projection.cours ? (
            // Un cours du studio est projeté : il occupe le centre, les vidéos passent en bandeau.
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-5">
              {!audioSeul && (
                <div className="flex shrink-0 gap-2 overflow-x-auto [&>*]:w-28 [&>*]:shrink-0 sm:[&>*]:w-36" role="group" tabIndex={0} aria-label={t("participants")}>
                  {(prof ? [local!, ...admis] : [...(leProf ? [leProf] : []), local!]).map((p) => <Tuile key={p.identity} participant={p} nom={nomDe(p)} local={p === local} />)}
                </div>
              )}
              <SceneProjection projection={projection} prof={prof} langue={langue} presents={distants.filter((p) => !estProf(p.identity)).length} />
            </div>
          ) : audioSeul ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-white/80">
              <Headphones className="h-12 w-12" aria-hidden />
              <p>{t("salle.audioSeulActif")}</p>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-5">
              {scene && <div className="flex min-h-[12rem] flex-1 items-center">{scene}</div>}
              {(!scene || mosaique.length > 0) && (
                <div className={scene ? "flex shrink-0 gap-2 overflow-x-auto [&>*]:w-36 [&>*]:shrink-0 sm:[&>*]:w-44" : "grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))]"} role="group" tabIndex={0} aria-label={t("participants")}>
                  {mosaique.map((p) => <Tuile key={p.identity} participant={p} nom={nomDe(p)} local={p === local} />)}
                </div>
              )}
              {prof && distants.length === 0 && !scene && <p className="text-center text-sm text-white/60">{t("salle.attenteEleves")}</p>}
            </div>
          )}

          <nav aria-label={t("commandes")} className="flex shrink-0 items-start justify-center gap-1.5 overflow-x-auto border-t border-white/10 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:gap-3">
            <Commande icone={local?.isMicrophoneEnabled ? Mic : MicOff} libelle={t(local?.isMicrophoneEnabled ? "micro" : "microCoupe")} actif={!!local?.isMicrophoneEnabled} coupe={!local?.isMicrophoneEnabled} onClick={basculerMicro} />
            {!audioSeul && <Commande icone={local?.isCameraEnabled ? Video : VideoOff} libelle={t(local?.isCameraEnabled ? "camera" : "cameraCoupee")} actif={!!local?.isCameraEnabled} coupe={!local?.isCameraEnabled} onClick={basculerCamera} />}
            {prof ? (
              <>
                <Commande icone={Presentation} libelle={t("tableauBlanc.titre")} actif={tableau.ouvert} onClick={() => tableau.ouvrir(!tableau.ouvert)} />
                <Commande icone={PencilRuler} libelle={t("projection.projeter")} actif={!!projection.cours} onClick={() => setChoixCours(true)} />
                <Commande icone={MonitorUp} libelle={t("partagerEcran")} actif={!!local?.isScreenShareEnabled} onClick={basculerEcran} />
                <Commande icone={MicOff} libelle={t("couperTous")} onClick={couperTous} />
                <Commande icone={Users} libelle={t("onglets.eleves")} actif={panneau && onglet === "eleves"} badge={mains.length + quiAttend.length} onClick={() => { setOnglet("eleves"); setPanneau((o) => !(o && onglet === "eleves")); }} />
              </>
            ) : (
              <>
                <Commande icone={Hand} libelle={t(main ? "baisser" : "leverMain")} actif={main} onClick={leverOuBaisser} />
                <Commande icone={Headphones} libelle={t("audioSeul")} actif={audioSeul} onClick={() => setAudioSeul((a) => !a)} />
              </>
            )}
            {!enAttente && <Commande icone={MessageSquare} libelle={t("onglets.discussion")} actif={panneau && onglet === "discussion"} badge={discussion.nonLus} onClick={() => { setOnglet("discussion"); setPanneau((o) => !(o && onglet === "discussion")); }} />}
          </nav>
        </main>

        {panneau && !enAttente && (
          <div className="fixed inset-x-0 bottom-0 top-14 z-10 flex lg:static lg:z-auto">
            <aside aria-label={t(prof && onglet === "eleves" ? "onglets.eleves" : "onglets.discussion")} className="flex w-full flex-col border-space-border bg-space-surface text-ink-primary lg:w-80 lg:shrink-0 lg:border-s">
              <div className="flex items-center gap-1 border-b border-space-border p-2">
                {prof ? (
                  <div role="tablist" className="flex flex-1 gap-1">
                    {(["eleves", "discussion"] as const).map((o) => (
                      <button key={o} type="button" role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)} className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-bold ${onglet === o ? "bg-sauge text-vert" : "text-ink-secondary hover:bg-space-surface2"}`}>
                        {t(`onglets.${o}`)}
                        {o === "discussion" && discussion.nonLus > 0 && <span className="rounded-full bg-[#f4b93a] px-1.5 text-xs text-encre">{discussion.nonLus}</span>}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="flex-1 px-1 font-bold">{t("onglets.discussion")}</p>
                )}
                <button type="button" onClick={() => setPanneau(false)} aria-label={t("fermer")} className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-secondary hover:bg-space-surface2 lg:hidden"><X className="h-4 w-4" aria-hidden /></button>
              </div>
              {prof && onglet === "eleves" ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                <p className="px-3 pt-2 text-sm text-ink-secondary">{t("salle.dansLaSalle", { n: admis.filter((p) => !estProf(p.identity)).length, total: eleves?.length ?? 0 })}</p>
                <label className="flex min-h-11 cursor-pointer items-center justify-between gap-2 border-b border-space-border px-3 text-sm">
                  <span><span className="font-semibold">{t("salle.salleAttente")}</span><span className="block text-xs text-ink-muted">{t("salle.salleAttenteAide")}</span></span>
                  <input type="checkbox" role="switch" checked={attente} onChange={async (e) => { if (!(await reglerAttenteAction(coursId, e.target.checked))) setAvis(t("salle.echec")); }} className="h-5 w-5 accent-vert" />
                </label>
                {quiAttend.length > 0 && (
                  <div className="border-b border-space-border bg-[#e8f0fa] p-3" aria-live="polite">
                    <div className="mb-2 flex items-center gap-2">
                      <p className="flex flex-1 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#24508a]"><DoorOpen className="h-4 w-4" aria-hidden />{t("salle.attendent", { n: quiAttend.length })}</p>
                      {quiAttend.length > 1 && <button type="button" onClick={() => void admettreAction(coursId, null)} className="min-h-9 rounded-lg bg-[#24508a] px-2.5 text-xs font-bold text-white">{t("salle.toutAdmettre")}</button>}
                    </div>
                    {quiAttend.map((p) => (
                      <div key={p.identity} className="flex items-center gap-2 py-1">
                        <span className="flex-1 text-sm font-semibold" dir="auto">{nomDe(p)}</span>
                        <button type="button" onClick={() => void admettreAction(coursId, p.identity)} className="min-h-9 rounded-lg bg-vert px-2.5 text-xs font-bold text-craie">{t("salle.admettre")}</button>
                      </div>
                    ))}
                  </div>
                )}
                {mains.length > 0 && (
                  <div className="border-b border-space-border bg-[#fdf3dd] p-3" aria-live="polite">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8a5a00]"><Hand className="h-4 w-4" aria-hidden />{t("mainsLevees", { n: mains.length })}</p>
                    {mains.map((id) => (
                      <div key={id} className="flex items-center gap-2 py-1">
                        <span className="flex-1 text-sm font-semibold text-ink-primary">{nomEleve(id)}</span>
                        <button type="button" onClick={() => { void baisser(id); setAvis(t("salle.paroleDonnee", { nom: nomEleve(id) })); }} className="min-h-9 rounded-lg bg-vert px-2.5 text-xs font-bold text-craie">{t("donnerParole")}</button>
                        <button type="button" onClick={() => baisser(id)} aria-label={t("baisserMain", { nom: nomEleve(id) })} className="min-h-9 rounded-lg px-2 text-xs font-bold text-ink-secondary hover:bg-white">✕</button>
                      </div>
                    ))}
                  </div>
                )}
                <ul className="divide-y divide-space-border">
                  {(eleves ?? []).map((e) => {
                    const p = enSalle.get(e.id);
                    const qualite = p ? QUALITE[p.connectionQuality] : undefined;
                    return (
                      <li key={e.id} className="flex items-center gap-2.5 px-3 py-2">
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${p ? "" : "opacity-40"}`} style={{ background: teinte(e.nom) }}>{e.nom.slice(0, 1)}</span>
                        <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${p ? "text-ink-primary" : "text-ink-muted"}`}>{e.nom}</span>
                        {p ? (
                          <>
                            {qualite && <Signal className={`h-4 w-4 ${qualite === "bon" ? "text-vert" : qualite === "moyen" ? "text-[#c8901a]" : "text-[#c23b2f]"}`} aria-label={t(`reseau.${qualite}`)} />}
                            {p.isMicrophoneEnabled ? <Mic className="h-4 w-4 text-vert" aria-label={t("microOuvert")} /> : <MicOff className="h-4 w-4 text-ink-muted" aria-label={t("microCoupe")} />}
                          </>
                        ) : (
                          <span className="text-xs text-ink-muted">{t(suivi?.presences[e.id] ? "salle.horsSalle" : "salle.absent")}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              ) : (
                <FilDiscussion discussion={discussion} prof={prof} monNom="" />
              )}
            </aside>
          </div>
        )}
      </div>

      {prof && choixCours && <ChoixDuCours cours={coursProjetables} projection={projection} onFermer={() => setChoixCours(false)} />}
      {avis && <p role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-20 mx-auto w-fit max-w-[90vw] rounded-xl bg-white px-4 py-2 text-sm font-bold text-encre shadow-flottante">{avis}</p>}
    </div>
  );
}
