const ACCENTS: Record<string, string> = {
  à: 'a', á: 'a', â: 'a', ã: 'a', ä: 'a', å: 'a', æ: 'ae',
  ç: 'c', č: 'c', ć: 'c',
  è: 'e', é: 'e', ê: 'e', ë: 'e', ě: 'e',
  ì: 'i', í: 'i', î: 'i', ï: 'i',
  ñ: 'n', ń: 'n',
  ò: 'o', ó: 'o', ô: 'o', õ: 'o', ö: 'o', ø: 'o', œ: 'oe',
  ù: 'u', ú: 'u', û: 'u', ü: 'u', ů: 'u',
  ý: 'y', ÿ: 'y',
  š: 's', ś: 's', ß: 'ss', ž: 'z', ź: 'z', ż: 'z', ř: 'r', ł: 'l',
  '’': "'", '‘': "'",
};

/** Minuscules sans accents, pour la recherche. */
export function normalize(input: string): string {
  const lower = input.toLowerCase();
  let out = '';
  for (let i = 0; i < lower.length; i++) {
    const c = lower[i];
    out += ACCENTS[c] ?? c;
  }
  return out;
}

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s&'-]/gu, '')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['de', 'du', 'des', 'la', 'le', 'les', 'by', 'of', 'the', '&'].includes(w.toLowerCase()));
  if (words.length === 0) return name.slice(0, 2).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n > 1 ? many : one}`;
}
