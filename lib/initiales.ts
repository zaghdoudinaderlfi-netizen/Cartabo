// Règle pure, testée par tests/monogramme.test.ts.

/** Initiales d'un nom : celles de ses deux premiers mots, ou les deux premières lettres d'un mot seul. */
export function initiales(nom: string): string {
  const tous = nom.trim().split(/\s+/).filter((m) => /\p{L}/u.test(m));
  if (tous.length === 0) return "?";
  // Les petits mots de liaison (« et », « de », « la »…) ne font pas une initiale, sauf s'il ne reste rien d'autre.
  const pleins = tous.filter((m) => [...m].length > 2);
  const mots = pleins.length > 0 ? pleins : tous;
  const lettres = mots.length === 1 ? [...mots[0]].slice(0, 2) : [[...mots[0]][0], [...mots[1]][0]];
  return lettres.join("").toLocaleUpperCase();
}
