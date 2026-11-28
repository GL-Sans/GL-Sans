import type { EsitoAppuntamento } from '@/db/schema';

/** Arrotonda ai centesimi. */
export function centesimi(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

/**
 * Provvigione netta:
 * netto = lordo − (lordo × percentualeImponibile × aliquotaRitenuta)
 * con le percentuali espresse come numeri da 0 a 100 (predefiniti 78 e 23).
 */
export function calcolaNetto(
  lordo: number,
  percentualeImponibile = 78,
  aliquotaRitenuta = 23,
): number {
  if (!Number.isFinite(lordo)) return 0;
  const ritenuta = lordo * (percentualeImponibile / 100) * (aliquotaRitenuta / 100);
  return centesimi(lordo - ritenuta);
}

export type AppuntamentoBase = {
  dataOra: string;
  esito: EsitoAppuntamento;
  importoVendita: number | null;
  provvigioneLorda: number | null;
};

export type StatisticheFolletto = {
  appuntamenti: number;
  /** Dimostrazioni effettivamente svolte (vendute o non vendute). */
  dimostrazioni: number;
  vendite: number;
  /** Vendite / dimostrazioni, da 0 a 1 (0 se nessuna dimostrazione). */
  conversione: number;
  fatturato: number;
  lordo: number;
  netto: number;
  programmati: number;
  rimandati: number;
  annullati: number;
};

export function statisticheFolletto(
  elenco: AppuntamentoBase[],
  da: Date,
  a: Date,
  percentualeImponibile = 78,
  aliquotaRitenuta = 23,
): StatisticheFolletto {
  const nel = elenco.filter((x) => {
    const t = new Date(x.dataOra).getTime();
    return t >= da.getTime() && t < a.getTime();
  });
  const conta = (e: EsitoAppuntamento) => nel.filter((x) => x.esito === e).length;
  const vendite = conta('venduto');
  const dimostrazioni = vendite + conta('non_venduto');
  const venduti = nel.filter((x) => x.esito === 'venduto');
  const lordo = centesimi(venduti.reduce((s, x) => s + (x.provvigioneLorda ?? 0), 0));
  return {
    appuntamenti: nel.length,
    dimostrazioni,
    vendite,
    conversione: dimostrazioni > 0 ? vendite / dimostrazioni : 0,
    fatturato: centesimi(venduti.reduce((s, x) => s + (x.importoVendita ?? 0), 0)),
    lordo,
    netto: calcolaNetto(lordo, percentualeImponibile, aliquotaRitenuta),
    programmati: conta('programmato'),
    rimandati: conta('rimandato'),
    annullati: conta('annullato'),
  };
}
