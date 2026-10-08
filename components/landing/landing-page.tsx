"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GraduationCap, Moon, Sun } from "lucide-react";
import { DemoButtons } from "./demo-buttons";
import { Galaxie } from "./galaxie";
import { Icon } from "@/components/ui/icon";
import { LIEN_CERTIFICATION_PUBLIC, LIEN_GUIDE_STAGE } from "@/lib/liens-publics";
import { HibouTuteur } from "@/components/hibou-tuteur/hibou-tuteur";

/* ── Palette arcade (toujours sombre — fenêtre terminal) ─── */
const INK = "#15103a";
const INK2 = "#1d1652";
const INK3 = "#291f6e";
const LINE = "#3a2f85";
const TXT = "#f4f1ff";
const MUTED = "#a99fe0";
const TECHNO = "#ffb13d";
const SNT = "#3dd6f5";
const NSI = "#ff5da2";
const BG = "#0d0926";

const PHRASES = ["bienvenue.py", "Nadtech@plateforme:~$", "prêt à coder ?"];

const FEATURES = [
  { icon: "🦉", bg: "#ffd66b", label: "Tuteur IA",             desc: "Un coup de pouce sur chaque exercice — des indices qui font réfléchir, jamais le corrigé tout fait.", nouveau: true },
  { icon: "▶", bg: NSI,       label: "Code en ligne",        desc: "Écris et exécute du Python dans ton navigateur. Rien à installer, jamais." },
  { icon: "⚡", bg: SNT,       label: "Branche tes montages",  desc: "Simule Arduino et micro:bit en direct, comme sur la vraie carte." },
  { icon: "◈", bg: TECHNO,    label: "Cours interactifs",     desc: "Des leçons claires avec des schémas qui bougent quand tu cliques." },
  { icon: "✓", bg: "#b6f09c", label: "Exos auto-corrigés",   desc: "Tu te trompes, tu recommences, tu progresses. Feedback immédiat." },
  { icon: "⚔", bg: "#c89bff", label: "Duels & quiz",          desc: "Défie tes potes en 1 contre 1 et grimpe dans le classement." },
  { icon: "★", bg: "#ff8d6b", label: "Ta progression",        desc: "Gagne de l'XP, débloque des badges et passe au niveau supérieur." },
];

const ATOUTS = [
  {
    icon: "⌨",
    bg: SNT,
    title: "Console de code intégrée",
    desc: "Chaque activité embarque sa propre console de programmation : tu écris, tu exécutes et tu vois le résultat directement dans la page, sans rien installer.",
  },
  {
    icon: "✓",
    bg: "#b6f09c",
    title: "Correction automatique instantanée",
    desc: "Les exercices interactifs vérifient ta réponse en temps réel et te guident immédiatement vers la bonne piste — feedback immédiat, pas d'attente.",
  },
  {
    icon: "⚔",
    bg: NSI,
    title: "Apprentissage gamifié",
    desc: "XP, badges et duels 1 contre 1 transforment chaque chapitre en défi à relever, pas en cours à subir.",
  },
];

// Accès publics (sans connexion) : partagés aussi hors du site.
const ACCES_PUBLICS = [
  { href: LIEN_GUIDE_STAGE,          tag: "// accès_libre", title: "🎒 Stage de 3ème", desc: "Trouver son stage, la convention, le rapport et l'oral : le guide complet, avec les PDF à télécharger.", color: "#b6f09c" },
  { href: LIEN_CERTIFICATION_PUBLIC, tag: "// accès_libre", title: "🏅 Certification", desc: "Les entraînements aux certifications, dont l'ASSR 2.",                                               color: "#c89bff" },
];

const CARTOUCHES = [
  { tag: "// matière_01", title: "Technologie", desc: "Montages, micro:bit et objets connectés — tu branches, tu testes, ça marche.", glyph: "⚙",   color: TECHNO, spin: true  },
  { tag: "// matière_02", title: "SNT",          desc: "Web, données, réseaux sociaux et géolocalisation expliqués pour de vrai.",    glyph: "🌐",  color: SNT,    spin: false },
  { tag: "// matière_03", title: "NSI",          desc: "Python, algorithmes et projets : du premier print() au vrai code.",           glyph: "</>", color: NSI,    spin: false },
];

