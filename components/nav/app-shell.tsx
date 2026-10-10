"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Library,
  Accessibility,
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChartColumn,
  CalendarX2,
  ChevronDown,
  CircleHelp,
  FilePenLine,
  ClipboardCheck,
  FileText,
  GraduationCap,
  House,
  Inbox, Mic,
  KeyRound,
  Link2,
  ListChecks,
  LogOut,
  Menu,
  MessagesSquare,
  NotebookPen,
  School,
  ScrollText,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { logout } from "@/app/actions";
import { AvatarDisplay } from "@/components/avatar/avatar-display";
import { NotificationSon } from "@/components/nav/notification-son";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";
import { InstallPromptPopup } from "@/components/install-prompt-popup";
import { PageTransition } from "@/components/ui/page-transition";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { ThemeToggle, useThemeNuit } from "@/components/ui/theme-toggle";
import { InstallAppButton } from "@/components/install-app-button";
import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/ui/logo";
import { Monogramme } from "@/components/ui/monogramme";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { accueilDuRole, PAGE_MESSAGES, PAGE_NOTIFICATIONS, PAGE_PROFIL, type RoleCartabo } from "@/lib/roles";

type ShellUser = {
  id: string;
  nom: string;
  prenom?: string | null;
  avatarStyle?: string | null;
  avatarOptions?: unknown;
  avatarPhotoUrl?: string | null;
};

type ShellEtablissement = { nom: string; nomAr: string | null; logoUrl: string | null };

// Couleur du module : l'icône sur sa pastille (docs/design-cartabo.md, 2.4).
const PASTILLES = {
  notes: "bg-mod-notes-fond text-mod-notes",
  absences: "bg-mod-absences-fond text-mod-absences",
  cahier: "bg-mod-cahier-fond text-mod-cahier",
  cours: "bg-mod-cours-fond text-mod-cours",
  messages: "bg-mod-messages-fond text-mod-messages",
  reglages: "bg-mod-reglages-fond text-mod-reglages",
  quiz: "bg-mod-quiz-fond text-mod-quiz",
  liens: "bg-mod-liens-fond text-mod-liens",
} as const;

type CleNav = "accueil" | "mesMatieres" | "cours" | "quiz" | "fiches" | "casier" | "oral" | "ressources" | "notifications" | "profil" | "etablissement" | "classes" | "matieres" | "comptes" | "motsDePasse" | "statistiques" | "messages" | "emploiDuTemps" | "appels" | "amenagements" | "etablissements" | "appel" | "absences" | "cahier" | "notes" | "bulletins" | "demandes" | "journal" | "demarrage";
type CleSection = "journee" | "scolarite" | "classes" | "suivi" | "scolariteEnfants" | "vieScolaire" | "pilotage" | "etablissement" | "plateforme" | "moi";
type Entree = {
  href: string;
  cle: CleNav;
  icone: LucideIcon;
  module: keyof typeof PASTILLES;
  /** Aussi dans la barre du bas, sur téléphone (quatre au plus par rôle). */
  barre?: boolean;
  /** Outil de la formule « gestion + outils avancés » : absent du menu des autres établissements. */
  avance?: boolean;
};
type Section = { cle: CleSection; entrees: Entree[] };

const accueil = (role: RoleCartabo): Entree => ({ href: accueilDuRole(role), cle: "accueil", icone: House, module: "reglages", barre: true });
const MESSAGES: Entree = { href: PAGE_MESSAGES, cle: "messages", icone: MessagesSquare, module: "messages" };
const MOI: Section = {
  cle: "moi",
  entrees: [
    { href: PAGE_NOTIFICATIONS, cle: "notifications", icone: Bell, module: "messages" },
    { href: PAGE_PROFIL, cle: "profil", icone: User, module: "reglages" },
  ],
};

