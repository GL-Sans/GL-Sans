import { azioniRapide, MODULI, moduliPerSezione, raccogliScadenze } from '../registry';

describe('registro dei moduli', () => {
  it('ha id unici', () => {
    const ids = MODULI.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ogni modulo ha nome, colore esadecimale e rotta', () => {
    for (const m of MODULI) {
      expect(m.nome.length).toBeGreaterThan(0);
      expect(m.colore).toMatch(/^#[0-9A-F]{6}$/i);
      expect(m.rotta.startsWith('/')).toBe(true);
    }
  });

  it('la sezione Altro contiene Note, Documenti e Impostazioni', () => {
    expect(moduliPerSezione('altro').map((m) => m.id)).toEqual([
      'note',
      'documenti',
      'impostazioni',
    ]);
  });

  it('le azioni rapide seguono l’ordine previsto', () => {
    expect(azioniRapide().map((a) => a.id)).toEqual([
      'evento',
      'task',
      'nota',
      'allenamento',
      'movimento',
      'interazione',
      'studio',
    ]);
  });

  it('raccoglie le scadenze dai moduli pronti (nessuna per ora)', async () => {
    await expect(raccogliScadenze(new Date(), new Date())).resolves.toEqual([]);
  });
});
