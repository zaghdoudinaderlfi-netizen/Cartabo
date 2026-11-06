"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { LifeBuoy, Utensils, Accessibility, ArrowLeft, BookOpen, CalendarDays, ClipboardList, Inbox, Mic, KeyRound, Link2, ListChecks, ScrollText, Users, PanelLeftClose, PanelLeftOpen, PanelTop, CircleHelp, PencilRuler, Library, Video, Wrench } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { IconeModule, type IconeDeModule } from "@/components/ui/icone-module";
import { logout } from "@/app/actions";
import { Portrait } from "@/components/avatar/portrait";
import { Cloche } from "@/components/notifications/centre";
import { Compteur, PointNouveau } from "@/components/notifications/compteur";
import { useNotifications } from "@/components/notifications/notifications-provider";
import { BandeauPrioritaire, ToastNotification } from "@/components/notifications/toast-et-bandeau";
import { typeDeLaPage } from "@/lib/notifications-regles";
import { BlocMessagesAccueil, Dock, DockProvider } from "@/components/messagerie/dock";
import { InstallPromptPopup } from "@/components/install-prompt-popup";
import { PageTransition } from "@/components/ui/page-transition";
import { SelecteurLangue } from "@/components/ui/selecteur-langue";
import { ThemeToggle, useThemeNuit } from "@/components/ui/theme-toggle";
import { InstallAppButton } from "@/components/install-app-button";
import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/ui/logo";
import { Monogramme } from "@/components/ui/monogramme";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { accueilDuRole, PAGE_MESSAGES, PAGE_CANTINE, PAGE_SUPPORT, PAGE_NOTIFICATIONS, PAGE_PROFIL, type RoleCartabo } from "@/lib/roles";
import { COOKIE_MENU, type DispositionMenu } from "@/lib/menu-lateral";
import { EVENEMENT_GUIDE, GuideDemarrage } from "./guide-demarrage";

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

type CleNav = "accueil" | "mesMatieres" | "cours" | "quiz" | "fiches" | "casier" | "oral" | "ressources" | "notifications" | "profil" | "etablissement" | "classes" | "matieres" | "comptes" | "motsDePasse" | "statistiques" | "messages" | "emploiDuTemps" | "appels" | "amenagements" | "etablissements" | "appel" | "absences" | "remarques" | "calendrier" | "studio" | "outilsStudio" | "travauxEnLigne" | "cahier" | "notes" | "bulletins" | "demandes" | "journal" | "bibliothequeOfficielle" | "demarrage" | "annonces" | "cantine" | "support" | "classeVirtuelle" | "coursEnDirect" | "travaux" | "outilsClasse" | "outilsEleve";
type CleSection = "journee" | "studio" | "apprendre" | "scolarite" | "classes" | "suivi" | "scolariteEnfants" | "vieScolaire" | "pilotage" | "etablissement" | "plateforme" | "moi";
type Entree = {
  href: string;
  cle: CleNav;
  icone: IconeDeModule;
  module: keyof typeof PASTILLES;
  /** Aussi dans la barre du bas, sur téléphone (quatre au plus par rôle). */
  barre?: boolean;
  /** Outil de la formule « gestion + outils avancés » : absent du menu des autres établissements. */
  avance?: boolean;
};
type Section = { cle: CleSection; entrees: Entree[] };

const accueil = (role: RoleCartabo): Entree => ({ href: accueilDuRole(role), cle: "accueil", icone: "accueil", module: "reglages", barre: true });
const CANTINE: Entree = { href: PAGE_CANTINE, cle: "cantine", icone: Utensils, module: "quiz" };
const SUPPORT: Entree = { href: PAGE_SUPPORT, cle: "support", icone: LifeBuoy, module: "cours" };
const MESSAGES: Entree = { href: PAGE_MESSAGES, cle: "messages", icone: "messages", module: "messages" };
const MOI: Section = {
  cle: "moi",
  entrees: [
    // « Mon profil » est dans le menu du compte (en haut à droite ; dans le volet sur téléphone) : une seule fois.
    { href: PAGE_NOTIFICATIONS, cle: "notifications", icone: "notifications", module: "messages" },
  ],
};

