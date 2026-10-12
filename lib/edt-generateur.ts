// Générateur d'emploi du temps — calcul pur (aucune dépendance serveur), testé
// par tests/edt-generateur.test.ts.
//
// À partir du cadre de la semaine, des heures hebdomadaires de chaque cours,
// des indisponibilités des enseignants et des cours déjà placés (intouchables),
// il propose une place pour chaque séance restante.
//
// Jamais enfreint : une classe ou un enseignant n'a qu'un cours à la fois ; un
// cours tient dans les heures ouvertes, sans enjamber la pause ; un enseignant
// n'a pas cours quand il est indisponible ; une classe ne dépasse pas son
// maximum d'heures par jour.
// Recherché : pas de trou dans la demi-journée d'une classe, une matière
// répartie sur plusieurs jours, des journées équilibrées, des cours le matin et
// en début de demi-journée, peu de trous pour les enseignants.
//
// C'est une heuristique (plusieurs constructions gloutonnes, réparation par
// déplacement, puis amélioration) : elle ne promet pas le meilleur emploi du
// temps possible, et dit ce qu'elle n'a pas pu placer et pourquoi. Le résultat
// ne dépend que des données et de la graine : la même graine redonne la même
// proposition, ce qui permet de l'afficher puis de l'appliquer telle quelle.

import { DUREES_EDT, HEURE_DEBUT_MIN, HEURE_FIN_MAX, JOURS_EDT, type Creneau } from "./edt-regles";

export type CadreEdt = {
  /** Jours de classe (1 = lundi … 6 = samedi). */
  jours: number[];
  /** Première heure de cours et heure de fin de la journée. */
  debut: number;
  fin: number;
  /** Pause de midi : aucun cours de `pauseDebut` à `pauseFin`. Égales : journée continue, `pauseDebut` marque midi. */
  pauseDebut: number;
  pauseFin: number;
  /** Jours sans cours l'après-midi (à partir de `pauseDebut`). */
  apresMidisLibres: number[];
  /** Maximum d'heures de cours par jour pour une classe. */
  maxParJour: number;
};

export const CADRE_PAR_DEFAUT: CadreEdt = { jours: [1, 2, 3, 4, 5, 6], debut: 8, fin: 18, pauseDebut: 12, pauseFin: 14, apresMidisLibres: [6], maxParJour: 8 };
export const HEURES_HEBDO_MAX = 20;
export const SEANCE_MAX = DUREES_EDT[DUREES_EDT.length - 1];

export type ErreurCadre = "joursVides" | "horairesInvalides" | "pauseInvalide" | "maxInvalide";

const entier = (valeur: unknown): number | null => (typeof valeur === "string" && /^\d{1,2}$/.test(valeur) ? Number(valeur) : null);
const joursValides = (valeurs: unknown[]) => [...new Set(valeurs.map(entier).filter((j): j is number => j !== null && (JOURS_EDT as readonly number[]).includes(j)))].sort((a, b) => a - b);

/** Le cadre de la semaine d'un formulaire. */
export function lireCadre(champs: { jours: unknown[]; debut: unknown; fin: unknown; pauseDebut: unknown; pauseFin: unknown; apresMidisLibres: unknown[]; maxParJour: unknown }): ({ ok: true } & CadreEdt) | { ok: false; erreur: ErreurCadre } {
  const refus = (erreur: ErreurCadre) => ({ ok: false as const, erreur });
  const jours = joursValides(champs.jours);
  if (jours.length === 0) return refus("joursVides");
  const [debut, fin, pauseDebut, pauseFin, maxParJour] = [champs.debut, champs.fin, champs.pauseDebut, champs.pauseFin, champs.maxParJour].map(entier);
  if (debut === null || fin === null || debut < HEURE_DEBUT_MIN || fin > HEURE_FIN_MAX || debut >= fin) return refus("horairesInvalides");
  if (pauseDebut === null || pauseFin === null || pauseDebut > pauseFin || pauseDebut <= debut || pauseFin >= fin) return refus("pauseInvalide");
  if (maxParJour === null || maxParJour < 1 || maxParJour > HEURE_FIN_MAX - HEURE_DEBUT_MIN) return refus("maxInvalide");
  return { ok: true, jours, debut, fin, pauseDebut, pauseFin, apresMidisLibres: joursValides(champs.apresMidisLibres).filter((j) => jours.includes(j)), maxParJour };
}

