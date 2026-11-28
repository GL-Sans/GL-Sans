import { alberoPiatto, antenati, discendenti, puoSpostareCartella } from '../documenti/albero';
import { filtraNote, tagUsati } from '../note/dati';

const cartelle = [
  { id: 'a', nome: 'Lavoro', parentId: null },
  { id: 'b', nome: 'Contratti', parentId: 'a' },
  { id: 'c', nome: '2026', parentId: 'b' },
  { id: 'd', nome: 'Casa', parentId: null },
];

describe('albero delle cartelle', () => {
  it('antenati', () => {
    expect(antenati(cartelle, 'c').map((x) => x.nome)).toEqual(['Lavoro', 'Contratti', '2026']);
    expect(antenati(cartelle, null)).toEqual([]);
  });
  it('discendenti', () => {
    expect([...discendenti(cartelle, 'a')].sort()).toEqual(['b', 'c']);
  });
  it('spostamenti vietati', () => {
    expect(puoSpostareCartella(cartelle, 'a', 'c')).toBe(false);
    expect(puoSpostareCartella(cartelle, 'a', 'a')).toBe(false);
    expect(puoSpostareCartella(cartelle, 'c', 'd')).toBe(true);
    expect(puoSpostareCartella(cartelle, 'b', null)).toBe(true);
  });
  it('albero piatto ordinato con profondità', () => {
    expect(alberoPiatto(cartelle).map((v) => `${v.profondita}:${v.cartella.nome}`)).toEqual([
      '0:Casa',
      '0:Lavoro',
      '1:Contratti',
      '2:2026',
    ]);
  });
  it('resiste ai cicli', () => {
    const ciclo = [
      { id: 'x', nome: 'X', parentId: 'y' },
      { id: 'y', nome: 'Y', parentId: 'x' },
    ];
    expect(antenati(ciclo, 'x')).toHaveLength(2);
  });
});

describe('note', () => {
  const note = [
    { titolo: 'Spesa', corpo: '- latte', tag: ['casa'] },
    { titolo: 'Idee', corpo: 'app GioOS', tag: ['lavoro', 'casa'] },
    { titolo: 'Libri', corpo: 'Calvino', tag: [] },
  ];
  it('tag per frequenza', () => {
    expect(tagUsati(note)).toEqual(['casa', 'lavoro']);
  });
  it('filtra per testo e tag', () => {
    expect(filtraNote(note, 'gioos', null).map((n) => n.titolo)).toEqual(['Idee']);
    expect(filtraNote(note, '', 'casa').map((n) => n.titolo)).toEqual(['Spesa', 'Idee']);
    expect(filtraNote(note, 'latte', 'lavoro')).toEqual([]);
  });
});
