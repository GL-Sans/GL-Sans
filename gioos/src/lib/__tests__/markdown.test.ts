import { invertiSpunta, parseInline, parseMarkdown, testoSemplice } from '../markdown';

describe('parseInline', () => {
  it('riconosce gli stili', () => {
    expect(parseInline('Ciao **mondo** e *tu* con `x`, ~~no~~ e [sito](https://a.it)')).toEqual([
      { tipo: 'testo', testo: 'Ciao ' },
      { tipo: 'grassetto', testo: 'mondo' },
      { tipo: 'testo', testo: ' e ' },
      { tipo: 'corsivo', testo: 'tu' },
      { tipo: 'testo', testo: ' con ' },
      { tipo: 'codice', testo: 'x' },
      { tipo: 'testo', testo: ', ' },
      { tipo: 'barrato', testo: 'no' },
      { tipo: 'testo', testo: ' e ' },
      { tipo: 'link', testo: 'sito', url: 'https://a.it' },
    ]);
  });
  it('non tratta come corsivo un asterisco isolato o parole con underscore', () => {
    expect(parseInline('3 * 4 e nome_file_x')).toEqual([
      { tipo: 'testo', testo: '3 * 4 e nome_file_x' },
    ]);
  });
});

describe('parseMarkdown', () => {
  it('blocchi principali', () => {
    const b = parseMarkdown(
      '# Titolo\n\nRiga uno\nriga due\n\n- a\n- [x] b\n- [ ] c\n\n1. uno\n2. due\n\n> cit\n\n---\n```\ncodice\n```',
    );
    expect(b.map((x) => x.tipo)).toEqual([
      'titolo',
      'paragrafo',
      'elenco',
      'elenco',
      'citazione',
      'linea',
      'codice',
    ]);
    const elenco = b[2];
    if (elenco?.tipo !== 'elenco') throw new Error('atteso elenco');
    expect(elenco.voci.map((v) => v.spunta)).toEqual([null, true, false]);
    expect(elenco.voci.map((v) => v.riga)).toEqual([5, 6, 7]);
    const par = b[1];
    expect(par?.tipo === 'paragrafo' && par.contenuto).toEqual([
      { tipo: 'testo', testo: 'Riga uno riga due' },
    ]);
    const codice = b[6];
    expect(codice?.tipo === 'codice' && codice.testo).toBe('codice');
  });
});

describe('checklist e testo semplice', () => {
  it('inverte la spunta', () => {
    const s = 'x\n- [ ] latte\n- [x] pane';
    expect(invertiSpunta(s, 1)).toBe('x\n- [x] latte\n- [x] pane');
    expect(invertiSpunta(s, 2)).toBe('x\n- [ ] latte\n- [ ] pane');
  });
  it('rimuove la sintassi', () => {
    expect(testoSemplice('# Ciao\n- [ ] **latte** [qui](https://a.it)')).toBe('Ciao • latte qui');
  });
});
