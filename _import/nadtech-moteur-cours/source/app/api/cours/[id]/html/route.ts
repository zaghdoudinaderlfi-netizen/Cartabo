import { NextRequest, NextResponse } from "next/server";
import { estProfOuCollegue } from "@/lib/acces-prof";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { obtenirCoursParId } from "@/lib/cours";
import { cheminCoursSimpleDepuisUrl } from "@/lib/cours-simple";
import { supabaseAdmin, BUCKET_COURS_SIMPLE } from "@/lib/supabase";
import {
  activerCorrections,
  retirerCorrections,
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
  injecterConfortLecture,
  injecterWidgetLectureVoixHaute,
  injecterCalculatrice,
  injecterDictee,
  injecterConsignesDecoupees,
} from "@/lib/cours-interactif";
import { obtenirFeedbackEleve } from "@/lib/cours-feedback";
import { listerCamaradesClasse } from "@/lib/comptes-rendus";
import { formaterNomComplet } from "@/lib/utilisateurs";

/**
 * Sert le fichier HTML d'un cours "mode simplifié" en le retéléchargeant
 * depuis Supabase Storage et en le renvoyant avec un Content-Type explicite.
 * Nécessaire car l'URL publique Supabase force `Content-Type: text/plain`
 * et une CSP `sandbox` sur les objets HTML (protection anti-XSS côté
 * Storage), ce qui fait que le navigateur affiche le code source au lieu
 * d'afficher la page dans l'iframe élève.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const cours = await obtenirCoursParId(id);
  if (!cours || cours.typeSimple !== "HTML" || !cours.fichierUrl) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const session = cours.estPublic ? null : await auth();

  if (!cours.estPublic && !session?.user) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }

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

  if (session && !estProfOuCollegue(session.user.role)) {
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

    const accesAutorise = cours.publie && utilisateur?.classe?.niveau === cours.niveau;

    if (!accesAutorise) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }
  }

  const chemin = cheminCoursSimpleDepuisUrl(cours.fichierUrl);
  if (!chemin) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const { data, error } = await supabaseAdmin.storage.from(BUCKET_COURS_SIMPLE).download(chemin);
  if (error || !data) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const html = await data.text();

  // Le prof voit toujours les corrections ; l'élève seulement quand le
  // toggle du dashboard est activé pour ce cours — décidé côté serveur,
  // jamais depuis le paramètre `?corrige=1` de l'URL (voir CoursContenu),
  // qui n'est qu'un raccourci d'affichage, pas une autorisation.
  const estProf = estProfOuCollegue(session?.user?.role);
  const corrigeAutorise = estProf || cours.correctionVisible === true;
  let resultat = corrigeAutorise ? activerCorrections(html) : retirerCorrections(html);

  // Élève connecté et rattaché à une classe : le widget de dépôt peut
  // utiliser son identité et chercher ses camarades au lieu d'une saisie
  // libre — même logique que app/cours/[fichier]/route.ts.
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
  // ne contient aucune cellule d'exercice (même logique que
  // app/cours/[fichier]/route.ts).
  if (session?.user?.id && !estProfOuCollegue(session.user.role)) {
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
  // n'est connecté).
  const avisExistant =
    session?.user?.id && !estProfOuCollegue(session.user.role)
      ? ((await obtenirFeedbackEleve(session.user.id, cours.id))?.avis ?? null)
      : null;
  resultat = injecterWidgetFeedback(resultat, cours.id, avisExistant);

  // Tuteur IA (bouton "coup de pouce" par exercice) — même principe, toutes
  // les pages, aucun réglage prof (même logique que
  // app/cours/[fichier]/route.ts).
  resultat = injecterWidgetTuteurIA(resultat, cours.id);

  // PC partagé : signale l'activité de l'élève pour ne pas le déconnecter en
  // plein cours (voir injecterSignalActiviteSession).
  if (session?.user?.role === "ELEVE" && session.user.appareil === "PARTAGE") {
    resultat = injecterSignalActiviteSession(resultat);
  }

  // Frein pédagogique contre le copier-coller dans les zones de code —
  // s'applique à toutes les pages élève, sans toggle prof. Le prof lui-même
  // (vue élève, projection en classe) n'y est pas soumis.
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

  // Bouton « Accueil » quand la page est ouverte seule (retiré dans l'iframe
  // de la page du cours) — même logique que app/cours/[fichier]/route.ts.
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
