"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  LayoutDashboard,
  Bell,
  Building2,
  BookOpen,
  CalendarX2,
  ClipboardCheck,
  NotebookPen,
  GraduationCap,
  FileText,
  School,
  Users,
  User,
  Menu,
  X,
  LogOut,
  ChevronDown,
  ArrowLeft,
  Inbox,
  ListChecks,
  ScrollText,
} from "lucide-react";
import { logout } from "@/app/actions";
import { AvatarDisplay } from "@/components/avatar/avatar-display";
import { NotificationSon } from "@/components/nav/notification-son";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";
import { InstallPromptPopup } from "@/components/install-prompt-popup";
import { PageTransition } from "@/components/ui/page-transition";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { InstallAppButton } from "@/components/install-app-button";
import { LegalLinks } from "@/components/legal-links";
import { NavGlassList, type NavItem } from "@/components/nav/nav-glass-list";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { accueilDuRole, PAGE_NOTIFICATIONS, PAGE_PROFIL, type RoleCartabo } from "@/lib/roles";



type ShellUser = {
  id: string;
  nom: string;
  prenom?: string | null;
  avatarStyle?: string | null;
  avatarOptions?: unknown;
};

type CleNav = "tableauDeBord" | "notifications" | "profil" | "etablissement" | "classes" | "matieres" | "comptes" | "etablissements" | "appel" | "absences" | "cahier" | "notes" | "bulletins" | "demandes" | "journal" | "demarrage";
type EntreeNav = Omit<NavItem, "label"> & { cle: CleNav };

// Entrées propres à un espace, placées entre le tableau de bord et les entrées communes.
const ENTREES_DE_L_ESPACE: Partial<Record<RoleCartabo, EntreeNav[]>> = {
  SUPER_ADMIN: [
    { href: "/plateforme/demandes", cle: "demandes", icon: Inbox },
    { href: "/plateforme/etablissements", cle: "etablissements", icon: Building2 },
    { href: "/plateforme/journal", cle: "journal", icon: ScrollText },
  ],
  DIRECTION: [
    { href: "/direction/demarrage", cle: "demarrage", icon: ListChecks },
    { href: "/direction/etablissement", cle: "etablissement", icon: Building2 },
    { href: "/direction/classes", cle: "classes", icon: School, iconSprite: "classes" },
    { href: "/direction/matieres", cle: "matieres", icon: BookOpen, iconSprite: "cours" },
    { href: "/direction/comptes", cle: "comptes", icon: Users, iconSprite: "eleves" },
    { href: "/direction/absences", cle: "absences", icon: CalendarX2 },
    { href: "/direction/cahier", cle: "cahier", icon: NotebookPen },
    { href: "/direction/notes", cle: "notes", icon: GraduationCap },
    { href: "/direction/bulletins", cle: "bulletins", icon: FileText },
  ],
  VIE_SCOLAIRE: [
    { href: "/vie-scolaire/absences", cle: "absences", icon: CalendarX2 },
    { href: "/vie-scolaire/comptes", cle: "comptes", icon: Users, iconSprite: "eleves" },
  ],
  ENSEIGNANT: [
    { href: "/enseignant/appel", cle: "appel", icon: ClipboardCheck },
    { href: "/enseignant/cahier", cle: "cahier", icon: NotebookPen },
    { href: "/enseignant/notes", cle: "notes", icon: GraduationCap },
  ],
  ELEVE: [
    { href: "/eleve/cahier", cle: "cahier", icon: NotebookPen },
    { href: "/eleve/notes", cle: "notes", icon: GraduationCap },
    { href: "/eleve/bulletins", cle: "bulletins", icon: FileText },
    { href: "/eleve/absences", cle: "absences", icon: CalendarX2 },
  ],
  PARENT: [
    { href: "/parent/cahier", cle: "cahier", icon: NotebookPen },
    { href: "/parent/notes", cle: "notes", icon: GraduationCap },
    { href: "/parent/bulletins", cle: "bulletins", icon: FileText },
    { href: "/parent/absences", cle: "absences", icon: CalendarX2 },
  ],
};

function entreesDuRole(role: RoleCartabo): EntreeNav[] {
  return [
    { href: accueilDuRole(role), cle: "tableauDeBord", icon: LayoutDashboard, iconSprite: "dashboard" },
    ...(ENTREES_DE_L_ESPACE[role] ?? []),
    { href: PAGE_NOTIFICATIONS, cle: "notifications", icon: Bell, iconSprite: "notifications" },
    { href: PAGE_PROFIL, cle: "profil", icon: User, iconSprite: "profil" },
  ];
}