/** Heures hebdomadaires et durée de séance d'un cours, lues d'un formulaire ; nul si la saisie est invalide. */
export function lireVolume(heures: unknown, seance: unknown): { heures: number; seance: number } | null {
  const h = heures === "" || heures === null || heures === undefined ? 0 : entier(heures);
  const s = entier(seance);
  if (h === null || h > HEURES_HEBDO_MAX || s === null || s < 1 || s > SEANCE_MAX) return null;
  return { heures: h, seance: s };
}

/** Graine d'une proposition, lue de l'adresse ou d'un formulaire : un entier de 1 à 99 999, 1 par défaut. */
export function lireGraine(valeur: unknown): number {
  return typeof valeur === "string" && /^[1-9]\d{0,4}$/.test(valeur) ? Number(valeur) : 1;
}

/** « refaire » remplace les cours déjà générés ; tout le reste complète l'emploi du temps. */
export function lireMode(valeur: unknown): "completer" | "refaire" {
  return valeur === "refaire" ? "refaire" : "completer";
}

/** Les heures de début possibles d'un jour : dans la journée, hors de la pause, et le matin seulement si l'après-midi est libre. */
export function heuresOuvertes(cadre: CadreEdt, jour: number): number[] {
  if (!cadre.jours.includes(jour)) return [];
  const heures: number[] = [];
  for (let h = cadre.debut; h < cadre.fin; h++) {
    if (h >= cadre.pauseDebut && h < cadre.pauseFin) continue;
    if (h >= cadre.pauseDebut && cadre.apresMidisLibres.includes(jour)) continue;
    heures.push(h);
  }
  return heures;
}

/** Les séances d'un cours : ses heures découpées en séances de la durée voulue, le reste en une séance plus courte. */
export function decouper(heures: number, seance: number): number[] {
  const durees: number[] = [];
  for (let reste = heures; reste > 0; reste -= seance) durees.push(Math.min(seance, reste));
  return durees;
}

export type CoursAPlacer = { id: string; classeId: string; enseignantId: string; matiereId: string; heures: number; seance: number };
export type CoursFixe = Creneau & { enseignementId: string };
export type Indisponibilite = { enseignantId: string; jour: number; heure: number };
export type Probleme = { cours: CoursAPlacer[]; fixes: CoursFixe[]; indisponibilites: Indisponibilite[]; cadre: CadreEdt };

export type Placement = Creneau & { enseignementId: string };
export type RaisonNonPlace = "enseignantIndisponible" | "classeComplete" | "enseignantComplet" | "pasDeCreneauCommun";
export type NonPlace = { enseignementId: string; duree: number; raison: RaisonNonPlace };
export type Proposition = {
  places: Placement[];
  nonPlaces: NonPlace[];
  /** Heures restant à placer avant le calcul, et heures placées par la proposition. */
  heuresAPlacer: number;
  heuresPlacees: number;
  /** Heures creuses à l'intérieur d'une demi-journée, cours déjà placés compris. */
  trousClasses: number;
  trousEnseignants: number;
};

/** Ce qui rend la demande impossible avant même de chercher : plus d'heures que de place. */
export type Alerte = { type: "classe" | "enseignant"; id: string; heures: number; capacite: number };

const CASES = 7 * 24;
const caseDe = (jour: number, heure: number) => jour * 24 + heure;
const FIXE = -1;
const INDISPONIBLE = -2;

