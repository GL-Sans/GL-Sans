import { risolviWidget, sposta } from '../dashboard/ordine';

describe('widget della Home', () => {
  it('senza preferenze usa l’ordine predefinito', () => {
    expect(risolviWidget(['scadenze', 'attivita', 'oggi'], []).map((w) => w.id)).toEqual([
      'oggi',
      'attivita',
      'scadenze',
    ]);
  });
  it('mantiene ordine e visibilità salvati, aggiunge i nuovi in fondo', () => {
    const r = risolviWidget(
      ['oggi', 'attivita', 'scadenze', 'abitudini'],
      [
        { id: 'scadenze', visibile: true },
        { id: 'oggi', visibile: false },
        { id: 'vecchio', visibile: true },
        { id: 'attivita', visibile: true },
      ],
    );
    expect(r).toEqual([
      { id: 'scadenze', visibile: true },
      { id: 'oggi', visibile: false },
      { id: 'attivita', visibile: true },
      { id: 'abitudini', visibile: true },
    ]);
  });
  it('sposta su e giù', () => {
    const l = [
      { id: 'a', visibile: true },
      { id: 'b', visibile: true },
    ];
    expect(sposta(l, 1, -1).map((x) => x.id)).toEqual(['b', 'a']);
    expect(sposta(l, 0, -1)).toBe(l);
  });
});