// Le menu ne montre que les pages qui existent, rangées par sections.
const MENUS: Record<RoleCartabo, Section[]> = {
  SUPER_ADMIN: [
    {
      cle: "plateforme",
      entrees: [
        accueil("SUPER_ADMIN"),
        { href: "/plateforme/demandes", cle: "demandes", icone: Inbox, module: "messages", barre: true },
        { href: "/plateforme/etablissements", cle: "etablissements", icone: Building2, module: "reglages", barre: true },
        { href: "/plateforme/statistiques", cle: "statistiques", icone: ChartColumn, module: "notes", barre: true },
        { href: "/plateforme/journal", cle: "journal", icone: ScrollText, module: "reglages" },
      ],
    },
  ],
  DIRECTION: [
    {
      cle: "pilotage",
      entrees: [accueil("DIRECTION"), { href: "/direction/demarrage", cle: "demarrage", icone: ListChecks, module: "reglages" }],
    },
    {
      cle: "vieScolaire",
      entrees: [
        { href: "/direction/absences", cle: "absences", icone: CalendarX2, module: "absences", barre: true },
        { href: "/direction/cahier", cle: "cahier", icone: NotebookPen, module: "cahier" },
        { href: "/direction/notes", cle: "notes", icone: GraduationCap, module: "notes", barre: true },
        { href: "/direction/bulletins", cle: "bulletins", icone: FileText, module: "notes" },
      ],
    },
    {
      cle: "etablissement",
      entrees: [
        { href: "/direction/etablissement", cle: "etablissement", icone: Building2, module: "reglages" },
        { href: "/direction/classes", cle: "classes", icone: School, module: "reglages" },
        { href: "/direction/emploi-du-temps", cle: "emploiDuTemps", icone: CalendarDays, module: "cahier" },
        { href: "/direction/matieres", cle: "matieres", icone: BookOpen, module: "reglages" },
        { href: "/direction/comptes", cle: "comptes", icone: Users, module: "reglages", barre: true },
      ],
    },
  ],
  VIE_SCOLAIRE: [
    {
      cle: "vieScolaire",
      entrees: [
        accueil("VIE_SCOLAIRE"),
        { href: "/vie-scolaire/appels", cle: "appels", icone: ListChecks, module: "cahier", barre: true },
        { href: "/vie-scolaire/absences", cle: "absences", icone: CalendarX2, module: "absences", barre: true },
        { href: "/vie-scolaire/comptes", cle: "comptes", icone: Users, module: "reglages", barre: true },
      ],
    },
  ],
  ENSEIGNANT: [
    {
      cle: "journee",
      entrees: [
        accueil("ENSEIGNANT"),
        { href: "/enseignant/appel", cle: "appel", icone: ClipboardCheck, module: "absences", barre: true },
        { href: "/enseignant/emploi-du-temps", cle: "emploiDuTemps", icone: CalendarDays, module: "cahier" },
        { href: "/enseignant/cahier", cle: "cahier", icone: NotebookPen, module: "cahier", barre: true },
      ],
    },
    {
      cle: "classes",
      entrees: [
        { href: "/enseignant/notes", cle: "notes", icone: GraduationCap, module: "notes", barre: true },
        { href: "/enseignant/matieres", cle: "mesMatieres", icone: BookOpen, module: "cours" },
        { href: "/enseignant/cours", cle: "cours", icone: Library, module: "cours", avance: true },
        { href: "/enseignant/quiz", cle: "quiz", icone: CircleHelp, module: "quiz", avance: true },
        { href: "/enseignant/fiches", cle: "fiches", icone: FilePenLine, module: "messages", avance: true },
        { href: "/enseignant/amenagements", cle: "amenagements", icone: Accessibility, module: "notes" },
        { href: "/enseignant/comptes", cle: "motsDePasse", icone: KeyRound, module: "reglages" },
      ],
    },
  ],
  ELEVE: [
    {
      cle: "journee",
      entrees: [
        accueil("ELEVE"),
        { href: "/eleve/emploi-du-temps", cle: "emploiDuTemps", icone: CalendarDays, module: "cahier" },
        { href: "/eleve/cahier", cle: "cahier", icone: NotebookPen, module: "cahier", barre: true },
        { href: "/eleve/cours", cle: "cours", icone: Library, module: "cours", avance: true },
        { href: "/eleve/quiz", cle: "quiz", icone: CircleHelp, module: "quiz", avance: true },
        { href: "/eleve/fiches", cle: "fiches", icone: FilePenLine, module: "messages", avance: true },
        { href: "/eleve/casier", cle: "casier", icone: Inbox, module: "absences", avance: true },
        { href: "/eleve/oral", cle: "oral", icone: Mic, module: "notes", avance: true },
        { href: "/eleve/ressources", cle: "ressources", icone: Link2, module: "liens", avance: true },
      ],
    },
    {
      cle: "scolarite",
      entrees: [
        { href: "/eleve/notes", cle: "notes", icone: GraduationCap, module: "notes", barre: true },
        { href: "/eleve/absences", cle: "absences", icone: CalendarX2, module: "absences", barre: true },
        { href: "/eleve/bulletins", cle: "bulletins", icone: FileText, module: "notes" },
      ],
    },
  ],
  PARENT: [
    {
      cle: "suivi",
      entrees: [
        accueil("PARENT"),
        { href: "/parent/emploi-du-temps", cle: "emploiDuTemps", icone: CalendarDays, module: "cahier" },
        { href: "/parent/cahier", cle: "cahier", icone: NotebookPen, module: "cahier", barre: true },
        { href: "/parent/cours", cle: "cours", icone: Library, module: "cours", avance: true },
        { href: "/parent/quiz", cle: "quiz", icone: CircleHelp, module: "quiz", avance: true },
        { href: "/parent/oral", cle: "oral", icone: Mic, module: "notes", avance: true },
        { href: "/parent/ressources", cle: "ressources", icone: Link2, module: "liens", avance: true },
      ],
    },
    {
      cle: "scolariteEnfants",
      entrees: [
        { href: "/parent/notes", cle: "notes", icone: GraduationCap, module: "notes", barre: true },
        { href: "/parent/absences", cle: "absences", icone: CalendarX2, module: "absences", barre: true },
        { href: "/parent/bulletins", cle: "bulletins", icone: FileText, module: "notes" },
      ],
    },
  ],
};

