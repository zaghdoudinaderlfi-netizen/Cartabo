"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  Award,
  Gamepad2,
  BarChart3,
  Bell,
  User,
  FileText,
  Users,
  UserCog,
  Download,
  FolderOpen,
  Menu,
  X,
  LogOut,
  ChevronDown,
  ArrowUpRight,
  Library,
  Briefcase,
  BadgeCheck,
  Bot,
  Mic,
  Wrench,
  Layers,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import { logout } from "@/app/actions";
import { AvatarDisplay } from "@/components/avatar/avatar-display";
import { BadgeBouclierAvatar } from "@/components/suivi/bouclier";
import { NotificationSon } from "@/components/nav/notification-son";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";
import { InstallPromptPopup } from "@/components/install-prompt-popup";
import { PageTransition } from "@/components/ui/page-transition";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { InstallAppButton } from "@/components/install-app-button";
import { LegalLinks } from "@/components/legal-links";
import { Icon as SpriteIcon } from "@/components/ui/icon";
import { NavGlassList, type NavItem } from "@/components/nav/nav-glass-list";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { LIEN_GUIDE_STAGE } from "@/lib/liens-publics";
import type { PalierBouclier } from "@/lib/suivi-oral-constants";

type Role = "ELEVE" | "PROF" | "COLLEGUE";


// URL de l'instance Pronote de l'établissement — un lien direct pour ne pas
// obliger élèves et profs à chercher/retenir l'adresse dans un autre onglet.
const PRONOTE_URL_BASE = "https://e216000i.index-education.net/pronote/";

// Padlets de ressources — deuxième recours pour les élèves quand une notion
// n'est pas claire dans le cours du site. Un par niveau : la spé NSI est
// enseignée en première (pas de champ matière sur Classe, seul le niveau
// distingue les élèves).
const PADLET_3EME_URL = "https://padlet.com/naderzaghdoudi0889/cours-3eme-5nawsecg9bscpu7q";
const PADLET_SNT_URL = "https://padlet.com/naderzaghdoudi0889/cours-snt-seconde-t1ijpm0cz122pumz";
const PADLET_NSI_URL = "https://padlet.com/naderzaghdoudi0889/spe-1nsi-1-98rrse5hrlu58lf3";

type ShellUser = {
  id: string;
  nom: string;
  prenom?: string | null;
  avatarStyle?: string | null;
  avatarOptions?: unknown;
};

// Le collègue a les mêmes outils que le prof (créer/supprimer un cours et créer
// une classe sont bloqués côté pages et actions) : mêmes entrées de menu.
const NAV_ITEMS: Record<"ELEVE" | "PROF", NavItem[]> = {
  ELEVE: [
    { href: "/eleve", label: "Tableau de bord", icon: LayoutDashboard, iconSprite: "dashboard" },
    {
      href: `${PRONOTE_URL_BASE}eleve.html`,
      label: "Pronote",
      icon: LayoutDashboard,
      iconImage: "/pronote-icon.png",
      externe: true,
    },
    { href: "/eleve/cours", label: "Mes cours", icon: BookOpen, iconSprite: "cours" },
    {
      href: PADLET_3EME_URL,
      label: "Padlet",
      icon: Library,
      iconImage: "/padlet-icon.png",
      externe: true,
      niveaux: ["TROISIEME"],
    },
    {
      href: PADLET_SNT_URL,
      label: "Padlet",
      icon: Library,
      iconImage: "/padlet-icon.png",
      externe: true,
      niveaux: ["SECONDE"],
    },
    {
      href: PADLET_NSI_URL,
      label: "Padlet",
      icon: Library,
      iconImage: "/padlet-icon.png",
      externe: true,
      niveaux: ["PREMIERE"],
    },
    { href: "/eleve/fiches", label: "Fiches de révision", icon: Layers },
    {
      href: "/eleve/tp",
      label: "TP programmation",
      icon: Bot,
      iconSprite: "tp-programmation",
      niveaux: ["TROISIEME"],
    },
    { href: "/eleve/notes", label: "Mes notes", icon: Award, iconSprite: "notes" },
    { href: "/eleve/quiz", label: "Quiz", icon: Gamepad2, iconSprite: "quiz" },
    { href: LIEN_GUIDE_STAGE, label: "Stage", icon: Briefcase, iconSprite: "stage", externe: true },
    { href: "/eleve/certification", label: "Certification", icon: BadgeCheck, iconSprite: "certification" },
    { href: "/eleve/casier", label: "Casier", icon: FolderOpen, iconSprite: "casier" },
    { href: "/eleve/logiciels", label: "Logiciels", icon: Download, iconSprite: "logiciels" },
    { href: "/eleve/notifications", label: "Notifications", icon: Bell, iconSprite: "notifications" },
    { href: "/eleve/profil", label: "Profil", icon: User, iconSprite: "profil" },
  ],
  PROF: [
    { href: "/prof", label: "Tableau de bord", icon: LayoutDashboard, iconSprite: "dashboard" },
    {
      href: `${PRONOTE_URL_BASE}professeur.html`,
      label: "Pronote",
      icon: LayoutDashboard,
      iconImage: "/pronote-icon.png",
      externe: true,
    },
    { href: "/prof/cours", label: "Mes cours", icon: BookOpen, iconSprite: "cours" },
    { href: "/prof/comptes-rendus", label: "Comptes-rendus", icon: FileText, iconSprite: "compte-rendu" },
    { href: "/prof/classes", label: "Mes classes", icon: Users, iconSprite: "classes" },
    { href: "/prof/admin", label: "Gestion élèves", icon: UserCog, iconSprite: "eleves" },
    { href: "/prof/quiz", label: "Quiz", icon: Gamepad2, iconSprite: "quiz" },
    { href: "/prof/statistiques", label: "Statistiques", icon: BarChart3, iconSprite: "statistiques" },
    { href: "/prof/oral", label: "Oral — notation", icon: Mic, iconSprite: "oral" },
    { href: "/prof/outils", label: "Outils", icon: Wrench, iconSprite: "outils" },
    { href: "/prof/casier", label: "Casier", icon: FolderOpen, iconSprite: "casier" },
    { href: "/prof/logiciels", label: "Logiciels", icon: Download, iconSprite: "logiciels" },
    { href: "/prof/notifications", label: "Notifications", icon: Bell, iconSprite: "notifications" },
    { href: "/prof/profil", label: "Profil", icon: User, iconSprite: "profil" },
  ],
};

