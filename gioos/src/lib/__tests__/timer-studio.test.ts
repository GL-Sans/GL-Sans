import {
  mediaPerMateria,
  minutiPerMateria,
  minutiPerSettimana,
  ordinaFasi,
  percentuale,
  prossimaFase,
  seriePerMateria,
} from '../studio';
import {
  attivo,
  avvia,
  formatDurata,
  formatMinuti,
  inCorso,
  minutiDa,
  pausa,
  TIMER_FERMO,
  trascorsoMs,
} from '../timer';

describe('timer di studio', () => {
  it('conta dall’orario di inizio, anche “in background”', () => {
    const t0 = 1_000_000;
    let t = avvia(TIMER_FERMO, t0);
    expect(inCorso(t)).toBe(true);
    // 25 minuti dopo, senza nessun aggiornamento intermedio
    expect(trascorsoMs(t, t0 + 25 * 60000)).toBe(25 * 60000);
    t = pausa(t, t0 + 25 * 60000);
    expect(inCorso(t)).toBe(false);
    expect(attivo(t)).toBe(true);
    expect(trascorsoMs(t, t0 + 99 * 60000)).toBe(25 * 60000);
    t = avvia(t, t0 + 60 * 60000);
    expect(trascorsoMs(t, t0 + 65 * 60000)).toBe(30 * 60000);
    expect(t.avviatoIlMs).toBe(t0);
  });
  it('avvia e pausa sono idempotenti', () => {
    const t = avvia(TIMER_FERMO, 10);
    expect(avvia(t, 50)).toBe(t);
    expect(pausa(TIMER_FERMO, 50)).toBe(TIMER_FERMO);
  });
  it('formati', () => {
    expect(formatDurata(65_000)).toBe('01:05');
    expect(formatDurata(3_909_000)).toBe('1:05:09');
    expect(minutiDa(20_000)).toBe(1);
    expect(minutiDa(0)).toBe(0);
    expect(minutiDa(95 * 60000)).toBe(95);
    expect(formatMinuti(45)).toBe('45 min');
    expect(formatMinuti(90)).toBe('1 h 30 min');
    expect(formatMinuti(120)).toBe('2 h');
  });
});

describe('statistiche di studio', () => {
  const oggi = new Date(2026, 10, 28); // sabato
  const sessioni = [
    { data: '2026-11-23', materia: 'Diritto', durataMinuti: 60 },
    { data: '2026-11-28', materia: 'Logica', durataMinuti: 30 },
    { data: '2026-11-20', materia: 'Diritto', durataMinuti: 90 },
    { data: '2026-10-05', materia: 'Diritto', durataMinuti: 40 },
  ];
  it('minuti per settimana (lunedì–domenica)', () => {
    const r = minutiPerSettimana(sessioni, 2, oggi);
    expect(r.map((x) => x.minuti)).toEqual([90, 90]);
    expect(r[1]?.inizio).toEqual(new Date(2026, 10, 23));
  });
  it('minuti per materia nel periodo', () => {
    expect(minutiPerMateria(sessioni, new Date(2026, 10, 1), new Date(2026, 11, 1))).toEqual([
      { materia: 'Diritto', minuti: 150 },
      { materia: 'Logica', minuti: 30 },
    ]);
  });
  it('quiz', () => {
    const quiz = [
      { data: '2026-11-02', materia: 'Logica', corrette: 30, totale: 40 },
      { data: '2026-11-01', materia: 'Logica', corrette: 20, totale: 40 },
      { data: '2026-11-03', materia: 'Diritto', corrette: 9, totale: 10 },
    ];
    expect(percentuale(1, 3)).toBe(33.3);
    expect(
      seriePerMateria(quiz)
        .get('Logica')
        ?.map((p) => p.percentuale),
    ).toEqual([50, 75]);
    expect(mediaPerMateria(quiz)).toEqual([
      { materia: 'Diritto', numero: 1, percentuale: 90 },
      { materia: 'Logica', numero: 2, percentuale: 62.5 },
    ]);
  });
  it('prossima fase e ordinamento', () => {
    const fasi = [
      { id: '1', nome: 'Orale', data: '2027-03-01' },
      { id: '2', nome: 'Preselettiva', data: '2026-11-10' },
      { id: '3', nome: 'Scritto', data: '2026-12-15T09:00' },
      { id: '4', nome: 'Da definire' },
    ];
    expect(prossimaFase(fasi, oggi)?.nome).toBe('Scritto');
    expect(ordinaFasi(fasi).map((f) => f.nome)).toEqual([
      'Preselettiva',
      'Scritto',
      'Orale',
      'Da definire',
    ]);
  });
});