/** Générateur pseudo-aléatoire à graine (mulberry32) : le calcul est reproductible. */
function hasard(graine: number) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Les demi-journées d'un jour : suites d'heures ouvertes qui se touchent. */
function blocsDuJour(ouvertes: number[]): number[][] {
  const blocs: number[][] = [];
  for (const h of ouvertes) {
    const dernier = blocs.at(-1);
    if (dernier && dernier.at(-1) === h - 1) dernier.push(h);
    else blocs.push([h]);
  }
  return blocs;
}

/** Heures hebdomadaires restant à placer pour chaque cours, une fois retirées celles déjà dans l'emploi du temps. */
function restes(probleme: Probleme): Map<string, number> {
  const dejaPlacees = new Map<string, number>();
  for (const f of probleme.fixes) dejaPlacees.set(f.enseignementId, (dejaPlacees.get(f.enseignementId) ?? 0) + f.duree);
  return new Map(probleme.cours.map((c) => [c.id, Math.max(0, c.heures - (dejaPlacees.get(c.id) ?? 0))]));
}

/** Classes et enseignants à qui l'on demande plus d'heures que la semaine n'en offre. */
export function diagnostiquer(probleme: Probleme): Alerte[] {
  const { cadre } = probleme;
  const ouvertes = JOURS_EDT.map((j) => heuresOuvertes(cadre, j));
  const capaciteClasse = ouvertes.reduce((somme, heures) => somme + Math.min(heures.length, cadre.maxParJour), 0);
  const totalOuvert = ouvertes.reduce((somme, heures) => somme + heures.length, 0);
  const ouverte = new Set(JOURS_EDT.flatMap((j, i) => ouvertes[i].map((h) => caseDe(j, h))));

  const parClasse = new Map<string, number>();
  const parEnseignant = new Map<string, number>();
  for (const c of probleme.cours) {
    parClasse.set(c.classeId, (parClasse.get(c.classeId) ?? 0) + c.heures);
    parEnseignant.set(c.enseignantId, (parEnseignant.get(c.enseignantId) ?? 0) + c.heures);
  }
  const indisponibles = new Map<string, Set<number>>();
  for (const i of probleme.indisponibilites) {
    if (!ouverte.has(caseDe(i.jour, i.heure))) continue;
    if (!indisponibles.has(i.enseignantId)) indisponibles.set(i.enseignantId, new Set());
    indisponibles.get(i.enseignantId)!.add(caseDe(i.jour, i.heure));
  }

  const alertes: Alerte[] = [];
  for (const [id, heures] of parClasse) if (heures > capaciteClasse) alertes.push({ type: "classe", id, heures, capacite: capaciteClasse });
  for (const [id, heures] of parEnseignant) {
    const capacite = totalOuvert - (indisponibles.get(id)?.size ?? 0);
    if (heures > capacite) alertes.push({ type: "enseignant", id, heures, capacite });
  }
  return alertes;
}

type Seance = { cours: CoursAPlacer; duree: number };
type Pose = { jour: number; heure: number };

/** Une construction en cours : qui est pris à quelle heure, et où est posée chaque séance. */
class Grille {
  readonly classes = new Map<string, Int32Array>();
  readonly enseignants = new Map<string, Int32Array>();
  readonly poses: (Pose | null)[];
  private readonly chargeClasse = new Map<string, Int32Array>();
  private readonly ouvertes: number[][];
  private readonly blocs: number[][][];
  private readonly ouverte = new Uint8Array(CASES);
  /** Rang de l'heure dans sa demi-journée, et 1 si c'est l'après-midi. */
  private readonly rang = new Int32Array(CASES);
  private readonly apresMidi = new Uint8Array(CASES);

