"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Icon as SpriteIcon } from "@/components/ui/icon";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Nom d'une icône du sprite coloré (voir components/ui/icon.tsx), prioritaire sur `icon`. */
  iconSprite?: string;
  /** Image à afficher à la place de `icon` (ex: logo Pronote). */
  iconImage?: string;
  /** Lien externe : s'ouvre dans un nouvel onglet, jamais marqué "actif". */
  externe?: boolean;
  /** Si défini, visible seulement pour les élèves de ces niveaux (valeurs de l'enum Niveau). */
  niveaux?: string[];
};

// Hauteur de base de la pastille : elle est ensuite ajustée par scaleY pour
// épouser la hauteur réelle de l'onglet (les icônes du sprite rendent une
// ligne un peu plus haute que les icônes Lucide).
const HAUTEUR_BASE = 40;

function BadgeNotifications({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      className="badge animate-pop-in text-white shadow-[0_0_8px_rgba(255,93,162,0.5)]"
      style={{ background: "rgb(var(--arcade-nsi))" }}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * Liste de navigation « Liquid Glass » : une pastille lumineuse glisse sous
 * l'onglet actif. Composant volontairement défini au niveau du module (et non
 * dans AppShell) pour rester monté d'un rendu à l'autre : sans cela la
 * pastille serait recréée — donc sans transition — à chaque changement d'état
 * du shell.
 */
export function NavGlassList({
  items,
  pathname,
  dashboardHref,
  notificationsHref,
  notificationsNonLues,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  dashboardHref: string;
  notificationsHref: string;
  notificationsNonLues: number;
  onNavigate?: () => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const pastilleRef = useRef<HTMLSpanElement>(null);
  const liens = useRef(new Map<string, HTMLElement>());
  const [pret, setPret] = useState(false);
  const [animer, setAnimer] = useState(false);
  // Onglet visé au clic : la pastille part tout de suite, sans attendre la
  // fin de la navigation (rendu serveur du nouvel écran).
  const [cible, setCible] = useState<string | null>(null);

  function estActif(href: string) {
    if (href === dashboardHref) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const hrefActifPage = items.find((i) => !i.externe && estActif(i.href))?.href ?? null;
  const hrefAffiche = cible ?? hrefActifPage;

  // La navigation a abouti (ou changé de route) : on rend la main au pathname.
  useEffect(() => {
    setCible(null);
  }, [pathname]);
  // Filet de sécurité si la navigation n'aboutit pas.
  useEffect(() => {
    if (!cible) return;
    const t = setTimeout(() => setCible(null), 4000);
    return () => clearTimeout(t);
  }, [cible]);

  const positionner = useCallback(() => {
    const nav = navRef.current;
    const pastille = pastilleRef.current;
    const lien = hrefAffiche ? liens.current.get(hrefAffiche) : undefined;
    if (!nav || !pastille || !lien) {
      setPret(false);
      return;
    }
    const y = lien.offsetTop;
    const echelle = lien.offsetHeight / HAUTEUR_BASE;
    pastille.style.transform = `translateY(${y}px) scaleY(${echelle})`;
    setPret(true);
  }, [hrefAffiche]);

  // Position initiale et à chaque changement d'onglet : avant le premier
  // affichage, donc sans animation visible au chargement.
  useLayoutEffect(() => {
    positionner();
  }, [positionner]);

  // Les transitions ne s'activent qu'après le premier placement.
  useEffect(() => {
    if (!pret) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setAnimer(true)));
    return () => cancelAnimationFrame(id);
  }, [pret]);

  // Les onglets changent de taille : redimensionnement de la fenêtre, police
  // chargée, thème jour/nuit, réglages d'accessibilité (zoom, espacement…).
  // On replace la pastille sans animation pour qu'elle ne « rattrape » pas.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const replacer = () => {
      const pastille = pastilleRef.current;
      if (!pastille) return;
      const ancienne = pastille.style.transition;
      pastille.style.transition = "none";
      positionner();
      void pastille.offsetWidth; // force le rendu avant de rétablir la transition
      pastille.style.transition = ancienne;
    };
    const ro = new ResizeObserver(replacer);
    ro.observe(nav);
    liens.current.forEach((el) => ro.observe(el));
    window.addEventListener("resize", replacer);
    const mo = new MutationObserver(replacer);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    document.fonts?.ready.then(replacer).catch(() => {});
    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", replacer);
    };
  }, [positionner, items]);

  return (
    <nav
      ref={navRef}
      className="nav-glass relative flex flex-col gap-1"
      data-pastille={pret ? "on" : "off"}
      data-anime={animer ? "on" : "off"}
    >
      <span ref={pastilleRef} className="nav-glass-pastille" aria-hidden="true" />
      {items.map((item) => {
        const Icon = item.icon;
        const actifPage = !item.externe && item.href === hrefActifPage;
        const actifAffiche = !item.externe && item.href === hrefAffiche;
        const badge = item.href === notificationsHref ? notificationsNonLues : 0;

        const contenu = (
          <>
            {item.iconImage ? (
              <img src={item.iconImage} alt="" className="h-6 w-6 shrink-0 rounded-md" />
            ) : item.iconSprite ? (
              <SpriteIcon name={item.iconSprite} className="h-7 w-7 shrink-0" />
            ) : (
              <Icon
                className="h-5 w-5 shrink-0"
                style={actifAffiche ? { color: "rgb(var(--arcade-snt))" } : undefined}
              />
            )}
            <span className="flex-1">{item.label}</span>
            {item.externe ? (
              <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-muted" />
            ) : (
              <BadgeNotifications count={badge} />
            )}
          </>
        );

        if (item.externe) {
          return (
            <a
              key={item.href}
              ref={(el) => {
                if (el) liens.current.set(item.href, el);
                else liens.current.delete(item.href);
              }}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onNavigate}
              className="nav-arcade-link nav-arcade-link-inactive"
            >
              {contenu}
            </a>
          );
        }

        return (
          <Link
            key={item.href}
            ref={(el) => {
              if (el) liens.current.set(item.href, el);
              else liens.current.delete(item.href);
            }}
            href={item.href}
            onClick={() => {
              setCible(item.href);
              onNavigate?.();
            }}
            aria-current={actifPage ? "page" : undefined}
            className={`nav-arcade-link ${actifAffiche ? "nav-arcade-link-active" : "nav-arcade-link-inactive"}`}
          >
            {contenu}
          </Link>
        );
      })}
    </nav>
  );
}
