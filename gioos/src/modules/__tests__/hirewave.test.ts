import { serieKpi } from '../lavoro/hirewave/dati';

describe('serieKpi', () => {
  it('raggruppa per nome e ordina per data, ignorando voci non valide', () => {
    const s = serieKpi([
      { tipo: 'kpi', titolo: 'Candidati ', data: '2026-11-10', valore: 20 },
      { tipo: 'kpi', titolo: 'Candidati', data: '2026-11-03', valore: 12 },
      { tipo: 'kpi', titolo: 'Colloqui', data: '2026-11-03', valore: 4 },
      { tipo: 'kpi', titolo: 'Colloqui', data: null, valore: 5 },
      { tipo: 'todo', titolo: 'Candidati', data: '2026-11-01', valore: 1 },
    ]);
    expect(s.get('Candidati')).toEqual([
      { data: '2026-11-03', valore: 12 },
      { data: '2026-11-10', valore: 20 },
    ]);
    expect(s.get('Colloqui')).toHaveLength(1);
  });
});
