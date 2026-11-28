/** Ordine predefinito dei widget della Home (come da specifica). */
export const ORDINE_PREDEFINITO = [
  'oggi',
  'attivita',
  'abitudini',
  'allenamento',
  'persone',
  'scadenze',
  'soldi',
  'obiettivi',
  'backup',
];

export type PreferenzaWidget = { id: string; visibile: boolean };

/**
 * Unisce le preferenze salvate con i widget disponibili: mantiene l'ordine salvato,
 * scarta i widget non più disponibili e aggiunge in fondo (visibili, nell'ordine predefinito) i nuovi.
 */
export function risolviWidget(
  disponibili: string[],
  salvati: PreferenzaWidget[],
): PreferenzaWidget[] {
  const insieme = new Set(disponibili);
  const risultato = salvati.filter(
    (s, i) => insieme.has(s.id) && salvati.findIndex((x) => x.id === s.id) === i,
  );
  const presenti = new Set(risultato.map((r) => r.id));
  const nuovi = disponibili
    .filter((id) => !presenti.has(id))
    .sort((a, b) => {
      const ia = ORDINE_PREDEFINITO.indexOf(a);
      const ib = ORDINE_PREDEFINITO.indexOf(b);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    })
    .map((id) => ({ id, visibile: true }));
  if (salvati.length === 0) return nuovi;
  return [...risultato, ...nuovi];
}

export function sposta(
  lista: PreferenzaWidget[],
  indice: number,
  verso: -1 | 1,
): PreferenzaWidget[] {
  const j = indice + verso;
  if (j < 0 || j >= lista.length) return lista;
  const copia = [...lista];
  const a = copia[indice];
  const b = copia[j];
  if (!a || !b) return lista;
  copia[indice] = b;
  copia[j] = a;
  return copia;
}
