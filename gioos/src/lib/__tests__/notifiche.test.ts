import { selezionaDaPianificare } from '../notifiche';

describe('selezionaDaPianificare', () => {
  const adesso = new Date(2026, 10, 28, 12);
  const n = (id: string, ore: number) => ({
    id,
    titolo: id,
    corpo: '',
    data: new Date(adesso.getTime() + ore * 3600000),
  });
  it('scarta le passate, ordina, toglie i duplicati e limita', () => {
    const r = selezionaDaPianificare(
      [n('c', 3), n('passata', -1), n('a', 1), n('b', 2), n('a', 5)],
      adesso,
      2,
    );
    expect(r.map((x) => x.id)).toEqual(['a', 'b']);
  });
});