  constructor(private readonly probleme: Probleme, readonly seances: Seance[]) {
    const { cadre } = probleme;
    this.ouvertes = [[], ...JOURS_EDT.map((j) => heuresOuvertes(cadre, j))];
    this.blocs = this.ouvertes.map(blocsDuJour);
    for (const j of JOURS_EDT) {
      for (const bloc of this.blocs[j]) {
        bloc.forEach((h, i) => {
          this.ouverte[caseDe(j, h)] = 1;
          this.rang[caseDe(j, h)] = i;
          this.apresMidi[caseDe(j, h)] = h >= cadre.pauseDebut ? 1 : 0;
        });
      }
    }
    this.poses = seances.map(() => null);
    for (const c of probleme.cours) {
      this.occupation(this.classes, c.classeId);
      this.occupation(this.enseignants, c.enseignantId);
    }
    for (const i of probleme.indisponibilites) {
      if (i.jour >= 1 && i.jour <= 6 && i.heure >= 0 && i.heure < 24) this.occupation(this.enseignants, i.enseignantId)[caseDe(i.jour, i.heure)] = INDISPONIBLE;
    }
    const parId = new Map(probleme.cours.map((c) => [c.id, c]));
    for (const f of probleme.fixes) {
      const cours = parId.get(f.enseignementId);
      if (!cours) continue;
      for (let h = f.heure; h < f.heure + f.duree; h++) {
        this.occupation(this.classes, cours.classeId)[caseDe(f.jour, h)] = FIXE;
        this.occupation(this.enseignants, cours.enseignantId)[caseDe(f.jour, h)] = FIXE;
      }
      this.charge(cours.classeId)[f.jour] += f.duree;
    }
  }

  private occupation(table: Map<string, Int32Array>, id: string): Int32Array {
    let cases = table.get(id);
    if (!cases) table.set(id, (cases = new Int32Array(CASES)));
    return cases;
  }
  private charge(classeId: string): Int32Array {
    let jours = this.chargeClasse.get(classeId);
    if (!jours) this.chargeClasse.set(classeId, (jours = new Int32Array(7)));
    return jours;
  }

  /** La séance tient-elle ici ? Des heures ouvertes qui se suivent sont toujours dans la même demi-journée. */
  libre(s: number, jour: number, heure: number): boolean {
    const { cours, duree } = this.seances[s];
    const classe = this.classes.get(cours.classeId)!;
    const enseignant = this.enseignants.get(cours.enseignantId)!;
    if (heure + duree > 24) return false;
    for (let h = heure; h < heure + duree; h++) {
      const k = caseDe(jour, h);
      if (!this.ouverte[k] || classe[k] !== 0 || enseignant[k] !== 0) return false;
    }
    return this.charge(cours.classeId)[jour] + duree <= this.probleme.cadre.maxParJour;
  }

  poser(s: number, jour: number, heure: number) {
    const { cours, duree } = this.seances[s];
    const classe = this.classes.get(cours.classeId)!;
    const enseignant = this.enseignants.get(cours.enseignantId)!;
    for (let h = heure; h < heure + duree; h++) classe[caseDe(jour, h)] = enseignant[caseDe(jour, h)] = s + 1;
    this.charge(cours.classeId)[jour] += duree;
    this.poses[s] = { jour, heure };
  }

  retirer(s: number) {
    const pose = this.poses[s];
    if (!pose) return;
    const { cours, duree } = this.seances[s];
    const classe = this.classes.get(cours.classeId)!;
    const enseignant = this.enseignants.get(cours.enseignantId)!;
    for (let h = pose.heure; h < pose.heure + duree; h++) classe[caseDe(pose.jour, h)] = enseignant[caseDe(pose.jour, h)] = 0;
    this.charge(cours.classeId)[pose.jour] -= duree;
    this.poses[s] = null;
  }