/** Ce qui concerne le prof lui-même et ses élèves, rangé avec son compte. */
const MOI_ENSEIGNANT: Entree[] = [
  { href: "/enseignant/amenagements", cle: "amenagements", icone: Accessibility, module: "notes" },
  { href: "/enseignant/comptes", cle: "motsDePasse", icone: KeyRound, module: "reglages" },
];

// Le menu ne montre que les pages qui existent, rangées par sections.
const MENUS: Record<RoleCartabo, Section[]> = {
  SUPER_ADMIN: [
    {
      cle: "plateforme",
      entrees: [
        accueil("SUPER_ADMIN"),
        { href: "/plateforme/demandes", cle: "demandes", icone: Inbox, module: "messages", barre: true },
        { href: "/plateforme/support", cle: "support", icone: LifeBuoy, module: "cours", barre: true },
        { href: "/plateforme/etablissements", cle: "etablissements", icone: "etablissement", module: "reglages", barre: true },
        { href: "/plateforme/statistiques", cle: "statistiques", icone: "statistiques", module: "notes", barre: true },
        { href: "/plateforme/bibliotheque", cle: "bibliothequeOfficielle", icone: Library, module: "cours" },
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
        { href: "/direction/absences", cle: "absences", icone: "absences", module: "absences", barre: true },
        { href: "/direction/remarques", cle: "remarques", icone: ClipboardList, module: "absences" },
        { href: "/direction/cahier", cle: "cahier", icone: "cahier-textes", module: "cahier" },
        { href: "/direction/notes", cle: "notes", icone: "notes", module: "notes", barre: true },
        { href: "/direction/bulletins", cle: "bulletins", icone: "bulletins", module: "notes" },
      ],
    },
    {
      cle: "etablissement",
      entrees: [
        { href: "/direction/annonces", cle: "annonces", icone: "annonces", module: "messages" },
        { href: "/direction/etablissement", cle: "etablissement", icone: "etablissement", module: "reglages" },
        { href: "/direction/classes", cle: "classes", icone: "classes", module: "reglages" },
        { href: "/direction/emploi-du-temps", cle: "emploiDuTemps", icone: "emploi-du-temps", module: "cahier" },
        { href: "/direction/calendrier", cle: "calendrier", icone: CalendarDays, module: "cahier" },
        { href: "/direction/outils", cle: "outilsStudio", icone: PencilRuler, module: "cours", avance: true },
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
        { href: "/vie-scolaire/appels", cle: "appels", icone: "appel", module: "cahier", barre: true },
        { href: "/vie-scolaire/absences", cle: "absences", icone: "absences", module: "absences", barre: true },
        { href: "/vie-scolaire/remarques", cle: "remarques", icone: ClipboardList, module: "absences" },
        { href: "/vie-scolaire/comptes", cle: "comptes", icone: Users, module: "reglages", barre: true },
      ],
    },
  ],
  ENSEIGNANT: [
    {
      cle: "journee",
      entrees: [
        accueil("ENSEIGNANT"),
        { href: "/enseignant/appel", cle: "appel", icone: "appel", module: "absences", barre: true },
        { href: "/enseignant/emploi-du-temps", cle: "emploiDuTemps", icone: "emploi-du-temps", module: "cahier" },
        { href: "/enseignant/cahier", cle: "cahier", icone: "cahier-textes", module: "cahier", barre: true },
        { href: "/enseignant/notes", cle: "notes", icone: "notes", module: "notes", barre: true },
      ],
    },
    {
      // Un seul endroit pour enseigner : préparer, donner, corriger, faire cours à distance, outils de classe.
      cle: "studio",
      entrees: [
        { href: "/enseignant/studio", cle: "studio", icone: PencilRuler, module: "cours", avance: true },
        { href: "/enseignant/studio/devoirs", cle: "travaux", icone: ClipboardList, module: "cours", avance: true },
        { href: "/enseignant/direct", cle: "classeVirtuelle", icone: Video, module: "messages", avance: true },
        { href: "/enseignant/outils", cle: "outilsClasse", icone: Wrench, module: "absences", avance: true },
      ],
    },
  ],
  ELEVE: [
    {
      cle: "journee",
      entrees: [
        accueil("ELEVE"),
        { href: "/eleve/emploi-du-temps", cle: "emploiDuTemps", icone: "emploi-du-temps", module: "cahier" },
        { href: "/eleve/cahier", cle: "cahier", icone: "cahier-textes", module: "cahier", barre: true },
      ],
    },
    {
      // Tout ce qui s'apprend en ligne : travaux donnés, cours en direct, outils de la classe.
      cle: "apprendre",
      entrees: [
        { href: "/eleve/devoirs", cle: "travauxEnLigne", icone: ClipboardList, module: "cours", avance: true },
        { href: "/eleve/direct", cle: "coursEnDirect", icone: Video, module: "messages", avance: true },
        { href: "/eleve/outils", cle: "outilsEleve", icone: Wrench, module: "absences", avance: true },
      ],
    },
    {
      cle: "scolarite",
      entrees: [
        { href: "/eleve/notes", cle: "notes", icone: "notes", module: "notes", barre: true },
        { href: "/eleve/absences", cle: "absences", icone: "absences", module: "absences", barre: true },
        { href: "/eleve/bulletins", cle: "bulletins", icone: "bulletins", module: "notes" },
      ],
    },
  ],
  PARENT: [
    {
      cle: "suivi",
      entrees: [
        accueil("PARENT"),
        { href: "/parent/emploi-du-temps", cle: "emploiDuTemps", icone: "emploi-du-temps", module: "cahier" },
        { href: "/parent/cahier", cle: "cahier", icone: "cahier-textes", module: "cahier", barre: true },
        { href: "/parent/cours", cle: "cours", icone: "cours", module: "cours", avance: true },
        { href: "/parent/quiz", cle: "quiz", icone: "quiz", module: "quiz", avance: true },
        { href: "/parent/oral", cle: "oral", icone: Mic, module: "notes", avance: true },
        { href: "/parent/ressources", cle: "ressources", icone: Link2, module: "liens", avance: true },
      ],
    },
    {
      cle: "scolariteEnfants",
      entrees: [
        { href: "/parent/notes", cle: "notes", icone: "notes", module: "notes", barre: true },
        { href: "/parent/absences", cle: "absences", icone: "absences", module: "absences", barre: true },
        { href: "/parent/bulletins", cle: "bulletins", icone: "bulletins", module: "notes" },
      ],
    },
  ],
};

