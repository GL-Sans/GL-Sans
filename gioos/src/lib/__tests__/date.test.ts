import {
  aGiornoISO,
  formatData,
  formatDataEstesa,
  formatDataOra,
  formatOra,
  giorniDa,
  parseDataIt,
  saluto,
} from '../date';

describe('formati data italiani', () => {
  const d = new Date(2026, 10, 28, 7, 5);

  it('gg/mm/aaaa e orario 24h', () => {
    expect(formatData(d)).toBe('28/11/2026');
    expect(formatOra(new Date(2026, 10, 28, 19, 30))).toBe('19:30');
    expect(formatDataOra(d)).toBe('28/11/2026 07:05');
  });

  it('data estesa in italiano', () => {
    expect(formatDataEstesa(d)).toBe('sabato 28 novembre 2026');
  });

  it('giorno ISO locale', () => {
    expect(aGiornoISO(d)).toBe('2026-11-28');
  });

  it('accetta stringhe ISO', () => {
    expect(formatData('2026-01-05')).toBe('05/01/2026');
  });
});

describe('giorniDa', () => {
  it('conta i giorni di calendario trascorsi', () => {
    const rif = new Date(2026, 10, 28, 9);
    expect(giorniDa('2026-11-16', rif)).toBe(12);
    expect(giorniDa('2026-11-28', rif)).toBe(0);
    expect(giorniDa('2026-11-30', rif)).toBe(-2);
  });
});

describe('parseDataIt', () => {
  it('interpreta gg/mm/aaaa', () => {
    expect(parseDataIt('05/01/2026')?.getMonth()).toBe(0);
  });
  it('rifiuta date non valide', () => {
    expect(parseDataIt('31/02/2026')).toBeNull();
    expect(parseDataIt('ciao')).toBeNull();
  });
});

describe('saluto', () => {
  it('cambia in base all’ora', () => {
    expect(saluto(new Date(2026, 0, 1, 8))).toBe('Buongiorno');
    expect(saluto(new Date(2026, 0, 1, 15))).toBe('Buon pomeriggio');
    expect(saluto(new Date(2026, 0, 1, 21))).toBe('Buonasera');
  });
});
