import {
  allenamentiSettimana,
  formatPasso,
  formatTempo,
  media,
  parseTempo,
  passoSecondiKm,
  riepilogoTest,
  serieUltimiGiorni,
} from '../salute';

describe('test fisici', () => {
  const m = (
    nome: string,
    data: string,
    valore: number,
    miglioreAlto = true,
    obiettivo: number | null = null,
  ) => ({ nome, data, valore, unita: 'x', obiettivo, miglioreAlto });
  it('record personale (più alto o più basso è meglio) e obiettivo', () => {
    const r = riepilogoTest([
      m('Trazioni', '2026-10-01', 10, true, 15),
      m('Trazioni', '2026-11-01', 13, true),
      m('Trazioni', '2026-11-20', 12, true),
      m('5 km', '2026-10-01', 1500, false, 1440),
      m('5 km', '2026-11-01', 1430, false),
    ]);
    const trazioni = r.find((x) => x.nome === 'Trazioni');
    expect(trazioni?.record.valore).toBe(13);
    expect(trazioni?.ultimo.valore).toBe(12);
    expect(trazioni?.obiettivo).toBe(15);
    expect(trazioni?.raggiunto).toBe(false);
    const corsa = r.find((x) => x.nome === '5 km');
    expect(corsa?.record.valore).toBe(1430);
    expect(corsa?.raggiunto).toBe(true);
    expect(r.map((x) => x.nome)).toEqual(['5 km', 'Trazioni']);
  });
});

describe('corsa', () => {
  it('passo e tempi', () => {
    expect(passoSecondiKm(5, 1500)).toBe(300);
    expect(formatPasso(312)).toBe('5:12 /km');
    expect(passoSecondiKm(0, 100)).toBeNull();
    expect(parseTempo('25:30')).toBe(1530);
    expect(parseTempo('1:02:03')).toBe(3723);
    expect(parseTempo('25:75')).toBeNull();
    expect(parseTempo('abc')).toBeNull();
    expect(formatTempo(1530)).toBe('25:30');
    expect(formatTempo(3723)).toBe('1:02:03');
  });
});

describe('serie e settimane', () => {
  const oggi = new Date(2026, 10, 28);
  it('allenamenti della settimana corrente', () => {
    const w = [
      { data: '2026-11-23' },
      { data: '2026-11-29' },
      { data: '2026-11-22' },
      { data: '2026-11-30' },
    ];
    expect(allenamentiSettimana(w, oggi).map((x) => x.data)).toEqual(['2026-11-23', '2026-11-29']);
  });
  it('ultimi N giorni, un valore per giorno', () => {
    const s = serieUltimiGiorni(
      [
        { data: '2026-11-28', valore: 78 },
        { data: '2026-10-01', valore: 80 },
        { data: '2026-11-27', valore: 78.4 },
        { data: '2026-11-27', valore: 78.2 },
      ],
      30,
      oggi,
    );
    expect(s.map((p) => [p.data, p.valore])).toEqual([
      ['2026-11-27', 78.2],
      ['2026-11-28', 78],
    ]);
  });
  it('media', () => {
    expect(media([7, 8, 6])).toBe(7);
    expect(media([])).toBeNull();
  });
});
