import { calcolaNetto, statisticheFolletto, type AppuntamentoBase } from '../folletto';

describe('calcolaNetto', () => {
  it('usa i valori predefiniti 78% e 23%', () => {
    // 1000 − 1000 × 0,78 × 0,23 = 1000 − 179,40
    expect(calcolaNetto(1000)).toBe(820.6);
  });
  it('accetta percentuali personalizzate', () => {
    expect(calcolaNetto(500, 100, 20)).toBe(400);
    expect(calcolaNetto(250, 78, 0)).toBe(250);
  });
  it('arrotonda ai centesimi', () => {
    expect(calcolaNetto(333.33)).toBe(273.53);
  });
  it('zero e valori non validi', () => {
    expect(calcolaNetto(0)).toBe(0);
    expect(calcolaNetto(Number.NaN)).toBe(0);
  });
});

describe('statisticheFolletto', () => {
  const a = (
    giorno: number,
    esito: AppuntamentoBase['esito'],
    lordo: number | null = null,
    importo: number | null = null,
  ): AppuntamentoBase => ({
    dataOra: new Date(2026, 10, giorno, 18).toISOString(),
    esito,
    provvigioneLorda: lordo,
    importoVendita: importo,
  });
  const elenco = [
    a(2, 'venduto', 400, 2000),
    a(3, 'non_venduto'),
    a(5, 'venduto', 600, 2500),
    a(6, 'annullato'),
    a(9, 'programmato'),
    a(10, 'rimandato'),
    a(20, 'non_venduto'),
  ];

  it('calcola dimostrazioni, vendite, conversione e provvigioni nel periodo', () => {
    const s = statisticheFolletto(elenco, new Date(2026, 10, 1), new Date(2026, 10, 15));
    expect(s.appuntamenti).toBe(6);
    expect(s.dimostrazioni).toBe(3);
    expect(s.vendite).toBe(2);
    expect(s.conversione).toBeCloseTo(2 / 3);
    expect(s.fatturato).toBe(4500);
    expect(s.lordo).toBe(1000);
    expect(s.netto).toBe(820.6);
    expect([s.programmati, s.rimandati, s.annullati]).toEqual([1, 1, 1]);
  });
  it('periodo vuoto', () => {
    const s = statisticheFolletto(elenco, new Date(2027, 0, 1), new Date(2027, 1, 1));
    expect(s.dimostrazioni).toBe(0);
    expect(s.conversione).toBe(0);
    expect(s.netto).toBe(0);
  });
});
