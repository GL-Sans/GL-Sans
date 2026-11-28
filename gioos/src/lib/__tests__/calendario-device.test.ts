import {
  aMezzanotteUtc,
  chiaveDuplicato,
  daMezzanotteUtc,
  deduplicaEventi,
  descriviTipoAccount,
  disponiInColonne,
  eventoNelGiorno,
  normalizzaColore,
  normalizzaEvento,
  normalizzaTitolo,
  type EventoDevice,
} from '../calendario-device';

jest.mock('expo-calendar/legacy', () => ({
  Frequency: { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' },
  EntityTypes: { EVENT: 'event' },
}));

function ev(p: Partial<EventoDevice> & { calendarId: string }): EventoDevice {
  const inizio = p.inizio ?? new Date(2026, 10, 28, 10, 0);
  const fine = p.fine ?? new Date(2026, 10, 28, 11, 0);
  const id = p.id ?? `${p.calendarId}-${p.titolo ?? 'x'}`;
  return {
    chiave: `${id}@${inizio.toISOString()}`,
    id,
    titolo: 'Riunione',
    luogo: '',
    note: '',
    tuttoIlGiorno: false,
    ricorrente: false,
    inizioIstanza: inizio.toISOString(),
    ...p,
    inizio,
    fine,
  };
}

describe('normalizzaTitolo', () => {
  it('minuscole e spazi ridotti', () => {
    expect(normalizzaTitolo('  Cena   con  MARCO ')).toBe('cena con marco');
  });
});

describe('deduplicaEventi', () => {
  it('unisce lo stesso evento presente in due calendari', () => {
    const r = deduplicaEventi([
      ev({ calendarId: 'google', titolo: 'Dentista' }),
      ev({ calendarId: 'samsung', titolo: '  dentista ' }),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]?.calendari).toEqual(['google', 'samsung']);
  });

  it('non unisce eventi con orari diversi', () => {
    const r = deduplicaEventi([
      ev({ calendarId: 'a', titolo: 'Dentista' }),
      ev({ calendarId: 'b', titolo: 'Dentista', fine: new Date(2026, 10, 28, 11, 30) }),
    ]);
    expect(r).toHaveLength(2);
  });

  it('non unisce titoli diversi', () => {
    expect(
      deduplicaEventi([ev({ calendarId: 'a', titolo: 'A' }), ev({ calendarId: 'b', titolo: 'B' })]),
    ).toHaveLength(2);
  });

  it('preferisce come principale il calendario modificabile', () => {
    const r = deduplicaEventi(
      [
        ev({ calendarId: 'sola-lettura', titolo: 'X' }),
        ev({ calendarId: 'mio', titolo: 'X', luogo: 'Roma' }),
      ],
      new Set(['mio']),
    );
    expect(r[0]?.calendarId).toBe('mio');
    expect(r[0]?.calendari).toEqual(['mio', 'sola-lettura']);
    expect(r[0]?.luogo).toBe('Roma');
  });

  it('non conta due volte lo stesso calendario', () => {
    const r = deduplicaEventi([
      ev({ calendarId: 'a', titolo: 'X', id: '1' }),
      ev({ calendarId: 'a', titolo: 'X', id: '2' }),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]?.calendari).toEqual(['a']);
  });

  it('con unisci=false lascia gli eventi separati', () => {
    const r = deduplicaEventi([ev({ calendarId: 'a' }), ev({ calendarId: 'b' })], new Set(), false);
    expect(r).toHaveLength(2);
    expect(r.map((e) => e.calendari.length)).toEqual([1, 1]);
  });

  it('ordina con gli eventi "tutto il giorno" per primi', () => {
    const r = deduplicaEventi([
      ev({
        calendarId: 'a',
        titolo: 'Tardi',
        inizio: new Date(2026, 10, 28, 18),
        fine: new Date(2026, 10, 28, 19),
      }),
      ev({
        calendarId: 'a',
        titolo: 'Festa',
        tuttoIlGiorno: true,
        inizio: new Date(2026, 10, 28),
        fine: new Date(2026, 10, 29),
      }),
      ev({
        calendarId: 'a',
        titolo: 'Presto',
        inizio: new Date(2026, 10, 28, 8),
        fine: new Date(2026, 10, 28, 9),
      }),
    ]);
    expect(r.map((e) => e.titolo)).toEqual(['Festa', 'Presto', 'Tardi']);
  });

  it('la chiave usa titolo normalizzato, inizio e fine', () => {
    const a = ev({ calendarId: 'a', titolo: 'Ciao  Mondo' });
    expect(chiaveDuplicato(a)).toBe(`ciao mondo|${a.inizio.getTime()}|${a.fine.getTime()}`);
  });
});

describe('eventoNelGiorno', () => {
  const giorno = new Date(2026, 10, 28);
  it('evento dentro il giorno', () => {
    expect(eventoNelGiorno(ev({ calendarId: 'a' }), giorno)).toBe(true);
  });
  it('evento a cavallo di mezzanotte compare in entrambi i giorni', () => {
    const e = ev({
      calendarId: 'a',
      inizio: new Date(2026, 10, 28, 22),
      fine: new Date(2026, 10, 29, 2),
    });
    expect(eventoNelGiorno(e, giorno)).toBe(true);
    expect(eventoNelGiorno(e, new Date(2026, 10, 29))).toBe(true);
    expect(eventoNelGiorno(e, new Date(2026, 10, 30))).toBe(false);
  });
  it('"tutto il giorno" con fine esclusiva non sconfina nel giorno dopo', () => {
    const e = ev({
      calendarId: 'a',
      tuttoIlGiorno: true,
      inizio: new Date(2026, 10, 28),
      fine: new Date(2026, 10, 29),
    });
    expect(eventoNelGiorno(e, new Date(2026, 10, 29))).toBe(false);
  });
  it('evento di durata zero', () => {
    const t = new Date(2026, 10, 28, 9);
    expect(eventoNelGiorno(ev({ calendarId: 'a', inizio: t, fine: t }), giorno)).toBe(true);
  });
});

describe('disponiInColonne', () => {
  it('affianca gli eventi sovrapposti', () => {
    const a = ev({
      calendarId: 'a',
      titolo: 'A',
      inizio: new Date(2026, 0, 1, 9),
      fine: new Date(2026, 0, 1, 11),
    });
    const b = ev({
      calendarId: 'a',
      titolo: 'B',
      inizio: new Date(2026, 0, 1, 10),
      fine: new Date(2026, 0, 1, 12),
    });
    const c = ev({
      calendarId: 'a',
      titolo: 'C',
      inizio: new Date(2026, 0, 1, 13),
      fine: new Date(2026, 0, 1, 14),
    });
    const r = disponiInColonne([c, b, a]);
    const per = Object.fromEntries(r.map((p) => [p.evento.titolo, p]));
    expect(per.A).toMatchObject({ colonna: 0, colonne: 2 });
    expect(per.B).toMatchObject({ colonna: 1, colonne: 2 });
    expect(per.C).toMatchObject({ colonna: 0, colonne: 1 });
  });
  it('riusa una colonna libera', () => {
    const a = ev({
      calendarId: 'a',
      titolo: 'A',
      inizio: new Date(2026, 0, 1, 9),
      fine: new Date(2026, 0, 1, 12),
    });
    const b = ev({
      calendarId: 'a',
      titolo: 'B',
      inizio: new Date(2026, 0, 1, 9),
      fine: new Date(2026, 0, 1, 10),
    });
    const c = ev({
      calendarId: 'a',
      titolo: 'C',
      inizio: new Date(2026, 0, 1, 10),
      fine: new Date(2026, 0, 1, 11),
    });
    const per = Object.fromEntries(disponiInColonne([a, b, c]).map((p) => [p.evento.titolo, p]));
    expect(per.C?.colonna).toBe(1);
    expect(per.A?.colonne).toBe(2);
  });
});

describe('normalizzazioni', () => {
  it('colori Android', () => {
    expect(normalizzaColore('#ff039be5')).toBe('#039BE5');
    expect(normalizzaColore('#039be5')).toBe('#039BE5');
    expect(normalizzaColore(undefined)).toBe('#6366F1');
  });
  it('tipi di account', () => {
    expect(descriviTipoAccount('com.google', false)).toBe('Google');
    expect(descriviTipoAccount('com.osp.app.signin', false)).toBe('Samsung');
    expect(descriviTipoAccount('LOCAL', true)).toBe('Locale');
  });
  it('mezzanotte UTC andata e ritorno', () => {
    const d = new Date(2026, 11, 25, 15, 30);
    const utc = aMezzanotteUtc(d);
    expect(utc.toISOString()).toBe('2026-12-25T00:00:00.000Z');
    expect(daMezzanotteUtc(utc).getDate()).toBe(25);
  });
  it('evento "tutto il giorno" di Android', () => {
    const e = normalizzaEvento({
      id: '7',
      calendarId: '3',
      title: 'Natale',
      location: null,
      timeZone: 'UTC',
      notes: '',
      alarms: [],
      recurrenceRule: null,
      startDate: '2026-12-25T00:00:00.000Z',
      endDate: '2026-12-26T00:00:00.000Z',
      allDay: true,
      availability: 'free' as never,
      status: 'confirmed' as never,
    });
    expect(e.inizio).toEqual(new Date(2026, 11, 25));
    expect(e.fine).toEqual(new Date(2026, 11, 26));
    expect(e.ricorrente).toBe(false);
    expect(e.chiave).toBe('7@2026-12-25T00:00:00.000Z');
  });
});