  /** Heures creuses d'un jour, à l'intérieur de chaque demi-journée ; `ajout` : une séance comptée comme posée. */
  private trous(cases: Int32Array, jour: number, ajout?: { heure: number; duree: number }): number {
    let total = 0;
    for (const bloc of this.blocs[jour]) {
      let premier = -1;
      let dernier = -1;
      let pris = 0;
      for (let i = 0; i < bloc.length; i++) {
        const h = bloc[i];
        const occupe = cases[caseDe(jour, h)] > 0 || cases[caseDe(jour, h)] === FIXE || (ajout !== undefined && h >= ajout.heure && h < ajout.heure + ajout.duree);
        if (!occupe) continue;
        if (premier < 0) premier = i;
        dernier = i;
        pris++;
      }
      if (premier >= 0) total += dernier - premier + 1 - pris;
    }
    return total;
  }

  private blocDe(jour: number, heure: number): number[] {
    return this.blocs[jour].find((bloc) => bloc.includes(heure)) ?? [];
  }

  private joursDuCours(coursId: string, jour: number, sauf: number): number {
    let n = 0;
    for (let s = 0; s < this.seances.length; s++) if (s !== sauf && this.seances[s].cours.id === coursId && this.poses[s]?.jour === jour) n++;
    return n;
  }

  /** Ce que coûte de poser la séance ici, par rapport à ce qui est recherché. La séance ne doit pas être posée. */
  cout(s: number, jour: number, heure: number, fixesParCoursEtJour: Map<string, number>): number {
    const { cours, duree } = this.seances[s];
    const classe = this.classes.get(cours.classeId)!;
    const enseignant = this.enseignants.get(cours.enseignantId)!;
    const ajout = { heure, duree };
    let cout = 0;
    // Le même cours deux fois dans la journée.
    cout += 12 * (this.joursDuCours(cours.id, jour, s) + (fixesParCoursEtJour.get(`${cours.id}:${jour}`) ?? 0));
    cout += 6 * (this.trous(classe, jour, ajout) - this.trous(classe, jour));
    cout += 2 * (this.trous(enseignant, jour, ajout) - this.trous(enseignant, jour));
    // Journées équilibrées, cours le matin et en début de demi-journée.
    cout += 0.5 * (this.charge(cours.classeId)[jour] + duree);
    cout += 0.3 * this.rang[caseDe(jour, heure)] + 2.5 * this.apresMidi[caseDe(jour, heure)];
    // Une demi-journée de plus pour la classe : les élèves viennent, ou restent, pour ce cours.
    if (!this.blocDe(jour, heure).some((h) => classe[caseDe(jour, h)] !== 0)) cout += 1.5;
    // Un enseignant qui vient ce jour-là pour ce seul cours.
    let dejaLa = false;
    for (const h of this.ouvertes[jour]) if (enseignant[caseDe(jour, h)] > 0 || enseignant[caseDe(jour, h)] === FIXE) dejaLa = true;
    if (!dejaLa) cout += 0.8;
    return cout;
  }

  /** La meilleure place libre pour la séance ; nul s'il n'y en a aucune. */
  meilleurePlace(s: number, fixesParCoursEtJour: Map<string, number>, alea: () => number): Pose | null {
    let meilleure: Pose | null = null;
    let coutMin = Infinity;
    for (const jour of JOURS_EDT) {
      for (const heure of this.ouvertes[jour]) {
        if (!this.libre(s, jour, heure)) continue;
        const cout = this.cout(s, jour, heure, fixesParCoursEtJour) + alea() * 0.5;
        if (cout < coutMin) {
          coutMin = cout;
          meilleure = { jour, heure };
        }
      }
    }
    return meilleure;
  }