export function AppShell({
  role,
  user,
  isDemo = false,
  notificationsNonLues,
  notificationsParType,
  children,
}: {
  role: RoleCartabo;
  user: ShellUser;
  /** Compte de démonstration : il sort par une route API, les Server Actions lui sont refusées. */
  isDemo?: boolean;
  notificationsNonLues: number;
  /** Comptes non lues par type au chargement — amorce le son de notification. */
  notificationsParType?: { GENERALE: number; NOTE: number; ABSENCE: number };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [userMenuOuvert, setUserMenuOuvert] = useState(false);

  const deconnexion = isDemo ? { action: "/api/demo/quitter", method: "post" as const } : { action: logout };
  const tn = useTranslations("nav");
  const tc = useTranslations("commun");
  const items: NavItem[] = entreesDuRole(role).map(({ cle, ...item }) => ({ ...item, label: tn(cle) }));
  const dashboardHref = accueilDuRole(role);
  const notificationsHref = PAGE_NOTIFICATIONS;
  const profilHref = PAGE_PROFIL;
  const userName = formaterNomComplet(user);
  // Bouton retour de la barre mobile (élève) : remonte d'un niveau dans
  // l'arborescence (/eleve/cours/x → /eleve/cours → /eleve). Sur téléphone,
  // dans l'application installée, il n'y a pas de bouton « précédent » du
  // navigateur et le logo cliquable ne suffisait pas aux élèves pour
  // retrouver l'accueil.
  const retourHref =
    pathname.startsWith(`${dashboardHref}/`)
      ? pathname.slice(0, pathname.lastIndexOf("/"))
      : null;

  function Logo() {
    return (
      <Link href={dashboardHref} className="flex items-center">
        <img src="/cartabo-logo.svg" alt="Cartabo" className="h-10 w-auto" />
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
          aria-label={tc("menuUtilisateur")}
          aria-expanded={userMenuOuvert}
        >
          <AvatarDisplay user={user} neutre={role !== "ELEVE"} taille={compact ? "xs" : "sm"} />
          {!compact && (
            <>
              <span className="flex-1 truncate text-start">{userName}</span>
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
              className="absolute start-0 z-[70] mt-2 w-56 overflow-hidden rounded-xl border-2 border-space-border bg-space-surface"
              style={{ boxShadow: "3px 3px 0 rgb(var(--arcade-shadow-clr))" }}
            >
              {compact && (
                <div className="flex items-center gap-2 border-b-2 border-space-border px-3 py-2.5">
                  <AvatarDisplay user={user} neutre={role !== "ELEVE"} taille="xs" />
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
                  {tc("monProfil")}
                </Link>
                <div className="my-1 border-t border-space-border" />
                <form {...deconnexion}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    {tc("seDeconnecter")}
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
        <div className="glass-sep-b flex flex-col gap-1 px-3 py-2">
          <UserMenu />
          <SelecteurLangue />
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
                aria-label={retourHref === dashboardHref ? tc("retourAccueil") : tc("retour")}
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
              aria-label={tn("notifications")}
            >
              <Bell className="h-5 w-5" />
              {notificationsNonLues > 0 && (
                <span
                  className="absolute -end-0.5 -top-0.5 flex h-4 min-w-4 animate-pop-in items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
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
              aria-label={tc("ouvrirMenu")}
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
            <div className="glass-nav glass-drawer absolute start-3 top-3 flex h-[calc(100%-1.5rem)] w-64 flex-col rounded-[28px] p-4 animate-fade-in-up">
              <div className="mb-4 flex items-center justify-between">
                <Logo />
                <div className="flex items-center gap-1">
                  <ThemeToggle />
                  <button
                    type="button"
                    onClick={() => setMenuOuvert(false)}
                    className="rounded-lg p-2 text-ink-secondary transition-colors hover:bg-space-surface2 hover:text-ink-primary"
                    aria-label={tc("fermerMenu")}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">
                <InstallAppButton className="mb-3 w-full" />
                <SelecteurLangue className="mb-3" />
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
                  {tc("monProfil")}
                </Link>
                <form {...deconnexion}>
                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-red-500/40 bg-red-500/10 px-3 py-2.5 text-sm font-bold text-red-400 transition-colors hover:bg-red-500/20 hover:text-red-300"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    {tc("seDeconnecter")}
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
