/**
 * Parser markdown minimo per l'anteprima delle note (senza librerie esterne).
 * Supporta: titoli (#, ##, ###), paragrafi, elenchi puntati e numerati, checklist (- [ ] / - [x]),
 * citazioni (>), blocchi di codice (```), linee orizzontali (---) e, in linea:
 * **grassetto**, *corsivo* / _corsivo_, ~~barrato~~, `codice` e [link](https://…).
 */

export type Inline =
  | { tipo: 'testo'; testo: string }
  | { tipo: 'grassetto'; testo: string }
  | { tipo: 'corsivo'; testo: string }
  | { tipo: 'barrato'; testo: string }
  | { tipo: 'codice'; testo: string }
  | { tipo: 'link'; testo: string; url: string };

export type VoceElenco = { contenuto: Inline[]; spunta: boolean | null; riga: number };

export type Blocco =
  | { tipo: 'titolo'; livello: 1 | 2 | 3; contenuto: Inline[] }
  | { tipo: 'paragrafo'; contenuto: Inline[] }
  | { tipo: 'elenco'; numerato: boolean; voci: VoceElenco[] }
  | { tipo: 'citazione'; contenuto: Inline[] }
  | { tipo: 'codice'; testo: string }
  | { tipo: 'linea' };

const REGOLE_INLINE: { re: RegExp; crea: (m: RegExpExecArray) => Inline }[] = [
  { re: /`([^`]+)`/, crea: (m) => ({ tipo: 'codice', testo: m[1] ?? '' }) },
  { re: /\*\*([^*]+)\*\*/, crea: (m) => ({ tipo: 'grassetto', testo: m[1] ?? '' }) },
  { re: /~~([^~]+)~~/, crea: (m) => ({ tipo: 'barrato', testo: m[1] ?? '' }) },
  {
    re: /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+|tel:[^\s)]+)\)/,
    crea: (m) => ({ tipo: 'link', testo: m[1] ?? '', url: m[2] ?? '' }),
  },
  {
    re: /(?<![\w*])\*([^*\s][^*]*)\*(?!\*)/,
    crea: (m) => ({ tipo: 'corsivo', testo: m[1] ?? '' }),
  },
  { re: /(?<!\w)_([^_\s][^_]*)_(?!\w)/, crea: (m) => ({ tipo: 'corsivo', testo: m[1] ?? '' }) },
];

export function parseInline(testo: string): Inline[] {
  const risultato: Inline[] = [];
  let resto = testo;
  while (resto.length > 0) {
    let migliore: { indice: number; lunghezza: number; nodo: Inline } | null = null;
    for (const regola of REGOLE_INLINE) {
      const m = regola.re.exec(resto);
      if (m && (migliore === null || m.index < migliore.indice)) {
        migliore = { indice: m.index, lunghezza: m[0].length, nodo: regola.crea(m) };
      }
    }
    if (!migliore) {
      risultato.push({ tipo: 'testo', testo: resto });
      break;
    }
    if (migliore.indice > 0)
      risultato.push({ tipo: 'testo', testo: resto.slice(0, migliore.indice) });
    risultato.push(migliore.nodo);
    resto = resto.slice(migliore.indice + migliore.lunghezza);
  }
  // Unisce testi consecutivi
  return risultato.reduce<Inline[]>((acc, n) => {
    const ultimo = acc[acc.length - 1];
    if (n.tipo === 'testo' && ultimo?.tipo === 'testo') ultimo.testo += n.testo;
    else acc.push(n);
    return acc;
  }, []);
}

const RE_VOCE = /^\s*([-*+]|\d+[.)])\s+(\[( |x|X)\]\s+)?(.*)$/;

export function parseMarkdown(sorgente: string): Blocco[] {
  const righe = sorgente.replace(/\r\n/g, '\n').split('\n');
  const blocchi: Blocco[] = [];
  let paragrafo: string[] = [];

  const chiudiParagrafo = () => {
    if (paragrafo.length > 0) {
      blocchi.push({ tipo: 'paragrafo', contenuto: parseInline(paragrafo.join(' ')) });
      paragrafo = [];
    }
  };

  for (let i = 0; i < righe.length; i++) {
    const riga = righe[i] ?? '';
    const pulita = riga.trim();

    if (pulita.startsWith('```')) {
      chiudiParagrafo();
      const codice: string[] = [];
      i++;
      while (i < righe.length && !(righe[i] ?? '').trim().startsWith('```')) {
        codice.push(righe[i] ?? '');
        i++;
      }
      blocchi.push({ tipo: 'codice', testo: codice.join('\n') });
      continue;
    }
    if (pulita === '') {
      chiudiParagrafo();
      continue;
    }
    const titolo = /^(#{1,3})\s+(.*)$/.exec(pulita);
    if (titolo) {
      chiudiParagrafo();
      blocchi.push({
        tipo: 'titolo',
        livello: (titolo[1]?.length ?? 1) as 1 | 2 | 3,
        contenuto: parseInline(titolo[2] ?? ''),
      });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(pulita)) {
      chiudiParagrafo();
      blocchi.push({ tipo: 'linea' });
      continue;
    }
    if (pulita.startsWith('>')) {
      chiudiParagrafo();
      const parti = [pulita.replace(/^>\s?/, '')];
      while (i + 1 < righe.length && (righe[i + 1] ?? '').trim().startsWith('>')) {
        i++;
        parti.push((righe[i] ?? '').trim().replace(/^>\s?/, ''));
      }
      blocchi.push({ tipo: 'citazione', contenuto: parseInline(parti.join(' ')) });
      continue;
    }
    const voce = RE_VOCE.exec(riga);
    if (voce) {
      chiudiParagrafo();
      const numerato = /\d/.test(voce[1] ?? '');
      const voci: VoceElenco[] = [];
      let j = i;
      while (j < righe.length) {
        const m = RE_VOCE.exec(righe[j] ?? '');
        if (!m || /\d/.test(m[1] ?? '') !== numerato) break;
        voci.push({
          contenuto: parseInline(m[4] ?? ''),
          spunta: m[2] ? (m[3] ?? ' ').toLowerCase() === 'x' : null,
          riga: j,
        });
        j++;
      }
      blocchi.push({ tipo: 'elenco', numerato, voci });
      i = j - 1;
      continue;
    }
    paragrafo.push(pulita);
  }
  chiudiParagrafo();
  return blocchi;
}

/** Inverte la spunta di una voce di checklist alla riga indicata. */
export function invertiSpunta(sorgente: string, riga: number): string {
  const righe = sorgente.split('\n');
  const r = righe[riga];
  if (r === undefined) return sorgente;
  righe[riga] = r.replace(/\[( |x|X)\]/, (m) => (m === '[ ]' ? '[x]' : '[ ]'));
  return righe.join('\n');
}

/** Testo semplice (per anteprime negli elenchi e ricerca). */
export function testoSemplice(sorgente: string): string {
  return sorgente
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^\s*([-*+]|\d+[.)])\s+(\[( |x|X)\]\s+)?/gm, '• ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
