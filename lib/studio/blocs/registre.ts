// Registre central des outils du studio. La palette, l'aperçu, le lecteur de
// l'élève et la correction lisent tout ici. Ajouter un outil : créer son
// dossier, puis l'inscrire dans DEFINITIONS (et dans composants.ts pour ses
// composants). Rien d'autre à toucher : voir docs/studio/AJOUTER-UN-OUTIL.md.
import type { BlocCours, ContenuCours } from "../types";
import { outilActif } from "../types";
import type { Correction, DefinitionBloc, MetaBloc } from "./types";
import * as titre from "./titre/schema";
import { meta as metaTitre } from "./titre/meta";
import * as texte from "./texte/schema";
import { meta as metaTexte } from "./texte/meta";
import * as encadre from "./encadre/schema";
import { meta as metaEncadre } from "./encadre/meta";
import * as separateur from "./separateur/schema";
import { meta as metaSeparateur } from "./separateur/meta";
import * as image from "./image/schema";
import { meta as metaImage } from "./image/meta";
import * as video from "./video/schema";
import { meta as metaVideo } from "./video/meta";
import * as qcm from "./qcm/schema";
import { grade as gradeQcm } from "./qcm/grade";
import { meta as metaQcm } from "./qcm/meta";
import * as trous from "./trous/schema";
import { grade as gradeTrous } from "./trous/grade";
import { meta as metaTrous } from "./trous/meta";
import * as vraiFaux from "./vrai-faux/schema";
import { grade as gradeVraiFaux } from "./vrai-faux/grade";
import { meta as metaVraiFaux } from "./vrai-faux/meta";
import * as association from "./association/schema";
import { grade as gradeAssociation } from "./association/grade";
import { meta as metaAssociation } from "./association/meta";
import * as ordre from "./ordre/schema";
import { grade as gradeOrdre } from "./ordre/grade";
import { meta as metaOrdre } from "./ordre/meta";
import * as imageLegendee from "./image-legendee/schema";
import { grade as gradeImageLegendee } from "./image-legendee/grade";
import { meta as metaImageLegendee } from "./image-legendee/meta";
import * as minuteur from "./minuteur/schema";
import { meta as metaMinuteur } from "./minuteur/meta";
import * as reponseLibre from "./reponse-libre/schema";
import { meta as metaReponseLibre } from "./reponse-libre/meta";
import * as depot from "./depot/schema";
import { meta as metaDepot } from "./depot/meta";
import * as document from "./document/schema";
import { grade as gradeDocument } from "./document/grade";
import { meta as metaDocument } from "./document/meta";
import * as python from "./python/schema";
import { grade as gradePython } from "./python/grade";
import { meta as metaPython } from "./python/meta";
import * as html from "./html/schema";
import { grade as gradeHtml } from "./html/grade";
import { meta as metaHtml } from "./html/meta";
import * as lien from "./lien/schema";
import * as bibliotheque from "./bibliotheque/schema";
import { meta as metaBibliotheque } from "./bibliotheque/meta";
import { meta as metaLien } from "./lien/meta";

export const DEFINITIONS: DefinitionBloc<never>[] = [
  { meta: metaTitre, schema: titre.schema, defaut: titre.defaut },
  { meta: metaTexte, schema: texte.schema, defaut: texte.defaut },
  { meta: metaEncadre, schema: encadre.schema, defaut: encadre.defaut },
  { meta: metaImage, schema: image.schema, defaut: image.defaut, verifier: image.verifier, medias: image.medias },
  { meta: metaVideo, schema: video.schema, defaut: video.defaut, verifier: video.verifier, medias: video.medias },
  { meta: metaQcm, schema: qcm.schema, defaut: qcm.defaut, schemaReponse: qcm.schemaReponse, grade: gradeQcm, verifier: qcm.verifier, masquer: qcm.masquer },
  { meta: metaTrous, schema: trous.schema, defaut: trous.defaut, schemaReponse: trous.schemaReponse, grade: gradeTrous, verifier: trous.verifier, masquer: trous.masquer },
  { meta: metaVraiFaux, schema: vraiFaux.schema, defaut: vraiFaux.defaut, schemaReponse: vraiFaux.schemaReponse, grade: gradeVraiFaux, verifier: vraiFaux.verifier, masquer: vraiFaux.masquer },
  { meta: metaAssociation, schema: association.schema, defaut: association.defaut, schemaReponse: association.schemaReponse, grade: gradeAssociation, verifier: association.verifier, masquer: association.masquer },
  { meta: metaOrdre, schema: ordre.schema, defaut: ordre.defaut, schemaReponse: ordre.schemaReponse, grade: gradeOrdre, verifier: ordre.verifier, masquer: ordre.masquer },
  { meta: metaImageLegendee, schema: imageLegendee.schema, defaut: imageLegendee.defaut, schemaReponse: imageLegendee.schemaReponse, grade: gradeImageLegendee, verifier: imageLegendee.verifier, masquer: imageLegendee.masquer, medias: imageLegendee.medias },
  { meta: metaReponseLibre, schema: reponseLibre.schema, defaut: reponseLibre.defaut, schemaReponse: reponseLibre.schemaReponse, verifier: reponseLibre.verifier },
  { meta: metaDepot, schema: depot.schema, defaut: depot.defaut, schemaReponse: depot.schemaReponse, verifier: depot.verifier },
  { meta: metaDocument, schema: document.schema, defaut: document.defaut, schemaReponse: document.schemaReponse, grade: gradeDocument, verifier: document.verifier, masquer: document.masquer, medias: document.medias },
  { meta: metaLien, schema: lien.schema, defaut: lien.defaut, verifier: lien.verifier },
  { meta: metaBibliotheque, schema: bibliotheque.schema, defaut: bibliotheque.defaut, schemaReponse: bibliotheque.schemaReponse, verifier: bibliotheque.verifier },
  { meta: metaPython, schema: python.schema, defaut: python.defaut, schemaReponse: python.schemaReponse, grade: gradePython, verifier: python.verifier },
  { meta: metaHtml, schema: html.schema, defaut: html.defaut, schemaReponse: html.schemaReponse, grade: gradeHtml, verifier: html.verifier, medias: html.medias },
  { meta: metaMinuteur, schema: minuteur.schema, defaut: minuteur.defaut },
  { meta: metaSeparateur, schema: separateur.schema, defaut: separateur.defaut },
] as unknown as DefinitionBloc<never>[];