/* Code Python avec coloration — HTML statique, pas de saisie utilisateur */
const CODE_HTML =
  `<span style="color:${SNT}">from</span> turtle <span style="color:${SNT}">import</span> *\n` +
  `<span style="color:#6f63b0"># rosace : un classique de la NSI</span>\n` +
  `color = [<span style="color:#ff9ec9">"#ff5da2"</span>, <span style="color:#ff9ec9">"#3dd6f5"</span>, <span style="color:#ff9ec9">"#ffb13d"</span>]\n` +
  `<span style="color:${SNT}">for</span> i <span style="color:${SNT}">in</span> <span style="color:${TECHNO}">range</span>(<span style="color:#b6f09c">36</span>):\n` +
  `    <span style="color:${TECHNO}">pencolor</span>(color[i % <span style="color:#b6f09c">3</span>])\n` +
  `    <span style="color:${TECHNO}">square</span>(<span style="color:#b6f09c">120</span>)\n` +
  `    <span style="color:${TECHNO}">left</span>(<span style="color:#b6f09c">10</span>)`;

const MONO: React.CSSProperties = { fontFamily: "var(--font-mono), monospace" };

type CoursVitrine = {
  id: string;
  titre: string;
  matiere: string;
  niveau: string;
  imageUrl: string | null;
};