function Pastille({ entree, nombre = 0 }: { entree: Entree; nombre?: number }) {
  return (
    <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${PASTILLES[entree.module]}`}>
      <entree.icone className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      {nombre > 0 && (
        <span className="badge-nouveau absolute -end-1.5 -top-1.5 h-4 min-w-4 px-1 text-[10px]">{nombre > 99 ? "99+" : nombre}</span>
      )}
    </span>
  );
}

export function AppShell({
  role,
  user,
  etablissement,
  outilsAvances = false,
  isDemo = false,
  notificationsNonLues,
  messagesNonLus = 0,
  notificationsParType,
  children,
}: {
  role: RoleCartabo;
  user: ShellUser;
  /** Établissement du compte ; absent pour l'administration de la plateforme. */
  etablissement: ShellEtablissement | null;
  /** Formule « gestion + outils avancés » : montre les entrées des outils d'enseignement. */
  outilsAvances?: boolean;
  /** Compte de démonstration : il sort par une route API, les Server Actions lui sont refusées. */
  isDemo?: boolean;
  notificationsNonLues: number;
  /** Discussions non lues de la messagerie : la pastille de l'entrée « Messages ». */
  messagesNonLus?: number;
  /** Comptes non lues par type au chargement — amorce le son de notification. */
  notificationsParType?: { GENERALE: number; NOTE: number; ABSENCE: number };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const langue = useLocale();
  const tn = useTranslations("nav");
  const tc = useTranslations("commun");
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [compteOuvert, setCompteOuvert] = useState(false);
  // Jour/nuit : proposé aux élèves et aux enseignants.
  const avecTheme = role === "ELEVE" || role === "ENSEIGNANT";
  const [sombre, basculerTheme] = useThemeNuit(avecTheme);

  // Une navigation referme le volet et le menu du compte.
  useEffect(() => {
    setMenuOuvert(false);
    setCompteOuvert(false);
  }, [pathname]);

  const deconnexion = isDemo ? { action: "/api/demo/quitter", method: "post" as const } : { action: logout };
  const propres = MENUS[role].map((s) => ({ ...s, entrees: s.entrees.filter((e) => !e.avance || outilsAvances) }));
  // La messagerie est celle de l'établissement : l'administration de la plateforme n'en a pas.
  const sections = [...propres, role === "SUPER_ADMIN" ? MOI : { ...MOI, entrees: [MESSAGES, ...MOI.entrees] }];
  const barre = propres.flatMap((s) => s.entrees).filter((e) => e.barre).slice(0, 4);
  const accueilHref = accueilDuRole(role);
  const nomUtilisateur = formaterNomComplet(user);
  const nomEtablissement = etablissement ? (langue === "ar" && etablissement.nomAr) || etablissement.nom : null;
  // Les avatars dessinés sont réservés aux élèves et aux enseignants.
  const avecAvatar = role === "ELEVE" || role === "ENSEIGNANT" || !!user.avatarPhotoUrl;
  // Sur téléphone, dans l'application installée, il n'y a pas de bouton
  // « précédent » : une page secondaire propose de remonter d'un niveau.
  const retourHref = pathname.startsWith(`${accueilHref}/`) ? pathname.slice(0, pathname.lastIndexOf("/")) : null;

  // Les cours et les quiz d'une matière de l'enseignant (/enseignant/matieres/…/cours, …/quiz) appartiennent aux entrées « Cours » et « Quiz ».
  const outilDeMatiere = /^\/enseignant\/matieres\/[^/]+\/(cours|quiz|fiches)(\/|$)/.exec(pathname)?.[1];
  const estActive = (href: string) => {
    if (href === accueilHref) return pathname === href;
    if (outilDeMatiere) return href === `/enseignant/${outilDeMatiere}`;
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const nombre = (entree: Entree) => (entree.href === PAGE_NOTIFICATIONS ? notificationsNonLues : entree.href === PAGE_MESSAGES ? messagesNonLus : 0);

  const marque = etablissement ? (
    <Link href={accueilHref} className="flex min-w-0 items-center gap-3">
      {etablissement.logoUrl ? (
        <img src={etablissement.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-space-border bg-space-surface object-contain" />
      ) : (
        <Monogramme nom={etablissement.nom} forme="etablissement" taille="md" />
      )}
      <span className="line-clamp-2 min-w-0 text-sm font-bold leading-tight text-ink-primary">{nomEtablissement}</span>
    </Link>
  ) : (
    <Link href={accueilHref} className="flex items-center">
      <Logo />
    </Link>
  );

  const portrait = (taille: "xs" | "sm") =>
    avecAvatar ? <AvatarDisplay user={user} neutre={role !== "ELEVE"} taille={taille} /> : <Monogramme nom={nomUtilisateur} taille={taille} />;

  const navigation = (
    <nav aria-label={tn("principale")} className="flex flex-col gap-5">
      {sections.map((section) => (
        <div key={section.cle}>
          <p className="eyebrow mb-1 px-3">{tn(`sections.${section.cle}`)}</p>
          <ul className="flex flex-col gap-0.5">
            {section.entrees.map((entree) => {
              const active = estActive(entree.href);
              return (
                <li key={entree.href}>
                  <Link
                    href={entree.href}
                    aria-current={active ? "page" : undefined}
                    // Le volet se referme dès le clic, sans attendre que la page suivante soit rendue.
                    onClick={() => setMenuOuvert(false)}
                    className={`nav-arcade-link ${active ? "nav-arcade-link-active" : "nav-arcade-link-inactive"}`}
                  >
                    <Pastille entree={entree} nombre={nombre(entree)} />
                    <span className="min-w-0 flex-1 truncate">{tn(entree.cle)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const compte = (
    <div className="flex flex-col gap-1">
      <Link href={PAGE_PROFIL} className="nav-arcade-link nav-arcade-link-inactive">
        <User className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
        {tc("monProfil")}
      </Link>
      <form {...deconnexion}>
        <button type="submit" className="nav-arcade-link w-full text-erreur-texte hover:bg-erreur-fond">
          <LogOut className="h-5 w-5 shrink-0 rtl:-scale-x-100" strokeWidth={1.75} aria-hidden />
          {tc("seDeconnecter")}
        </button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      {notificationsParType && <NotificationSon initial={notificationsParType} />}
      <PushNotificationPrompt />
      <InstallPromptPopup />

      {/* Menu latéral (ordinateur) */}
      <aside className="glass-nav hidden print:!hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:self-start lg:border-y-0 lg:border-s-0">
        <div className="glass-sep-b flex min-h-16 items-center px-4 py-3">{marque}</div>
        <div className="flex-1 overflow-y-auto px-3 py-4">{navigation}</div>
        <div className="glass-sep-t relative px-3 py-2">
          <button
            type="button"
            onClick={() => setCompteOuvert((o) => !o)}
            className="nav-arcade-link nav-arcade-link-inactive w-full"
            aria-label={tc("menuUtilisateur")}
            aria-expanded={compteOuvert}
          >
            {portrait("sm")}
            <span className="min-w-0 flex-1 truncate text-start font-bold">{nomUtilisateur}</span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${compteOuvert ? "" : "rotate-180"}`} aria-hidden />
          </button>
          {compteOuvert && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setCompteOuvert(false)} />
              <div className="absolute inset-x-3 bottom-full z-50 mb-1 rounded-xl border border-space-border bg-space-surface p-1 shadow-flottante">{compte}</div>
            </>
          )}
          <div className="flex items-center justify-between gap-2 px-1">
            <SelecteurLangue />
            <div className="flex items-center gap-2">
              {avecTheme && <ThemeToggle sombre={sombre} onBasculer={basculerTheme} />}
              <InstallAppButton compact />
            </div>
          </div>
        </div>
        <div className="glass-sep-t flex flex-col gap-2 px-4 py-3">
          {etablissement && <Logo taille="sm" />}
          <LegalLinks className="text-[11px] text-ink-muted" />
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* En-tête (téléphone) */}
        <header className="glass-nav sticky top-0 z-30 flex h-14 items-center gap-2 border-x-0 border-t-0 px-3 print:hidden lg:hidden">
          {retourHref && (
            <Link
              href={retourHref}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-primary hover:bg-sauge"
              aria-label={retourHref === accueilHref ? tc("retourAccueil") : tc("retour")}
            >
              <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
            </Link>
          )}
          <div className="min-w-0 flex-1">{marque}</div>
          {avecTheme && <ThemeToggle sombre={sombre} onBasculer={basculerTheme} />}
          <Link
            href={PAGE_NOTIFICATIONS}
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-primary hover:bg-sauge"
            aria-label={tn("notifications")}
          >
            <Bell className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            {notificationsNonLues > 0 && (
              <span className="badge-nouveau absolute end-1 top-1 h-4 min-w-4 px-1 text-[10px]">{notificationsNonLues > 99 ? "99+" : notificationsNonLues}</span>
            )}
          </Link>
        </header>

        {/* id ciblé par la lecture à voix haute (components/espace/outils-accessibilite.tsx)
            pour ne lire que le contenu de la page, sans le menu ni les widgets flottants. */}
        <main id="contenu-principal" className="flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:py-8">
          <PageTransition>{children}</PageTransition>
        </main>

        {/* Barre du bas (téléphone) : les pages de tous les jours, et « Plus » pour le reste. */}
        <nav
          aria-label={tn("barre")}
          className="glass-nav fixed inset-x-0 bottom-0 z-30 flex border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] print:hidden lg:hidden"
        >
          {barre.map((entree) => {
            const active = estActive(entree.href);
            return (
              <Link
                key={entree.href}
                href={entree.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight ${active ? "font-bold text-vert" : "text-ink-secondary"}`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-sauge" : ""}`}>
                  <entree.icone className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="max-w-full truncate">{tn(entree.cle)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMenuOuvert(true)}
            aria-expanded={menuOuvert}
            className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight text-ink-secondary"
          >
            <span className="flex h-7 w-12 items-center justify-center">
              <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </span>
            <span>{tn("plus")}</span>
          </button>
        </nav>

        {/* Volet « Plus » (téléphone) : au-dessus des boutons flottants. */}
        {menuOuvert && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <div className="absolute inset-0 bg-encre/40" onClick={() => setMenuOuvert(false)} />
            <div className="glass-drawer absolute inset-y-0 start-0 flex w-72 max-w-[85vw] animate-fade-in-up flex-col bg-space-surface">
              <div className="glass-sep-b flex items-center gap-3 px-4 py-3">
                {portrait("sm")}
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink-primary">{nomUtilisateur}</span>
                <button
                  type="button"
                  onClick={() => setMenuOuvert(false)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-primary hover:bg-sauge"
                  aria-label={tc("fermerMenu")}
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-4">{navigation}</div>
              <div className="glass-sep-t flex flex-col gap-1 px-3 py-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <SelecteurLangue />
                  <InstallAppButton compact />
                </div>
                {compte}
                <LegalLinks className="px-3 pt-2 text-[11px] text-ink-muted" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
