export type NodoCartella = { id: string; nome: string; parentId: string | null };

/** Percorso dalla radice alla cartella indicata (inclusa). */
export function antenati<T extends NodoCartella>(cartelle: T[], id: string | null): T[] {
  const perId = new Map(cartelle.map((c) => [c.id, c]));
  const percorso: T[] = [];
  const visti = new Set<string>();
  let corrente = id ? perId.get(id) : undefined;
  while (corrente && !visti.has(corrente.id)) {
    visti.add(corrente.id);
    percorso.unshift(corrente);
    corrente = corrente.parentId ? perId.get(corrente.parentId) : undefined;
  }
  return percorso;
}

/** Id di tutte le sottocartelle (a qualsiasi profondità). */
export function discendenti(cartelle: NodoCartella[], id: string): Set<string> {
  const figli = new Map<string, string[]>();
  for (const c of cartelle)
    if (c.parentId) figli.set(c.parentId, [...(figli.get(c.parentId) ?? []), c.id]);
  const risultato = new Set<string>();
  const coda = [...(figli.get(id) ?? [])];
  while (coda.length > 0) {
    const x = coda.pop();
    if (x === undefined || risultato.has(x)) continue;
    risultato.add(x);
    coda.push(...(figli.get(x) ?? []));
  }
  return risultato;
}

/** Una cartella non può essere spostata dentro sé stessa o in una sua sottocartella. */
export function puoSpostareCartella(
  cartelle: NodoCartella[],
  id: string,
  destinazione: string | null,
): boolean {
  if (destinazione === null) return true;
  if (destinazione === id) return false;
  return !discendenti(cartelle, id).has(destinazione);
}

/** Elenco piatto con profondità, per il selettore di destinazione. */
export function alberoPiatto<T extends NodoCartella>(
  cartelle: T[],
): { cartella: T; profondita: number }[] {
  const figli = new Map<string | null, T[]>();
  for (const c of cartelle) figli.set(c.parentId, [...(figli.get(c.parentId) ?? []), c]);
  for (const l of figli.values()) l.sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
  const risultato: { cartella: T; profondita: number }[] = [];
  const visita = (parent: string | null, p: number, visti: Set<string>) => {
    for (const c of figli.get(parent) ?? []) {
      if (visti.has(c.id)) continue;
      visti.add(c.id);
      risultato.push({ cartella: c, profondita: p });
      visita(c.id, p + 1, visti);
    }
  };
  visita(null, 0, new Set());
  return risultato;
}
