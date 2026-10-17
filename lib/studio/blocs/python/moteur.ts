"use client";

// Exécution de Python dans le navigateur avec Skulpt (licence MIT, hébergé dans
// public/vendor/skulpt/). Skulpt n'est chargé qu'au premier lancement : un
// cours sans bloc Python ne télécharge rien de plus.
//
// L'interface ne se fige jamais : Skulpt rend la main au navigateur toutes les
// `yieldLimit` ms ; à chaque reprise, on vérifie le bouton « Arrêter » et la
// durée maximale. Les boucles while/for sont interruptibles (killableWhile/For).

/* eslint-disable @typescript-eslint/no-explicit-any */
type Skulpt = any;
declare global {
  interface Window {
    Sk?: Skulpt;
  }
}

let chargement: Promise<Skulpt> | null = null;

function script(src: string): Promise<void> {
  return new Promise((resoudre, rejeter) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = () => resoudre();
    s.onerror = () => rejeter(new Error(`chargement de ${src}`));
    document.head.appendChild(s);
  });
}

export function chargerSkulpt(): Promise<Skulpt> {
  if (window.Sk?.builtinFiles) return Promise.resolve(window.Sk);
  chargement ??= script("/vendor/skulpt/skulpt.min.js")
    .then(() => script("/vendor/skulpt/skulpt-stdlib.js"))
    .then(() => window.Sk)
    .catch((e) => {
      chargement = null;
      throw e;
    });
  return chargement;
}

export class Arret extends Error {}

export type Execution = {
  code: string;
  /** Texte affiché par print(). */
  sortie: (texte: string) => void;
  /** input() : rend la ligne saisie. */
  lire: (invite: string) => Promise<string>;
  /** Identifiant de l'élément où dessine turtle (null : pas de dessin). */
  cibleTurtle: string | null;
  dureeMaxS: number;
  /** Vrai quand l'utilisateur a demandé l'arrêt. */
  arrete: () => boolean;
};

export type Resultat = { ok: true } | { ok: false; sorte: "arret" | "duree" | "erreur"; message: string };

/** Une exécution ; une seule à la fois dans la page (Skulpt est global). */
let enCours: Promise<unknown> = Promise.resolve();

export function executer(e: Execution): Promise<Resultat> {
  const suite = enCours.then(() => executerSeul(e), () => executerSeul(e));
  enCours = suite.catch(() => undefined);
  return suite;
}

async function executerSeul({ code, sortie, lire, cibleTurtle, dureeMaxS, arrete }: Execution): Promise<Resultat> {
  const Sk = await chargerSkulpt();
  const debut = Date.now();
  let depasse = false;
  Sk.configure({
    output: (t: string) => sortie(t),
    read: (fichier: string) => {
      const f = Sk.builtinFiles?.files?.[fichier];
      if (f === undefined) throw new Sk.builtin.ImportError(`module introuvable : ${fichier}`);
      return f;
    },
    inputfun: (invite: string) => lire(invite),
    inputfunTakesPrompt: true,
    __future__: Sk.python3,
    yieldLimit: 50,
    execLimit: dureeMaxS * 1000,
    killableWhile: true,
    killableFor: true,
  });
  Sk.TurtleGraphics = { target: cibleTurtle ?? undefined, width: 400, height: 400, animate: true };
  try {
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("<stdin>", false, code, true), {
      "*": () => {
        if (arrete()) throw new Arret("arrêt");
        if (Date.now() - debut > dureeMaxS * 1000) {
          depasse = true;
          throw new Arret("durée");
        }
      },
    });
    return { ok: true };
  } catch (err: any) {
    if (err instanceof Arret) return { ok: false, sorte: depasse ? "duree" : "arret", message: "" };
    if (err?.tp$name === "TimeoutError" || /TimeLimit|Timeout/i.test(String(err))) return { ok: false, sorte: "duree", message: "" };
    return { ok: false, sorte: "erreur", message: err?.toString ? String(err.toString()) : String(err) };
  } finally {
    // Les tortues encore animées s'arrêtent avec le programme.
    try {
      Sk.TurtleGraphics?.stop?.();
    } catch {
      // Rien à arrêter.
    }
  }
}

/** Exécute le code avec des entrées fixées (tests), sans dessin, et rend ce qu'il affiche. */
export async function executerAvecEntrees(code: string, entree: string, dureeMaxS: number): Promise<{ resultat: Resultat; sortie: string }> {
  let texte = "";
  // Un programme qui dessine reste testable : sa tortue dessine dans une zone cachée.
  let cache = document.getElementById("cartabo-turtle-cache");
  if (!cache) {
    cache = document.createElement("div");
    cache.id = "cartabo-turtle-cache";
    cache.hidden = true;
    document.body.appendChild(cache);
  }
  cache.replaceChildren();
  const lignes = entree.length ? entree.replace(/\r\n?/g, "\n").split("\n") : [];
  const resultat = await executer({
    code,
    sortie: (t) => (texte += t),
    lire: async () => {
      if (lignes.length === 0) throw new Error("plus d'entrée");
      return lignes.shift()!;
    },
    cibleTurtle: cache.id,
    dureeMaxS,
    arrete: () => false,
  });
  return { resultat, sortie: texte };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