  /** Aucune place libre : libérer une place en déplaçant la seule séance qui la bloque. */
  reparer(s: number, fixesParCoursEtJour: Map<string, number>, alea: () => number): boolean {
    const { cours, duree } = this.seances[s];
    const classe = this.classes.get(cours.classeId)!;
    const enseignant = this.enseignants.get(cours.enseignantId)!;
    for (const jour of JOURS_EDT) {
      for (const heure of this.ouvertes[jour]) {
        const bloqueurs = new Set<number>();
        let possible = heure + duree <= 24;
        for (let h = heure; h < heure + duree && possible; h++) {
          const k = caseDe(jour, h);
          if (!this.ouverte[k] || classe[k] < 0 || enseignant[k] < 0) possible = false;
          else {
            if (classe[k] > 0) bloqueurs.add(classe[k] - 1);
            if (enseignant[k] > 0) bloqueurs.add(enseignant[k] - 1);
          }
        }
        if (!possible || bloqueurs.size !== 1) continue;
        const [bloqueur] = bloqueurs;
        const ancienne = this.poses[bloqueur]!;
        this.retirer(bloqueur);
        if (this.libre(s, jour, heure)) {
          this.poser(s, jour, heure);
          const ailleurs = this.meilleurePlace(bloqueur, fixesParCoursEtJour, alea);
          if (ailleurs) {
            this.poser(bloqueur, ailleurs.jour, ailleurs.heure);
            return true;
          }
          this.retirer(s);
        }
        this.poser(bloqueur, ancienne.jour, ancienne.heure);
      }
    }
    return false;
  }

  /** Pourquoi cette séance n'a trouvé aucune place. */
  raison(s: number): RaisonNonPlace {
    const { cours, duree } = this.seances[s];
    const classe = this.classes.get(cours.classeId)!;
    const enseignant = this.enseignants.get(cours.enseignantId)!;
    let disponible = false;
    let libresClasse = 0;
    let libresEnseignant = 0;
    for (const jour of JOURS_EDT) {
      for (const bloc of this.blocs[jour]) {
        let suite = 0;
        for (const h of bloc) {
          const k = caseDe(jour, h);
          suite = enseignant[k] === INDISPONIBLE ? 0 : suite + 1;
          if (suite >= duree) disponible = true;
          if (classe[k] === 0) libresClasse++;
          if (enseignant[k] === 0) libresEnseignant++;
        }
      }
    }
    if (!disponible) return "enseignantIndisponible";
    if (libresClasse < duree) return "classeComplete";
    if (libresEnseignant < duree) return "enseignantComplet";
    return "pasDeCreneauCommun";
  }

  /** Note de la construction : plus elle est basse, mieux c'est. */
  bilan(fixesParCoursEtJour: Map<string, number>) {
    let heuresNonPlacees = 0;
    this.poses.forEach((p, s) => {
      if (!p) heuresNonPlacees += this.seances[s].duree;
    });
    let trousClasses = 0;
    let trousEnseignants = 0;
    for (const cases of this.classes.values()) for (const j of JOURS_EDT) trousClasses += this.trous(cases, j);
    for (const cases of this.enseignants.values()) for (const j of JOURS_EDT) trousEnseignants += this.trous(cases, j);
    const parCoursEtJour = new Map(fixesParCoursEtJour);
    this.poses.forEach((p, s) => {
      if (p) parCoursEtJour.set(`${this.seances[s].cours.id}:${p.jour}`, (parCoursEtJour.get(`${this.seances[s].cours.id}:${p.jour}`) ?? 0) + 1);
    });
    let repetitions = 0;
    for (const n of parCoursEtJour.values()) repetitions += n - 1;
    return { heuresNonPlacees, trousClasses, trousEnseignants, note: heuresNonPlacees * 1000 + trousClasses * 6 + trousEnseignants * 2 + repetitions * 12 };
  }
}