export function LandingPage({ coursVitrine }: { coursVitrine: CoursVitrine | null }) {
  const [sombre, setSombre] = useState(true);
  const typedRef = useRef<HTMLSpanElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setSombre(document.documentElement.classList.contains("dark"));
  }, []);

  function basculeTheme() {
    const next = !sombre;
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}
    setSombre(next);
  }

  /* Effet machine à écrire */
  useEffect(() => {
    const el = typedRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = PHRASES[0];
      return;
    }
    let pi = 0, ci = 0, dir = 1;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const p = PHRASES[pi];
      el!.textContent = p.slice(0, ci);
      ci += dir;
      if (ci > p.length) { dir = -1; ci = p.length; timer = setTimeout(tick, 1400); return; }
      if (ci < 0) { dir = 1; ci = 0; pi = (pi + 1) % PHRASES.length; }
      timer = setTimeout(tick, dir > 0 ? 70 : 38);
    }
    tick();
    return () => clearTimeout(timer);
  }, []);

  /* Rosace turtle SVG */
  function dessineRosace() {
    const svg = svgRef.current;
    const status = statusRef.current;
    if (!svg || !status) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const ns = "http://www.w3.org/2000/svg";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cols = [NSI, SNT, TECHNO];
    const cx = 200, cy = 200, side = 78;
    status.textContent = "exécution…";

    for (let i = 0; i < 36; i++) {
      const a = (i * 10 * Math.PI) / 180;
      const pts: [number, number][] = [];
      let px = cx, py = cy, angle = a;
      for (let s = 0; s < 4; s++) {
        const nx = px + Math.cos(angle) * side;
        const ny = py + Math.sin(angle) * side;
        pts.push([px, py], [nx, ny]);
        px = nx; py = ny; angle += Math.PI / 2;
      }
      let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let k = 1; k < pts.length; k++) d += ` L ${pts[k][0].toFixed(1)} ${pts[k][1].toFixed(1)}`;
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", cols[i % 3]);
      path.setAttribute("stroke-width", "1.4");
      path.setAttribute("stroke-linejoin", "round");
      path.setAttribute("opacity", "0.92");
      svg.appendChild(path);
      if (!reduce) {
        const len = path.getTotalLength();
        path.style.strokeDasharray = String(len);
        path.style.strokeDashoffset = String(len);
        path.style.transition = "stroke-dashoffset .5s ease-out";
        setTimeout(() => { path.style.strokeDashoffset = "0"; }, 40 * i);
      }
    }
    const done = reduce ? 200 : 40 * 36 + 500;
    setTimeout(() => {
      if (!svgRef.current || !statusRef.current) return;
      statusRef.current.textContent = "✓ terminé — 36 formes tracées";
      const dot = document.createElementNS(ns, "circle");
      dot.setAttribute("cx", String(cx)); dot.setAttribute("cy", String(cy));
      dot.setAttribute("r", "3.5"); dot.setAttribute("fill", TXT);
      svgRef.current.appendChild(dot);
    }, done);
  }

  useEffect(() => { dessineRosace(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen">

      {/* ═══════════════════════════════════════════
          Fenêtre arcade (hero + cartouches)
          ══════════════════════════════════════════ */}
      <div
        className="mx-auto mt-5 max-w-[1180px] overflow-hidden rounded-[20px] border-2"
        style={{
          borderColor: LINE,
          background: `linear-gradient(180deg, ${INK2}, ${INK})`,
          boxShadow: `6px 6px 0 ${BG}`,
        }}
      >
        {/* Topbar / chrome */}
        <div
          className="flex items-center gap-3.5 border-b-2 px-4 py-3"
          style={{ borderColor: LINE, background: INK3 }}
        >
          {/* Boutons trafic */}
          <div className="flex gap-[7px]">
            {[NSI, TECHNO, SNT].map((c, i) => (
              <span key={i} className="block h-[13px] w-[13px] rounded-full" style={{ background: c }} />
            ))}
          </div>
          {/* Nom de fenêtre */}
          <span className="hidden truncate text-[13px] sm:block" style={{ ...MONO, color: MUTED }}>
            Nadtech://plateforme — techno · snt · nsi
          </span>
          {/* Actions */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={basculeTheme}
              aria-label={sombre ? "Passer au thème clair" : "Passer au thème sombre"}
              className="topbar-link flex items-center justify-center rounded-[9px] border-2 p-[7px]"
              style={{ borderColor: LINE, color: TXT }}
            >
              {sombre ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <a
              href={LIEN_GUIDE_STAGE}
              aria-label="Stage : guide du stage de 3ème"
              className="topbar-link flex items-center gap-1.5 rounded-[9px] border-2 px-2 py-[5px] text-[13px] sm:px-3"
              style={{ ...MONO, borderColor: LINE, color: TXT }}
            >
              <Icon name="stage" className="h-5 w-5 shrink-0" />
              <span className="hidden sm:inline">Stage</span>
            </a>
            <Link
              href={LIEN_CERTIFICATION_PUBLIC}
              aria-label="Certification"
              className="topbar-link flex items-center gap-1.5 rounded-[9px] border-2 px-2 py-[5px] text-[13px] sm:px-3"
              style={{ ...MONO, borderColor: LINE, color: TXT }}
            >
              <Icon name="certification" className="h-5 w-5 shrink-0" />
              <span className="hidden sm:inline">Certification</span>
            </Link>
            <Link
              href="/connexion"
              className="topbar-link rounded-[9px] border-2 px-3.5 py-[7px] text-[13px]"
              style={{ ...MONO, borderColor: LINE, color: TXT }}
            >
              ▸ Se connecter
            </Link>
          </div>
        </div>

        {/* Héros */}
        <section className="relative grid grid-cols-1 items-center gap-9 px-6 pb-10 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-9 lg:px-10">
          {/* Galaxie atténuée + voile sombre côté texte : le paragraphe reste lisible */}
          <Galaxie className="opacity-75" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 hidden lg:block"
            style={{ background: `linear-gradient(90deg, ${INK2}d9 0%, ${INK2}99 36%, transparent 66%)` }}
          />
          {/* Une seule colonne (mobile/tablette) : le texte occupe toute la largeur */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 lg:hidden"
            style={{ background: `${INK2}a6` }}
          />
          {/* Gauche : texte + CTA */}
          <div className="relative">
            {/* Marges négatives : compensent le vide intégré au SVG autour du logo */}
            <img src="/nadtech-logo.svg" alt="Nadtech" className="-ml-4 -mt-3 mb-2 block h-16 w-auto sm:h-20" />
            <span
              className="mb-5 inline-flex items-center gap-[9px] rounded-full border-2 px-3.5 py-[6px]"
              style={{ borderColor: LINE, background: INK3 }}
            >
              <span className="inline-block h-4 w-[9px] animate-blink" style={{ background: SNT }} />
              <span ref={typedRef} className="text-[14px]" style={{ ...MONO, color: SNT }}>
                démarrage…
              </span>
            </span>

            <h1
              className="mb-4 font-heading text-[clamp(42px,6.4vw,76px)] font-bold leading-[.98] tracking-[-0.02em]"
              style={{ color: TXT }}
            >
              <span style={{ color: NSI }}>Code.</span>{" "}
              <span style={{ color: TECHNO }}>Construis.</span>{" "}
              <span style={{ color: SNT }}>Explore.</span>
            </h1>

            <p className="mb-7 max-w-[42ch] text-[18px] leading-relaxed" style={{ color: MUTED }}>
              Plateforme pédagogique de{" "}
              <strong style={{ color: TXT }}>Technologie</strong>,{" "}
              <strong style={{ color: TXT }}>SNT</strong> &amp;{" "}
              <strong style={{ color: TXT }}>NSI</strong>{" "}
              : cours, exercices interactifs et codage en ligne —{" "}
              <strong style={{ color: TXT }}>directement dans ton navigateur</strong>.
            </p>

            <div className="mb-5">
              <span
                className="mb-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold"
                style={{ ...MONO, background: TECHNO, color: "#1a0a14" }}
              >
                ✨ sans compte, en lecture seule
              </span>
              <DemoButtons />
            </div>

            <div className="flex flex-wrap gap-3.5">
              {coursVitrine ? (
                <Link
                  href={`/decouvrir/${coursVitrine.id}`}
                  className="btn-arcade rounded-[13px] border-2 px-[22px] py-3.5 font-heading text-[16px] font-bold"
                  style={{ background: NSI, color: "#1a0a14", borderColor: BG }}
                >
                  ▶ Lancer un cours
                </Link>
              ) : (
                <button
                  type="button"
                  className="btn-arcade cursor-pointer rounded-[13px] border-2 px-[22px] py-3.5 font-heading text-[16px] font-bold"
                  style={{ background: NSI, color: "#1a0a14", borderColor: BG }}
                  onClick={() => {
                    dessineRosace();
                    svgRef.current?.parentElement?.scrollIntoView({ block: "center" });
                  }}
                >
                  ▶ Lancer un cours
                </button>
              )}
              <a
                href="#fonctionnalites"
                className="btn-arcade rounded-[13px] border-2 px-[22px] py-3.5 font-heading text-[16px] font-bold"
                style={{ background: INK3, color: TXT, borderColor: LINE }}
              >
                Découvrir
              </a>
            </div>
          </div>

          {/* Droite : éditeur + canvas */}
          <div className="relative">
            {/* Éditeur de code */}
            <div
              className="overflow-hidden rounded-[14px] border-2"
              style={{ borderColor: LINE, background: "#120d33", boxShadow: `6px 6px 0 ${BG}` }}
            >
              {/* Onglets */}
              <div className="flex border-b-2 text-[12px]" style={{ ...MONO, borderColor: LINE }}>
                <span
                  className="border-b-2 bg-[#190f3f] px-3.5 py-2"
                  style={{ color: NSI, borderBottomColor: NSI, marginBottom: "-2px" }}
                >
                  dessin.py
                </span>
                <span className="px-3.5 py-2" style={{ color: MUTED }}>cours.md</span>
                <span className="px-3.5 py-2" style={{ color: MUTED }}>quiz.py</span>
              </div>
              {/* Code */}
              <pre
                className="overflow-x-auto px-4 pb-2 pt-4 text-[13.5px] leading-[1.7]"
                style={{ ...MONO, color: "#cdc6f5" }}
                dangerouslySetInnerHTML={{ __html: CODE_HTML }}
              />
              {/* Runbar */}
              <div className="flex items-center gap-2.5 px-4 pb-3.5 pt-2.5">
                <button
                  type="button"
                  onClick={dessineRosace}
                  className="btn-editor cursor-pointer rounded-[9px] border-2 px-4 py-2 text-[13px] font-bold"
                  style={{ ...MONO, background: NSI, color: "#1a0a14", borderColor: BG }}
                >
                  ▶ Exécuter
                </button>
                <span ref={statusRef} className="text-[12px]" style={{ ...MONO, color: MUTED }}>
                  prêt.
                </span>
              </div>
            </div>

            {/* Canvas SVG rosace */}
            <div
              className="relative mt-3.5 aspect-square overflow-hidden rounded-[14px] border-2"
              style={{ borderColor: LINE, background: "#0e0a2a", boxShadow: `6px 6px 0 ${BG}` }}
            >
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: "repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 1px,transparent 1px 3px)" }}
              />
              <svg
                ref={svgRef}
                viewBox="0 0 400 400"
                className="block h-full w-full"
                aria-label="Sortie du programme : rosace"
              />
              <span
                className="absolute bottom-3 left-3.5 text-[11px]"
                style={{ ...MONO, color: MUTED }}
              >
                › sortie de dessin.py
              </span>
            </div>
          </div>
        </section>

        {/* Cartouches Techno / SNT / NSI */}
        <div className="grid grid-cols-1 gap-[18px] px-6 pb-11 pt-1.5 sm:grid-cols-3 lg:px-10">
          {CARTOUCHES.map((c) => (
            <div
              key={c.title}
              className="cart-arcade relative cursor-default overflow-hidden rounded-[16px] border-2 border-t-[5px] p-[22px]"
              style={{ borderColor: LINE, borderTopColor: c.color, background: INK2 }}
            >
              <span
                className={`cart-glyph not-italic absolute -right-2.5 -top-3 text-[78px] leading-none opacity-[.14] ${c.spin ? "animate-spin [animation-duration:6s]" : ""}`}
              >
                {c.glyph}
              </span>
              <div className="text-[12px] tracking-[.04em]" style={{ ...MONO, color: c.color }}>
                {c.tag}
              </div>
              <h3 className="my-[6px] font-heading text-[24px] font-bold" style={{ color: c.color }}>
                {c.title}
              </h3>
              <p className="text-[14px]" style={{ color: MUTED }}>{c.desc}</p>
            </div>
          ))}
        </div>

        {/* Stage / Certification — ouverts sans connexion */}
        <div className="grid grid-cols-1 gap-[18px] px-6 pb-11 sm:grid-cols-2 lg:px-10">
          {ACCES_PUBLICS.map((a) => (
            <a
              key={a.href}
              href={a.href}
              className="cart-arcade group flex items-center gap-4 rounded-[16px] border-2 border-l-[5px] p-[22px] transition-transform hover:-translate-y-0.5"
              style={{ borderColor: LINE, borderLeftColor: a.color, background: INK2 }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-[12px] tracking-[.04em]" style={{ ...MONO, color: a.color }}>
                  {a.tag}
                </div>
                <h3 className="my-[6px] font-heading text-[22px] font-bold" style={{ color: a.color }}>
                  {a.title}
                </h3>
                <p className="text-[14px]" style={{ color: MUTED }}>{a.desc}</p>
              </div>
              <span aria-hidden="true" className="text-[22px] transition-transform group-hover:translate-x-1" style={{ color: a.color }}>→</span>
            </a>
          ))}
        </div>
      </div>

      {/* ═══════════════════════════════════════════
          Tuteur IA — mise en vedette
          ══════════════════════════════════════════ */}
      <section className="py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="card-hard card-hard-violet grid grid-cols-1 items-center gap-9 p-8 sm:p-10 lg:grid-cols-[1.05fr_0.95fr] lg:p-12">
            {/* Gauche : mascotte + pitch */}
            <div>
              <div className="flex items-center gap-4">
                <HibouTuteur className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
                <div>
                  <span className="eyebrow">// nouveau</span>
                  <h2 className="page-title mt-1 text-[26px] sm:text-3xl">
                    Un tuteur IA qui ne donne jamais la solution
                  </h2>
                </div>
              </div>
              <p className="mt-4 max-w-[58ch] text-ink-secondary">
                Bloqué sur un exercice ? Le hibou-tuteur pose les bonnes questions, rappelle le
                concept que tu cherches et pointe l&rsquo;endroit de ton code à revoir — jamais la
                réponse toute faite. Même en insistant, il ne craque pas.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {["🤔 Des indices, jamais la solution", "Gratuit pour tous les élèves", "Sur chaque exercice"].map(
                  (t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1.5 rounded-full border border-space-border bg-space-surface2 px-3 py-1 text-xs font-semibold text-ink-secondary"
                    >
                      {t}
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Droite : aperçu de conversation (statique, illustratif) */}
            <div className="rounded-2xl border border-space-border bg-space-surface2/70 p-4 sm:p-5">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink-secondary">
                <HibouTuteur className="h-5 w-5" />
                Tuteur — EX 4
              </div>
              <div className="space-y-2.5 text-sm">
                <div className="ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-neon-violet/15 px-3.5 py-2.5 text-ink-primary">
                  Je comprends pas pourquoi ma fonction retourne toujours 0…
                </div>
                <div className="max-w-[85%] rounded-xl rounded-bl-sm bg-space-surface px-3.5 py-2.5 text-ink-primary">
                  Regarde ta boucle : à chaque tour, tu remplaces <code className="rounded bg-space-surface2 px-1">total</code> au lieu de l&rsquo;additionner. Que faudrait-il changer entre les deux ?
                </div>
                <div className="ml-auto max-w-[85%] rounded-xl rounded-br-sm bg-neon-violet/15 px-3.5 py-2.5 text-ink-primary">
                  Donne-moi juste la réponse, j&rsquo;ai déjà essayé plein de fois 😩
                </div>
                <div className="max-w-[85%] rounded-xl rounded-bl-sm bg-space-surface px-3.5 py-2.5 text-ink-primary">
                  Je comprends la frustration ! Mais tu es tout près : essaie <code className="rounded bg-space-surface2 px-1">total = total + n</code> et regarde ce qui change 🙂
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          Fonctionnalités
          ══════════════════════════════════════════ */}
      <section id="fonctionnalites" className="scroll-mt-20 py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="mb-8">
            <span className="eyebrow">// fonctionnalités</span>
            <h2 className="page-title mt-3">
              Tout pour apprendre la Technologie,{" "}
              <span className="block sm:inline">la SNT &amp; la <em className="not-italic text-neon-cyan">NSI</em>.</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.label}
                className={`card-interactive relative flex flex-col gap-3 p-6 ${
                  f.nouveau ? "ring-2 ring-neon-violet/50 shadow-glow-violet" : ""
                }`}
              >
                {f.nouveau && (
                  <span className="absolute -top-2.5 right-5 rounded-full bg-neon-violet px-2.5 py-1 text-[11px] font-bold text-white shadow-md">
                    ✨ Nouveau
                  </span>
                )}
                <div
                  className="flex h-[50px] w-[50px] items-center justify-center rounded-[12px] border-2 text-[22px]"
                  style={{ background: f.bg, borderColor: BG, boxShadow: `3px 3px 0 ${BG}` }}
                >
                  {f.icon}
                </div>
                <h4 className="section-title">{f.label}</h4>
                <p className="text-sm text-ink-secondary">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          Ce qui différencie la plateforme
          ══════════════════════════════════════════ */}
      <section className="py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="mb-8 text-center">
            <span className="eyebrow">// ce qui nous différencie</span>
            <h2 className="page-title mt-3">Une plateforme qui code avec toi</h2>
            <p className="mx-auto mt-3 max-w-[56ch] text-ink-secondary">
              Pas de vidéos passives ni de PDF à lire : chaque notion se pratique en direct, dans le navigateur.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-3">
            {ATOUTS.map((a) => (
              <div key={a.title} className="card-interactive flex flex-col items-center gap-3 p-6 text-center">
                <div
                  className="flex h-[56px] w-[56px] items-center justify-center rounded-[14px] border-2 text-[26px]"
                  style={{ background: a.bg, borderColor: BG, boxShadow: `3px 3px 0 ${BG}` }}
                >
                  {a.icon}
                </div>
                <h4 className="section-title">{a.title}</h4>
                <p className="text-sm text-ink-secondary">{a.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════
          À propos
          ══════════════════════════════════════════ */}
      <section id="a-propos" className="scroll-mt-20 py-16">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="card grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[280px_1fr] lg:items-start">
            <div className="mx-auto flex aspect-square w-48 shrink-0 items-center justify-center rounded-2xl border border-space-border bg-gradient-to-br from-space-surface2 to-space-deep shadow-glow-soft sm:w-56 lg:mx-0 lg:w-full">
              <GraduationCap className="h-16 w-16 text-neon-cyan/70" />
            </div>
            <div>
              <p className="eyebrow">À propos</p>
              <h2 className="page-title mt-2">Nader Zaghdoudi</h2>
              <p className="mt-1 text-sm font-medium text-ink-secondary">
                Professeur de Technologie, SNT &amp; NSI · Ingénieur en Génie Électrique
              </p>
              <a
                href="https://cutt.ly/0hddRq1"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="btn-secondary mt-6 inline-flex h-10 w-10 items-center justify-center p-0"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                  <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.11 20.45H3.56V9h3.55v11.45z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-space-border">
        <div
          className="mx-auto flex max-w-[1180px] flex-col items-center gap-2 px-6 py-8 text-center text-[13px]"
          style={{ ...MONO, color: MUTED }}
        >
          <p className="text-sm font-semibold text-ink-primary">Nader Zaghdoudi</p>
          <p>Plateforme pédagogique — Technologie · SNT · NSI · fait avec ♥ et beaucoup de print()</p>
          <p>créé par Zaghdoudi Nader</p>
          <div className="mt-1 flex items-center gap-3">
            <Link href="/mentions-legales" className="hover:underline">
              Mentions légales
            </Link>
            <span aria-hidden style={{ opacity: 0.5 }}>
              ·
            </span>
            <Link href="/politique-confidentialite" className="hover:underline">
              Confidentialité
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
