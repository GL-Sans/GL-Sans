import { addMonths, format } from 'date-fns';

import { formatCon } from './date';
import { centesimi } from './folletto';
import { formatNumero } from './valuta';

export type Movimento = {
  data: string;
  tipo: 'entrata' | 'uscita';
  importo: number;
  categoria: string;
  conto: string;
  note: string;
};
export type Budget = { mese: string; categoria: string; limite: number };

/** "YYYY-MM" di una data. */
export function chiaveMese(d: Date): string {
  return format(d, 'yyyy-MM');
}

export function delMese<T extends { data: string }>(movimenti: T[], mese: string): T[] {
  return movimenti.filter((m) => m.data.slice(0, 7) === mese);
}

export function riepilogoMese(movimenti: Movimento[], mese: string) {
  const lista = delMese(movimenti, mese);
  const entrate = centesimi(
    lista.filter((m) => m.tipo === 'entrata').reduce((s, m) => s + m.importo, 0),
  );
  const uscite = centesimi(
    lista.filter((m) => m.tipo === 'uscita').reduce((s, m) => s + m.importo, 0),
  );
  const perCategoria = new Map<string, number>();
  for (const m of lista.filter((x) => x.tipo === 'uscita'))
    perCategoria.set(m.categoria, centesimi((perCategoria.get(m.categoria) ?? 0) + m.importo));
  return {
    entrate,
    uscite,
    saldo: centesimi(entrate - uscite),
    usciteCategorie: [...perCategoria.entries()]
      .map(([categoria, totale]) => ({ categoria, totale }))
      .sort((a, b) => b.totale - a.totale),
  };
}

/** Stato dei budget del mese: speso, residuo e sforamento. */
export function statoBudget<B extends Budget>(budget: B[], movimenti: Movimento[], mese: string) {
  const { usciteCategorie } = riepilogoMese(movimenti, mese);
  const spesa = new Map(usciteCategorie.map((c) => [c.categoria, c.totale]));
  return budget
    .filter((b) => b.mese === mese)
    .map((b) => {
      const speso = spesa.get(b.categoria) ?? 0;
      return {
        ...b,
        speso,
        residuo: centesimi(b.limite - speso),
        sforato: speso > b.limite,
        quota: b.limite > 0 ? speso / b.limite : 0,
      };
    })
    .sort((a, b) => b.quota - a.quota);
}

/** Entrate, uscite e saldo degli ultimi `mesi` mesi (dal più vecchio). */
export function serieMensile(movimenti: Movimento[], mesi: number, oggi: Date = new Date()) {
  return Array.from({ length: mesi }, (_, i) => {
    const d = addMonths(oggi, i - mesi + 1);
    const r = riepilogoMese(movimenti, chiaveMese(d));
    return { mese: chiaveMese(d), etichetta: formatCon(d, 'MMM'), ...r };
  });
}

function cellaCsv(v: string): string {
  return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** CSV compatibile con Excel in italiano: separatore ";", decimali con la virgola, date gg/mm/aaaa. */
export function movimentiInCsv(movimenti: Movimento[]): string {
  const intestazione = ['Data', 'Tipo', 'Importo', 'Categoria', 'Conto', 'Note'];
  const righe = [...movimenti]
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((m) => {
      const [y, mo, d] = m.data.slice(0, 10).split('-');
      const importo = formatNumero(m.tipo === 'uscita' ? -m.importo : m.importo, 2).replace(
        /\./g,
        '',
      );
      return [
        `${d}/${mo}/${y}`,
        m.tipo === 'entrata' ? 'Entrata' : 'Uscita',
        importo,
        m.categoria,
        m.conto,
        m.note,
      ]
        .map(cellaCsv)
        .join(';');
    });
  return `﻿${[intestazione.join(';'), ...righe].join('\r\n')}\r\n`;
}