/** Propose une place pour chaque séance qui reste à placer. Même problème et même graine : même proposition. */
export function genererEdt(probleme: Probleme, graine = 1): Proposition {
  const reste = restes(probleme);
  const seances: Seance[] = probleme.cours.flatMap((cours) => decouper(reste.get(cours.id) ?? 0, cours.seance).map((duree) => ({ cours, duree })));
  const heuresAPlacer = seances.reduce((somme, s) => somme + s.duree, 0);

  const fixesParCoursEtJour = new Map<string, number>();
  for (const f of probleme.fixes) fixesParCoursEtJour.set(`${f.enseignementId}:${f.jour}`, (fixesParCoursEtJour.get(`${f.enseignementId}:${f.jour}`) ?? 0) + 1);

  // Les séances les plus difficiles d'abord : longues, d'un enseignant ou d'une classe chargés.
  const chargeEnseignant = new Map<string, number>();
  const chargeClasse = new Map<string, number>();
  for (const s of seances) {
    chargeEnseignant.set(s.cours.enseignantId, (chargeEnseignant.get(s.cours.enseignantId) ?? 0) + s.duree);
    chargeClasse.set(s.cours.classeId, (chargeClasse.get(s.cours.classeId) ?? 0) + s.duree);
  }
  const indisponibles = new Map<string, number>();
  for (const i of probleme.indisponibilites) indisponibles.set(i.enseignantId, (indisponibles.get(i.enseignantId) ?? 0) + 1);
  const totalOuvert = Math.max(1, JOURS_EDT.reduce((somme, j) => somme + heuresOuvertes(probleme.cadre, j).length, 0));
  const difficulte = (s: Seance) => s.duree * 2 + (10 * chargeEnseignant.get(s.cours.enseignantId)!) / Math.max(1, totalOuvert - (indisponibles.get(s.cours.enseignantId) ?? 0)) + (10 * chargeClasse.get(s.cours.classeId)!) / totalOuvert;

  // Assez d'essais pour un petit établissement, sans faire attendre un grand.
  const essais = Math.max(4, Math.min(40, Math.floor(6000 / Math.max(1, seances.length))));
  let meilleure: { grille: Grille; note: number } | null = null;

  for (let essai = 0; essai < essais; essai++) {
    const alea = hasard(graine * 7919 + essai * 104729);
    const grille = new Grille(probleme, seances);
    // Premier essai : l'ordre de difficulté pur. Les suivants le bousculent un peu.
    const ordre = seances.map((s, i) => ({ i, poids: difficulte(s) + (essai === 0 ? 0 : alea() * 3) })).sort((a, b) => b.poids - a.poids || a.i - b.i);
    for (const { i } of ordre) {
      const place = grille.meilleurePlace(i, fixesParCoursEtJour, alea);
      if (place) grille.poser(i, place.jour, place.heure);
      else grille.reparer(i, fixesParCoursEtJour, alea);
    }
    // Amélioration : chaque séance est reprise et remise à sa meilleure place, les autres étant posées.
    for (let passe = 0; passe < 2; passe++) {
      for (const { i } of ordre) {
        const ancienne = grille.poses[i];
        if (!ancienne) {
          const place = grille.meilleurePlace(i, fixesParCoursEtJour, alea);
          if (place) grille.poser(i, place.jour, place.heure);
          continue;
        }
        grille.retirer(i);
        const place = grille.meilleurePlace(i, fixesParCoursEtJour, alea) ?? ancienne;
        grille.poser(i, place.jour, place.heure);
      }
    }
    const { note } = grille.bilan(fixesParCoursEtJour);
    if (!meilleure || note < meilleure.note) meilleure = { grille, note };
    if (note === 0) break;
  }

  const grille = meilleure?.grille ?? new Grille(probleme, seances);
  const bilan = grille.bilan(fixesParCoursEtJour);
  const places: Placement[] = [];
  const nonPlaces: NonPlace[] = [];
  grille.poses.forEach((p, s) => {
    const { cours, duree } = seances[s];
    if (p) places.push({ enseignementId: cours.id, jour: p.jour, heure: p.heure, duree });
    else nonPlaces.push({ enseignementId: cours.id, duree, raison: grille.raison(s) });
  });
  places.sort((a, b) => a.jour - b.jour || a.heure - b.heure || a.enseignementId.localeCompare(b.enseignementId));
  return { places, nonPlaces, heuresAPlacer, heuresPlacees: heuresAPlacer - bilan.heuresNonPlacees, trousClasses: bilan.trousClasses, trousEnseignants: bilan.trousEnseignants };
}
