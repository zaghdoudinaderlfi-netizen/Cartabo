// Registre central des outils du studio. La palette, l'aperçu, le lecteur de
// l'élève et la correction lisent tout ici. Ajouter un outil : créer son
// dossier, puis l'inscrire dans DEFINITIONS (et dans composants.ts pour ses
// composants). Rien d'autre à toucher : voir docs/studio/AJOUTER-UN-OUTIL.md.
import type { BlocCours, ContenuCours } from "../types";
import { outilActif } from "../types";
import type { DefinitionBloc, MetaBloc } from "./types";
import * as titre from "./titre/schema";
import { meta as metaTitre } from "./titre/meta";
import * as texte from "./texte/schema";
import { meta as metaTexte } from "./texte/meta";
import * as separateur from "./separateur/schema";
import { meta as metaSeparateur } from "./separateur/meta";

export const DEFINITIONS: DefinitionBloc<never>[] = [
  { meta: metaTitre, schema: titre.schema, defaut: titre.defaut },
  { meta: metaTexte, schema: texte.schema, defaut: texte.defaut },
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