const PAR_TYPE = new Map(DEFINITIONS.map((d) => [d.meta.type, d]));

export function definition(type: string): DefinitionBloc<Record<string, unknown>> | undefined {
  return PAR_TYPE.get(type) as DefinitionBloc<Record<string, unknown>> | undefined;
}

/** Outils proposés dans un cours : activés par l'établissement, et pour sa matière s'ils sont propres à une matière. */
export function outilsProposes(outilsEtablissement: unknown, codeMatiere: string): MetaBloc[] {
  return DEFINITIONS.map((d) => d.meta).filter(
    (m) => outilActif(outilsEtablissement, m.type, m.actifParDefaut) && (m.matieres === "toutes" || m.matieres.includes(codeMatiere))
  );
}

/** Un bloc tout juste ajouté, avec ses réglages de départ. */
export function nouveauBloc(type: string, id: string): BlocCours | null {
  const d = definition(type);
  return d ? { id, type, version: d.meta.version, props: d.defaut() } : null;
}

export type ErreurContenu = { blocId: string; type: string; raison: "typeInconnu" | "reglagesInvalides" };

/** Chaque bloc a un type connu et des réglages valides selon le schéma de son outil. */
export function validerContenu(contenu: ContenuCours): { ok: true; contenu: ContenuCours } | { ok: false; erreur: ErreurContenu } {
  const valides: BlocCours[] = [];
  for (const bloc of contenu) {
    const d = definition(bloc.type);
    if (!d) return { ok: false, erreur: { blocId: bloc.id, type: bloc.type, raison: "typeInconnu" } };
    const lecture = d.schema.safeParse(bloc.props);
    if (!lecture.success) return { ok: false, erreur: { blocId: bloc.id, type: bloc.type, raison: "reglagesInvalides" } };
    valides.push({ ...bloc, props: lecture.data as Record<string, unknown> });
  }
  return { ok: true, contenu: valides };
}

export type ProblemePublication = { blocId: string; type: string; cle: string; raison: string };

/** Le premier bloc incomplet (image sans texte alternatif, QCM sans bonne réponse…), ou null. */
export function problemeDePublication(contenu: ContenuCours): ProblemePublication | null {
  for (const bloc of contenu) {
    const d = definition(bloc.type);
    const raison = d?.verifier?.(bloc.props);
    if (d && raison) return { blocId: bloc.id, type: bloc.type, cle: d.meta.cle, raison };
  }
  return null;
}

/** Le contenu tel que l'élève le reçoit avant correction : sans les bonnes réponses. */
export function pourEleve(contenu: ContenuCours): ContenuCours {
  return contenu.map((bloc) => {
    const masquer = definition(bloc.type)?.masquer;
    return masquer ? { ...bloc, props: masquer(bloc.props) } : bloc;
  });
}

/** Le bloc attend-il une réponse de l'élève ? */
export const attendUneReponse = (type: string) => !!definition(type)?.schemaReponse;

/** Correction automatique d'une réponse ; null si l'outil ne se corrige pas seul, ou si la réponse est mal formée. */
export function corriger(bloc: BlocCours, reponse: unknown): Correction | null {
  const d = definition(bloc.type);
  if (!d?.grade || !d.schemaReponse) return null;
  const lecture = d.schemaReponse.safeParse(reponse);
  return lecture.success ? d.grade(bloc.props, lecture.data) : null;
}

/** Les fichiers du stockage utilisés par le contenu (sans doublons). */
export function mediasDuContenu(contenu: ContenuCours): string[] {
  return [...new Set(contenu.flatMap((bloc) => definition(bloc.type)?.medias?.(bloc.props) ?? []))];
}
