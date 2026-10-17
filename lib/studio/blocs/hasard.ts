// Mélange stable : le même ordre pour la même graine (un élève revoit ses choix
// dans le même ordre), sans Math.random. Module pur.

function hacher(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function melanger<T>(liste: readonly T[], graine: string): T[] {
  const copie = [...liste];
  let etat = hacher(graine) || 1;
  const suivant = () => {
    // xorshift32
    etat ^= etat << 13;
    etat ^= etat >>> 17;
    etat ^= etat << 5;
    return (etat >>> 0) / 4294967296;
  };
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(suivant() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}
