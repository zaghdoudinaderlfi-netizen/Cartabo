import { NextResponse } from "next/server";
import { estProfOuCollegue } from "@/lib/acces-prof";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  estNomPageValide,
  obtenirPageTraitee,
  injecterContexteEleve,
  injecterWidgetDepot,
  injecterMessageDelaiDepasse,
  injecterScriptProgression,
  injecterBlocageCollage,
  injecterMentionDroits,
  collageAutorise,
  injecterWidgetAccessibilite,
  injecterBasculeThemeCours,
  injecterBoutonAccueil,
  injecterBoutonPdf,
  injecterWidgetFeedback,
  injecterWidgetTuteurIA,
  injecterSignalActiviteSession,
  injecterBattementPresence,
  injecterConfortLecture,
  injecterWidgetLectureVoixHaute,
  injecterCalculatrice,
  injecterDictee,
  injecterConsignesDecoupees,
} from "@/lib/cours-interactif";
import { listerCamaradesClasse } from "@/lib/comptes-rendus";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { obtenirFeedbackEleve } from "@/lib/cours-feedback";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ fichier: string }> }
) {
  const { fichier } = await params;

  if (!estNomPageValide(fichier)) {
    return new NextResponse("Page introuvable.", { status: 404 });
  }

  const [session, cours] = await Promise.all([
    auth(),
    prisma.cours.findFirst({
      where: { pageInteractive: fichier },
      select: {
        id: true,
        correctionVisible: true,
        collageAutorise: true,
        depotActive: true,
        dateLimiteDepot: true,
        publie: true,
        visibleEleves: true,
        estPublic: true,
        niveau: true,
      },
    }),
  ]);

  // Le fichier doit correspondre à un cours en base : un fichier orphelin
  // (jamais rattaché, ou dérattaché) n'est plus servable, même par son nom.
  if (!cours) {
    return new NextResponse("Page introuvable.", { status: 404 });
  }

  const estProf = estProfOuCollegue(session?.user?.role);

  let utilisateur: {
    nom: string;
    prenom: string | null;
    classeId: string | null;
    classe: { niveau: string } | null;
    confortPoliceAdaptee: boolean;
    confortInterlignage: boolean;
    confortFondTeinte: boolean;
    confortAnimationsReduites: boolean;
    // Aménagement PAP (donnée sensible, voir prisma/schema.prisma).
    consignesDecoupees: boolean;
  } | null = null;
  if (session?.user?.id && session.user.role === "ELEVE") {
    utilisateur = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        nom: true,
        prenom: true,
        classeId: true,
        classe: { select: { niveau: true } },
        confortPoliceAdaptee: true,
        confortInterlignage: true,
        confortFondTeinte: true,
        confortAnimationsReduites: true,
        consignesDecoupees: true,
      },
    });
  }

  // Autorisation d'accès au cours lui-même — distincte de l'autorisation des
  // corrections gérée plus bas. Un cours public (`estPublic`) est ouvert à
  // tous ; sinon il faut être prof, ou élève dont la classe correspond au
  // niveau d'un cours publié et visible côté élève.
  const accesAutorise =
    estProf ||
    cours.estPublic === true ||
    (cours.publie === true &&
      cours.visibleEleves === true &&
      utilisateur?.classe?.niveau === cours.niveau);

  if (!accesAutorise) {
    if (!session?.user) {
      return NextResponse.redirect(new URL("/connexion", request.url));
    }
    return new NextResponse("Accès refusé.", { status: 403 });
  }

  // Le prof voit toujours les corrections ; l'élève seulement quand le
  // toggle du dashboard est activé pour ce cours.
  const corrigeAutorise = estProf || cours.correctionVisible === true;

  let resultat: string;
  try {
    resultat = await obtenirPageTraitee(fichier, corrigeAutorise);
  } catch {
    return new NextResponse("Page introuvable.", { status: 404 });
  }

  // Élève connecté et rattaché à une classe : le widget de dépôt peut
  // utiliser son identité et chercher ses camarades au lieu d'une saisie
  // libre — voir le contexte injecté et le widget dans contenu/cours/*.html.
  if (session?.user?.id && utilisateur?.classeId) {
    const camarades = await listerCamaradesClasse(session.user.id);
    resultat = injecterContexteEleve(resultat, {
      moi: { id: session.user.id, nom: formaterNomComplet(utilisateur) },
      camarades: camarades.map((c) => ({ id: c.id, nom: formaterNomComplet(c) })),
    });
  }

  if (cours.depotActive) {
    const delaiDepasse = cours.dateLimiteDepot !== null && new Date() > cours.dateLimiteDepot;
    resultat = delaiDepasse
      ? injecterMessageDelaiDepasse(resultat)
      : injecterWidgetDepot(resultat, cours.id);
  }

  // Élève connecté : restaure le code sauvegardé dans les cellules
  // d'exercice, et câble la sauvegarde automatique des saisies suivantes.
  // S'applique à toutes les pages sans distinction — sans effet si la page
  // ne contient aucune cellule d'exercice.
  if (session?.user?.id && session.user.role === "ELEVE") {
    const progressions = await prisma.progressionExercice.findMany({
      where: { eleveId: session.user.id, coursId: cours.id },
      select: { exerciceId: true, codeSauvegarde: true },
    });
    const sauvegardes = Object.fromEntries(
      progressions.map((p) => [p.exerciceId, p.codeSauvegarde])
    );
    resultat = injecterScriptProgression(resultat, cours.id, sauvegardes);
  }

  // Feedback rapide en fin de cours — même principe, toutes les pages, aucun
  // réglage prof (le widget s'efface lui-même côté client si aucun élève
  // n'est connecté, voir injecterWidgetFeedback).
  const avisExistant =
    session?.user?.id && session.user.role === "ELEVE"
      ? ((await obtenirFeedbackEleve(session.user.id, cours.id))?.avis ?? null)
      : null;
  resultat = injecterWidgetFeedback(resultat, cours.id, avisExistant);

  // Tuteur IA (bouton "coup de pouce" par exercice) — même principe, toutes
  // les pages, aucun réglage prof (s'efface lui-même côté client si aucun
  // élève n'est connecté, voir injecterWidgetTuteurIA).
  resultat = injecterWidgetTuteurIA(resultat, cours.id);

  // PC partagé : signale l'activité de l'élève pour ne pas le déconnecter en
  // plein cours (voir injecterSignalActiviteSession).
  if (session?.user?.role === "ELEVE" && session.user.appareil === "PARTAGE") {
    resultat = injecterSignalActiviteSession(resultat);
  }

  // Temps d'écran des statistiques d'investissement (voir injecterBattementPresence).
  if (session?.user?.role === "ELEVE" && !session.user.isDemo) {
    resultat = injecterBattementPresence(resultat);
  }

  // Frein pédagogique contre le copier-coller dans les zones de code —
  // s'applique à toutes les pages élève, sans toggle prof. Le prof lui-même
  // (vue élève, projection en classe) n'y est pas soumis : il n'a pas besoin
  // qu'on l'empêche de coller son propre code de démonstration.
  if (!estProf && !collageAutorise(cours)) {
    resultat = injecterBlocageCollage(resultat);
  }

  resultat = injecterMentionDroits(resultat);

  // Widget d'accessibilité (zoom, contraste élevé) — même principe, toutes
  // les pages, aucun réglage prof.
  resultat = injecterWidgetAccessibilite(resultat);

  // Interrupteur jour/nuit animé (même widget que la nav du site) — toutes
  // les pages, remplace l'ancien bouton codé à la main dans chaque fichier.
  resultat = injecterBasculeThemeCours(resultat);

  // Bouton « Accueil » : seule sortie de la page dans l'application installée
  // sur téléphone (voir injecterBoutonAccueil). "/" renvoie un visiteur
  // connecté vers son tableau de bord.
  resultat = injecterBoutonAccueil(
    resultat,
    estProf ? "/prof" : session?.user?.role === "ELEVE" ? "/eleve" : "/"
  );

  // Bouton « PDF » : avec les corrections si le corrigé est activé, sinon
  // la page seule (voir injecterBoutonPdf).
  resultat = injecterBoutonPdf(resultat, cours.id);

  // Lecture à voix haute (SpeechSynthesis du navigateur) — même principe,
  // toutes les pages, aucun réglage prof.
  resultat = injecterWidgetLectureVoixHaute(resultat);

  // Calculatrice flottante — même principe, toutes les pages, aucun réglage
  // prof.
  resultat = injecterCalculatrice(resultat);

  // Dictée vocale des réponses rédigées — toutes les pages, aucun réglage
  // prof (sans effet s'il n'y a pas de zone de texte libre).
  resultat = injecterDictee(resultat);

  // Confort de lecture (police adaptée, interlignage, fond teinté,
  // animations réduites) : réglages liés au compte élève, appliqués
  // automatiquement sans qu'il ait à les réactiver à chaque cours.
  if (utilisateur) {
    resultat = injecterConfortLecture(resultat, {
      confortPoliceAdaptee: utilisateur.confortPoliceAdaptee,
      confortInterlignage: utilisateur.confortInterlignage,
      confortFondTeinte: utilisateur.confortFondTeinte,
      confortAnimationsReduites: utilisateur.confortAnimationsReduites,
    });
  }

  // Aménagement PAP "consignes découpées" — donnée sensible, jamais
  // appliqué par défaut : seulement si actif pour CET élève (voir
  // prisma/schema.prisma). Invisible pour tout autre élève sur le même cours.
  if (utilisateur?.consignesDecoupees) {
    resultat = injecterConsignesDecoupees(resultat);
  }

  return new NextResponse(resultat, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