const DASHBOARD_HREF: Record<Role, string> = {
  ELEVE: "/eleve",
  PROF: "/prof",
  COLLEGUE: "/prof",
};

const NOTIFICATIONS_HREF: Record<Role, string> = {
  ELEVE: "/eleve/notifications",
  PROF: "/prof/notifications",
  COLLEGUE: "/prof/notifications",
};

const PROFIL_HREF: Record<Role, string> = {
  ELEVE: "/eleve/profil",
  PROF: "/prof/profil",
  COLLEGUE: "/prof/profil",
};

export function AppShell({
  role,
  user,
  notificationsNonLues,
  notificationsParType,
  shieldPalier,
  niveauEleve,
  children,
}: {
  role: Role;
  user: ShellUser;
  notificationsNonLues: number;
  /** Comptes non lues par type au chargement — amorce le son de notification. */
  notificationsParType?: { GENERALE: number; NOTE: number };
  /** Palier de bouclier de l'élève (ELEVE uniquement) — incrusté sur son avatar. */
  shieldPalier?: PalierBouclier;
  /** Niveau de la classe de l'élève (ELEVE uniquement) — filtre les liens réservés à un niveau. */
  niveauEleve?: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [userMenuOuvert, setUserMenuOuvert] = useState(false);

  const items = NAV_ITEMS[role === "COLLEGUE" ? "PROF" : role].filter(
    (item) => !item.niveaux || (niveauEleve != null && item.niveaux.includes(niveauEleve))
  );
  const dashboardHref = DASHBOARD_HREF[role];
  const notificationsHref = NOTIFICATIONS_HREF[role];
  const profilHref = PROFIL_HREF[role];
  const userName = formaterNomComplet(user);
  // Bouton retour de la barre mobile (élève) : remonte d'un niveau dans
  // l'arborescence (/eleve/cours/x → /eleve/cours → /eleve). Sur téléphone,
  // dans l'application installée, il n'y a pas de bouton « précédent » du
  // navigateur et le logo cliquable ne suffisait pas aux élèves pour
  // retrouver l'accueil.
  const retourHref =
    role === "ELEVE" && pathname.startsWith(`${dashboardHref}/`)
      ? pathname.slice(0, pathname.lastIndexOf("/"))
      : null;
  const badgeAvatar = shieldPalier ? <BadgeBouclierAvatar palier={shieldPalier} taille="sm" /> : undefined;

  function Logo() {
    return (
      <Link href={dashboardHref} className="flex items-center">
        <img src="/nadtech-logo.svg" alt="Nadtech" className="h-12 w-auto" />
      </Link>
    );
  }

  function UserMenu({ compact = false }: { compact?: boolean }) {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => { setUserMenuOuvert((o) => !o); setMenuOuvert(false); }}
          className={`flex items-center gap-2 rounded-xl text-sm font-medium text-ink-primary transition-colors hover:bg-space-surface2 ${
            compact ? "p-1" : "w-full px-2 py-1.5"
          }`}
          aria-label="Menu utilisateur"
          aria-expanded={userMenuOuvert}
        >
          <AvatarDisplay user={user} neutre={role !== "ELEVE"} taille={compact ? "xs" : "sm"} badge={badgeAvatar} />
          {!compact && (
            <>
              <span className="flex-1 truncate text-left">{userName}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 ${
                  userMenuOuvert ? "rotate-180" : ""
                }`}
              />
            </>
          )}
        </button>

        {userMenuOuvert && (
          <>
            <div
              className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[1px]"
              onClick={() => setUserMenuOuvert(false)}
            />
            <div
              className="absolute left-0 z-[70] mt-2 w-56 overflow-hidden rounded-xl border-2 border-space-border bg-space-surface"
              style={{ boxShadow: "3px 3px 0 rgb(var(--arcade-shadow-clr))" }}
            >
              {compact && (
                <div className="flex items-center gap-2 border-b-2 border-space-border px-3 py-2.5">
                  <AvatarDisplay user={user} neutre={role !== "ELEVE"} taille="xs" badge={badgeAvatar} />
                  <span className="truncate text-sm font-medium text-ink-primary">{userName}</span>
                </div>
              )}
              <div className="p-1">
                <Link
                  href={profilHref}
                  onClick={() => setUserMenuOuvert(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
                >
                  <User className="h-4 w-4 shrink-0" />
                  Mon profil
                </Link>
                <div className="my-1 border-t border-space-border" />
                <form action={logout}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    Se déconnecter
                  </button>
                </form>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:flex">
      {notificationsParType && <NotificationSon initial={notificationsParType} />}
      <PushNotificationPrompt />
      <InstallPromptPopup />
      {/* Sidebar bureau */}
      <aside className="hidden print:!hidden lg:sticky lg:top-3 lg:m-3 lg:flex lg:h-[calc(100vh-1.5rem)] lg:w-64 lg:shrink-0 lg:flex-col lg:self-start arcade-sidebar-desktop glass-nav">
        <div className="flex h-16 items-center justify-between glass-sep-b px-6">
          <Logo />
          <div className="flex items-center gap-1">
            <InstallAppButton compact />
            <ThemeToggle />
          </div>
        </div>
        <div className="glass-sep-b px-3 py-2">
          <UserMenu />
        </div>
        <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-4">
          <NavGlassList items={items} pathname={pathname} dashboardHref={dashboardHref} notificationsHref={notificationsHref} notificationsNonLues={notificationsNonLues} />
        </div>
        <div className="glass-sep-t px-4 py-3">
          <LegalLinks className="text-[11px] text-ink-muted" />
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        {/* Barre supérieure mobile */}
        <div className="sticky top-3 z-30 mx-3 mt-3 flex items-center justify-between arcade-nav-topbar glass-nav px-4 py-2.5 lg:hidden print:hidden">
          <div className="flex items-center gap-2">
            {/* Sur une page secondaire, le retour prend la place de l'avatar
                (barre déjà pleine) : profil et déconnexion restent dans le
                volet du menu. */}
            {retourHref ? (
              <Link
                href={retourHref}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-space-border bg-space-surface2 text-ink-primary transition-colors hover:bg-space-surface"
                aria-label={retourHref === dashboardHref ? "Retour à l'accueil" : "Retour"}
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
            ) : (
              <UserMenu compact />
            )}
            <Logo />
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={notificationsHref}
              className="relative rounded-lg p-2 text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {notificationsNonLues > 0 && (
                <span
                  className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 animate-pop-in items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                  style={{ background: "rgb(var(--arcade-nsi))" }}
                >
                  {notificationsNonLues > 99 ? "99+" : notificationsNonLues}
                </span>
              )}
            </Link>
            <InstallAppButton compact />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => { setMenuOuvert(true); setUserMenuOuvert(false); }}
              className="rounded-lg p-2 text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
              aria-label="Ouvrir le menu"
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Volet mobile — z-index au-dessus des boutons flottants (lever la
            main, présence...) : sinon un bouton fixe en z-50 restait visible
            par-dessus le volet ouvert et en gênait l'usage. */}
        {menuOuvert && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <div
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMenuOuvert(false)}
            />
            <div className="glass-nav glass-drawer absolute left-3 top-3 flex h-[calc(100%-1.5rem)] w-64 flex-col rounded-[28px] p-4 animate-fade-in-up">
              <div className="mb-4 flex items-center justify-between">
                <Logo />
                <div className="flex items-center gap-1">
                  <ThemeToggle />
                  <button
                    type="button"
                    onClick={() => setMenuOuvert(false)}
                    className="rounded-lg p-2 text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
                    aria-label="Fermer le menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">
                <InstallAppButton className="mb-3 w-full" />
                <NavGlassList items={items} pathname={pathname} dashboardHref={dashboardHref} notificationsHref={notificationsHref} notificationsNonLues={notificationsNonLues} onNavigate={() => setMenuOuvert(false)} />
              </div>

              {/* Déconnexion : visible directement dans le volet, sans passer
                  par le menu de l'avatar (difficile à trouver sur mobile). */}
              <div className="glass-sep-t mt-3 pt-3">
                <Link
                  href={profilHref}
                  onClick={() => setMenuOuvert(false)}
                  className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
                >
                  <User className="h-4 w-4 shrink-0" />
                  Mon profil
                </Link>
                <form action={logout}>
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm font-bold text-red-400 transition-colors hover:bg-red-500/20 hover:text-red-300"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    Se déconnecter
                  </button>
                </form>
                <LegalLinks className="mt-3 text-[11px] text-ink-muted" />
              </div>
            </div>
          </div>
        )}

        {/* id ciblé par la lecture à voix haute (voir
            components/eleve/outils-accessibilite.tsx) pour ne lire que le
            contenu de la page, sans la nav ni les widgets flottants. */}
        <main id="contenu-principal" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  );
}
