import {
  classificaScadenza,
  componiScadenza,
  contoAllaRovescia,
  giorniAllaScadenza,
  momentoNotifica,
  parseScadenza,
} from '../scadenze';

const adesso = new Date(2026, 10, 28, 12, 0);

describe('parseScadenza', () => {
  it('solo data', () => {
    expect(parseScadenza('2026-11-30')).toEqual({ data: new Date(2026, 10, 30), conOrario: false });
  });
  it('data e ora', () => {
    expect(parseScadenza('2026-11-30T18:45')).toEqual({
      data: new Date(2026, 10, 30, 18, 45),
      conOrario: true,
    });
  });
  it('valori non validi', () => {
    expect(parseScadenza(null)).toBeNull();
    expect(parseScadenza('domani')).toBeNull();
  });
  it('componi e rileggi', () => {
    expect(componiScadenza(new Date(2026, 0, 5), '07:30')).toBe('2026-01-05T07:30');
    expect(componiScadenza(new Date(2026, 0, 5), null)).toBe('2026-01-05');
  });
});

describe('classificaScadenza', () => {
  it.each([
    ['2026-11-27', 'scaduta'],
    ['2026-11-28', 'oggi'],
    ['2026-11-28T10:00', 'scaduta'],
    ['2026-11-28T18:00', 'oggi'],
    ['2026-11-30', 'prossimi3'],
    ['2026-12-01', 'prossimi3'],
    ['2026-12-02', 'futura'],
    [null, 'nessuna'],
  ])('%s → %s', (s, atteso) => {
    expect(classificaScadenza(s, adesso)).toBe(atteso);
  });
});

describe('conto alla rovescia', () => {
  it('giorni mancanti', () => {
    expect(giorniAllaScadenza('2026-12-05', adesso)).toBe(7);
    expect(giorniAllaScadenza('2026-11-25', adesso)).toBe(-3);
  });
  it('testi', () => {
    expect(contoAllaRovescia(0)).toBe('oggi');
    expect(contoAllaRovescia(1)).toBe('domani');
    expect(contoAllaRovescia(5)).toBe('tra 5 giorni');
    expect(contoAllaRovescia(-1)).toBe('ieri');
    expect(contoAllaRovescia(-4)).toBe('4 giorni fa');
  });
});

describe('momentoNotifica', () => {
  it("usa l'orario o le 9:00", () => {
    expect(momentoNotifica('2026-12-01T15:30')).toEqual(new Date(2026, 11, 1, 15, 30));
    expect(momentoNotifica('2026-12-01')).toEqual(new Date(2026, 11, 1, 9, 0));
    expect(momentoNotifica(null)).toBeNull();
  });
});
