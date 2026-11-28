/**
 * Formattazione dell'euro nel formato it-IT con separatore delle migliaia sempre presente:
 * 1234.56 → "1.234,56 €". Implementata a mano perché il formato CLDR italiano
 * non raggruppa i numeri a 4 cifre ("1234,56 €") e Hermes/Node non sono coerenti.
 */
export function formatNumero(valore: number, decimali = 2): string {
  if (!Number.isFinite(valore)) return '—';
  const negativo = valore < 0;
  const [intera = '0', decimale] = Math.abs(valore).toFixed(decimali).split('.');
  const raggruppata = intera.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const testo = decimale !== undefined ? `${raggruppata},${decimale}` : raggruppata;
  return negativo && Number(testo.replace(/\./g, '').replace(',', '.')) !== 0 ? `-${testo}` : testo;
}

export function formatEuro(valore: number): string {
  const numero = formatNumero(valore, 2);
  return numero === '—' ? numero : `${numero} €`;
}

/** Converte un testo inserito dall'utente ("1.234,56", "12,5", "12.5", "1234") in numero. */
export function parseEuro(testo: string): number | null {
  const pulito = testo.replace(/[€\s]/g, '').trim();
  if (pulito === '') return null;
  let normalizzato: string;
  if (pulito.includes(',')) {
    normalizzato = pulito.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(pulito)) {
    normalizzato = pulito.replace(/\./g, '');
  } else {
    normalizzato = pulito;
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalizzato)) return null;
  const n = Number(normalizzato);
  return Number.isFinite(n) ? n : null;
}

/** Interpreta un numero scritto all'italiana ("12,5", "1.234"). */
export const parseNumero = parseEuro;