function Pastille({ entree, nombre = 0 }: { entree: Entree; nombre?: number }) {
  return (
    <span className={`pastille-menu relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${PASTILLES[entree.module]}`}>
      <IconeModule icone={entree.icone} />
      <Compteur nombre={nombre} className="absolute -end-2 -top-2" />
    </span>
  );
}

export function AppShell({
  role,
  user,
  etablissement,
  outilsAvances = false,
  isDemo = false,
  dispositionMenu = "haut",
  guideVu = false,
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
  /** Disposition du menu sur ordinateur (choix de la personne, lu dans son cookie) : en haut, sur le côté, ou sur le côté réduit aux icônes. */
  dispositionMenu?: DispositionMenu;
  /** Guide pas à pas déjà vu par ce compte (en base) : il ne s'ouvre plus d'office. */
  guideVu?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const langue = useLocale();
  const tn = useTranslations("nav");
  const tc = useTranslations("commun");
  const tnotif = useTranslations("notifications");
  const { etat } = useNotifications();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [compteOuvert, setCompteOuvert] = useState(false);
  // Menu (ordinateur) : une barre horizontale en haut (par défaut, la page garde toute la largeur), ou un menu
  // latéral ouvert en entier, ou réduit aux icônes d'un clic. Il ne bouge jamais au survol.
  const [disposition, setDisposition] = useState<DispositionMenu>(dispositionMenu);
  const reduit = disposition === "reduit";
  const enHaut = disposition === "haut";
  const choisirDisposition = (suivante: DispositionMenu) => {
    setDisposition(suivante);
    document.cookie = `${COOKIE_MENU}=${suivante}; path=/; max-age=31536000; samesite=lax`;
  };
  // Le bouton qui change la disposition du menu pulse jusqu'au premier clic, pour qu'on le remarque.
  const [dispositionDecouverte, setDispositionDecouverte] = useState(true);
  useEffect(() => {
    try {
      setDispositionDecouverte(!!localStorage.getItem("cartabo-disposition-vue"));
    } catch {
      // Stockage indisponible : le bouton reste sage.
    }
  }, []);
  const changerDisposition = (suivante: DispositionMenu) => {
    choisirDisposition(suivante);
    setDispositionDecouverte(true);
    try {
      localStorage.setItem("cartabo-disposition-vue", "1");
    } catch {
      // Sans stockage, il pulsera encore à la prochaine visite.
    }
  };
  const attention = dispositionDecouverte ? "" : "attention-pulse";
  // Menu en haut : la section dont la liste est ouverte.
  const [sectionOuverte, setSectionOuverte] = useState<string | null>(null);
  // Jour/nuit : proposé aux élèves et aux enseignants.
  const avecTheme = role === "ELEVE" || role === "ENSEIGNANT";
  const [sombre, basculerTheme] = useThemeNuit(avecTheme);

  // Une navigation referme le volet et le menu du compte.
  useEffect(() => {
    setMenuOuvert(false);
    setCompteOuvert(false);
    setSectionOuverte(null);
  }, [pathname]);

  const deconnexion = isDemo ? { action: "/api/demo/quitter", method: "post" as const } : { action: logout };
  // Le menu de la cantine suit les pages du quotidien, pour tous les comptes d'un établissement.
  const propres = MENUS[role].map((s, i) => ({ ...s, entrees: [...s.entrees.filter((e) => !e.avance || outilsAvances), ...(i === 0 && role !== "SUPER_ADMIN" ? [CANTINE] : [])] }));
  // La messagerie est celle de l'établissement : l'administration de la plateforme n'en a pas.
  const sections = [...propres, role === "SUPER_ADMIN" ? MOI : { ...MOI, entrees: [MESSAGES, ...MOI.entrees, ...(role === "ENSEIGNANT" ? MOI_ENSEIGNANT : []), SUPPORT] }];
  // Barre du bas : les pages de tous les jours, et la messagerie quand le compte en a une.
  const quotidiennes = propres.flatMap((s) => s.entrees).filter((e) => e.barre);
  const barre = role === "SUPER_ADMIN" ? quotidiennes.slice(0, 4) : [...quotidiennes.slice(0, 3), MESSAGES];
  const accueilHref = accueilDuRole(role);
  // La messagerie est celle de l'établissement : l'administration de la plateforme n'en a pas.
  const avecMessagerie = role !== "SUPER_ADMIN";
  const nomUtilisateur = formaterNomComplet(user);
  const nomEtablissement = etablissement ? (langue === "ar" && etablissement.nomAr) || etablissement.nom : null;
  // Sur téléphone, dans l'application installée, il n'y a pas de bouton
  // « précédent » : une page secondaire propose de remonter d'un niveau.
  const retourHref = pathname.startsWith(`${accueilHref}/`) ? pathname.slice(0, pathname.lastIndexOf("/")) : null;

  // Les outils d'une matière de l'enseignant (/enseignant/matieres/…) appartiennent à « Outils de classe ».
  const outilDeMatiere = /^\/enseignant\/matieres\/[^/]+\/([^/]+)/.exec(pathname)?.[1];
  const toutesLesEntrees = sections.flatMap((s) => s.entrees.map((e) => e.href));
  const estActive = (href: string) => {
    if (href === accueilHref) return pathname === href;
    if (outilDeMatiere) return href === (outilDeMatiere === "direct" ? "/enseignant/direct" : "/enseignant/outils");
    // Les outils et anciens contenus de l'élève (casier, oral, liens, leçons, quiz) appartiennent à « Outils ».
    if (/^\/eleve\/(cours|quiz|casier|oral|ressources)(\/|$)/.test(pathname)) return href === "/eleve/outils";
    if (!(pathname === href || pathname.startsWith(`${href}/`))) return false;
    // Une entrée plus précise qui correspond aussi l'emporte (« Travaux » sous « Studio »).
    return !toutesLesEntrees.some((h) => h !== href && h.startsWith(`${href}/`) && (pathname === h || pathname.startsWith(`${h}/`)));
  };
  // Non-lues d'une entrée : discussions pour Messages, total pour Notifications, type du module pour Notes, Devoirs, Bulletins…
  const nombre = (entree: Entree) => {
    if (entree.href === PAGE_MESSAGES) return etat.messages;
    if (entree.href === PAGE_NOTIFICATIONS) return etat.total;
    const type = typeDeLaPage(entree.href);
    return type ? etat.parType[type] : 0;
  };

  const marque = etablissement ? (
    <Link href={accueilHref} className="flex min-w-0 items-center gap-3">
      {etablissement.logoUrl ? (
        <img src={etablissement.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-space-border bg-space-surface object-contain" />
      ) : (
        <Monogramme nom={etablissement.nom} forme="etablissement" taille="md" />
      )}
      <span className="menu-texte line-clamp-2 min-w-0 text-sm font-bold leading-tight text-ink-primary">{nomEtablissement}</span>
    </Link>
  ) : (
    <Link href={accueilHref} className="flex items-center">
      <Logo />
    </Link>
  );

  const portrait = (taille: "xs" | "sm") =>
    <Portrait user={user} role={role} nom={nomUtilisateur} taille={taille} />;

  const navigation = (
    <nav aria-label={tn("principale")} className="flex flex-col gap-5">
      {sections.map((section) => (
        <div key={section.cle}>
          <p className="eyebrow menu-texte mb-1 px-3">{tn(`sections.${section.cle}`)}</p>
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
                    // Menu réduit aux icônes : le nom de la page en info-bulle.
                    title={tn(entree.cle)}
                    className={`nav-arcade-link ${active ? "nav-arcade-link-active" : "nav-arcade-link-inactive"}`}
                  >
                    <Pastille entree={entree} nombre={nombre(entree)} />
                    <span className="menu-texte min-w-0 flex-1 truncate">{tn(entree.cle)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  // Menu en haut (ordinateur) : une entrée par section ; un clic ouvre la liste de ses pages.
  const barreHaut = (
    <nav aria-label={tn("principale")} data-guide="menu" className="flex min-w-0 flex-1 items-center gap-1">
      {sectionOuverte && <div className="fixed inset-0 z-40" onClick={() => setSectionOuverte(null)} />}
      {sections.map((section) => {
        const active = section.entrees.some((e) => estActive(e.href));
        const ouverte = sectionOuverte === section.cle;
        const nouveau = section.entrees.reduce((n, e) => n + nombre(e), 0);
        return (
          <div key={section.cle} className="relative">
            <button
              type="button"
              onClick={() => setSectionOuverte(ouverte ? null : section.cle)}
              aria-expanded={ouverte}
              aria-haspopup="menu"
              className={`relative flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-bold ${active ? "bg-sauge text-vert" : "text-ink-primary hover:bg-sauge/60"}`}
            >
              {tn(`sections.${section.cle}`)}
              <Icon name="chevron" className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${ouverte ? "-rotate-90" : "rotate-90"}`} />
              {nouveau > 0 && <PointNouveau className="absolute end-1 top-1" />}
            </button>
            {ouverte && (
              <ul role="menu" className="absolute start-0 top-full z-50 mt-2 grid w-max min-w-64 max-w-[36rem] grid-cols-1 gap-0.5 rounded-xl border border-space-border bg-space-surface p-1.5 shadow-flottante sm:grid-cols-2">
                {section.entrees.map((entree) => {
                  const actif = estActive(entree.href);
                  return (
                    <li key={entree.href} role="none">
                      <Link role="menuitem" href={entree.href} aria-current={actif ? "page" : undefined} onClick={() => setSectionOuverte(null)} className={`nav-arcade-link ${actif ? "nav-arcade-link-active" : "nav-arcade-link-inactive"}`}>
                        <Pastille entree={entree} nombre={nombre(entree)} />
                        <span className="min-w-0 flex-1 truncate">{tn(entree.cle)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );

  const compte = (
    <div className="flex flex-col gap-1">
      <button type="button" onClick={() => { setCompteOuvert(false); setMenuOuvert(false); window.dispatchEvent(new Event(EVENEMENT_GUIDE)); }} className="nav-arcade-link nav-arcade-link-inactive w-full">
        <CircleHelp className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
        {tc("revoirGuide")}
      </button>
      <Link href={PAGE_PROFIL} className="nav-arcade-link nav-arcade-link-inactive">
        <Icon name="profil" className="h-5 w-5 shrink-0" aria-hidden />
        {tc("monProfil")}
      </Link>
      <form {...deconnexion}>
        <button type="submit" className="nav-arcade-link w-full text-erreur-texte hover:bg-erreur-fond">
          <Icon name="deconnexion" className="h-5 w-5 shrink-0" aria-hidden />
          {tc("seDeconnecter")}
        </button>
      </form>
    </div>
  );

  return (
    <DockProvider>
    <div className="min-h-screen lg:flex">
      <ToastNotification />
      <GuideDemarrage userId={user.id} role={role} prenom={user.prenom?.trim() || nomUtilisateur} dejaVu={guideVu} />
      {avecMessagerie && <Dock demo={isDemo} />}
      <InstallPromptPopup />

      {/* Menu latéral (ordinateur) */}
      <aside className={`glass-nav hidden print:!hidden lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:flex-col lg:self-start lg:border-y-0 lg:border-s-0 ${enHaut ? "" : "lg:flex"} ${reduit ? "menu-reduit" : "lg:w-64"}`}>
        <div className="glass-sep-b flex min-h-16 items-center px-4 py-3">{marque}</div>
        {/* Tout le reste de la hauteur est au menu : le compte est en haut à droite de la page. */}
        <div data-guide="menu" className="flex-1 overflow-y-auto px-3 py-4">{navigation}</div>
        <div className="glass-sep-t flex items-center gap-2 px-3 py-2">
          <div className="menu-texte flex min-w-0 flex-1 flex-col gap-1">
            {etablissement && <Logo taille="sm" />}
            <LegalLinks className="text-[11px] text-ink-muted" />
          </div>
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
          <span data-guide="cloche"><Cloche /></span>
        </header>

        {/* En-tête (ordinateur) : la cloche, puis le compte — profil, langue, thème et sortie, une seule fois. */}
        <header className={`sticky top-0 z-30 hidden items-center gap-2 border-b border-space-border bg-space-bg/90 backdrop-blur print:hidden lg:flex ${enHaut ? "min-h-16 px-6" : "h-14 justify-end px-8"}`}>
          {enHaut && (
            <>
              <div className="me-2 max-w-56 shrink-0">{marque}</div>
              {barreHaut}
            </>
          )}
          {/* Disposition du menu : toujours en vue, en haut, avec les trois choix côte à côte. */}
          <div role="radiogroup" aria-label={tc("dispositionMenu")} data-guide="disposition" className={`flex shrink-0 items-center gap-0.5 rounded-full border border-vert/40 bg-space-surface p-0.5 ${attention}`}>
            {([
              ["haut", PanelTop, "menuEnHaut"],
              ["ouvert", PanelLeftOpen, "menuSurLeCote"],
              ["reduit", PanelLeftClose, "reduireMenu"],
            ] as const).map(([valeur, Icone, cle]) => (
              <button key={valeur} type="button" role="radio" aria-checked={disposition === valeur} onClick={() => changerDisposition(valeur)} title={tc(cle)} aria-label={tc(cle)} className={`flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold ${disposition === valeur ? "bg-vert text-craie" : "text-vert hover:bg-sauge"}`}>
                <Icone className={`h-4 w-4 ${valeur === "haut" ? "" : "rtl:-scale-x-100"}`} strokeWidth={1.75} aria-hidden />
                <span className="hidden 2xl:inline">{tc(`disposition.${valeur}`)}</span>
              </button>
            ))}
          </div>
          <span data-guide="cloche"><Cloche /></span>
          <div className="relative">
            <button
              type="button"
              onClick={() => setCompteOuvert((o) => !o)}
              data-guide="compte"
              className="flex h-10 items-center gap-2 rounded-full border border-space-border bg-space-surface py-1 pe-3 ps-1 text-sm font-bold text-ink-primary hover:bg-sauge/60"
              aria-label={tc("menuUtilisateur")}
              aria-haspopup="menu"
              aria-expanded={compteOuvert}
            >
              {portrait("sm")}
              <span className="max-w-40 truncate">{nomUtilisateur}</span>
              <Icon name="chevron" className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${compteOuvert ? "-rotate-90" : "rotate-90"}`} />
            </button>
            {compteOuvert && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setCompteOuvert(false)} />
                <div className="absolute end-0 top-full z-50 mt-2 w-64 rounded-xl border border-space-border bg-space-surface p-1.5 shadow-flottante">
                  <div className="flex items-center justify-between gap-2 border-b border-space-border px-2 pb-2 pt-1">
                    <SelecteurLangue />
                    <div className="flex items-center gap-2">
                      {avecTheme && <ThemeToggle sombre={sombre} onBasculer={basculerTheme} />}
                      <InstallAppButton compact />
                    </div>
                  </div>
                  <div className="pt-1.5">{compte}</div>
                </div>
              </>
            )}
          </div>
        </header>

        {/* id ciblé par la lecture à voix haute (components/espace/outils-accessibilite.tsx)
            pour ne lire que le contenu de la page, sans le menu ni les widgets flottants. */}
        <main id="contenu-principal" className="flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:py-8">
          <BandeauPrioritaire />
          {/* Haut du tableau de bord : messages non lus et personnes connectées. */}
          {avecMessagerie && pathname === accueilHref && <BlocMessagesAccueil />}
          <PageTransition>{children}</PageTransition>
        </main>

        {/* Barre du bas (téléphone) : les pages de tous les jours, et « Plus » pour le reste. */}
        <nav
          aria-label={tn("barre")}
          data-guide="menu"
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
                <span className={`pastille-barre relative flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-sauge" : ""}`}>
                  <IconeModule icone={entree.icone} className={active ? "" : "icon-mute"} />
                  {/* Chiffre sur Messages ; simple point orange sur les autres entrées qui ont du nouveau. */}
                  {entree.href === PAGE_MESSAGES ? (
                    <Compteur nombre={nombre(entree)} libelle={tnotif("messagesNonLus", { nombre: nombre(entree) })} className="absolute -top-1.5 end-0" />
                  ) : (
                    nombre(entree) > 0 && <PointNouveau className="absolute end-2 top-0" />
                  )}
                </span>
                <span className="max-w-full truncate">{tn(entree.cle)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMenuOuvert(true)}
            aria-expanded={menuOuvert}
            data-guide="compte"
            className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight text-ink-secondary"
          >
            <span className="flex h-7 w-12 items-center justify-center">
              <Icon name="menu" className="h-5 w-5" aria-hidden />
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
                  <Icon name="fermer" className="h-5 w-5" aria-hidden />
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
    </DockProvider>
  );
}
