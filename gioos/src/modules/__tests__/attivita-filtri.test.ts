import {
  contaFiltriAttivi,
  filtraTask,
  FILTRI_VUOTI,
  ordinaTask,
  taskDiOggi,
  type TaskBase,
} from '../attivita/filtri';

const adesso = new Date(2026, 10, 28, 12);
const t = (p: Partial<TaskBase> & { id: string }): TaskBase => ({
  titolo: p.id,
  area: 'personale',
  scadenza: null,
  priorita: 'media',
  stato: 'da_fare',
  note: '',
  ...p,
});

const lista = [
  t({ id: 'scaduto', scadenza: '2026-11-20', area: 'studio' }),
  t({ id: 'oggi', scadenza: '2026-11-28', priorita: 'alta' }),
  t({ id: 'fatto', scadenza: '2026-11-28', stato: 'fatto' }),
  t({ id: 'futuro', scadenza: '2026-12-02', note: 'comprare latte' }),
  t({ id: 'lontano', scadenza: '2027-01-10' }),
  t({ id: 'senza', priorita: 'bassa' }),
];

describe('filtraTask', () => {
  it('senza filtri restituisce tutto', () => {
    expect(filtraTask(lista, FILTRI_VUOTI, adesso)).toHaveLength(lista.length);
  });
  it('per area, priorità, stato', () => {
    expect(filtraTask(lista, { ...FILTRI_VUOTI, area: 'studio' }, adesso).map((x) => x.id)).toEqual(
      ['scaduto'],
    );
    expect(
      filtraTask(lista, { ...FILTRI_VUOTI, priorita: 'alta' }, adesso).map((x) => x.id),
    ).toEqual(['oggi']);
    expect(filtraTask(lista, { ...FILTRI_VUOTI, stato: 'fatto' }, adesso).map((x) => x.id)).toEqual(
      ['fatto'],
    );
  });
  it('per scadenza', () => {
    expect(
      filtraTask(lista, { ...FILTRI_VUOTI, scadenza: 'scadute' }, adesso).map((x) => x.id),
    ).toEqual(['scaduto']);
    expect(
      filtraTask(lista, { ...FILTRI_VUOTI, scadenza: 'settimana' }, adesso).map((x) => x.id),
    ).toEqual(['oggi', 'fatto', 'futuro']);
    expect(
      filtraTask(lista, { ...FILTRI_VUOTI, scadenza: 'senza' }, adesso).map((x) => x.id),
    ).toEqual(['senza']);
  });
  it('per testo anche nelle note', () => {
    expect(filtraTask(lista, { ...FILTRI_VUOTI, testo: 'LATTE' }, adesso).map((x) => x.id)).toEqual(
      ['futuro'],
    );
  });
  it('conta i filtri attivi', () => {
    expect(contaFiltriAttivi({ ...FILTRI_VUOTI, area: 'studio', scadenza: 'oggi' })).toBe(2);
  });
});

describe('ordinaTask', () => {
  it('aperti per scadenza, poi senza scadenza, poi i fatti', () => {
    expect(ordinaTask(lista).map((x) => x.id)).toEqual([
      'scaduto',
      'oggi',
      'futuro',
      'lontano',
      'senza',
      'fatto',
    ]);
  });
  it('a parità di scadenza conta la priorità', () => {
    const r = ordinaTask([
      t({ id: 'b', scadenza: '2026-12-01', priorita: 'bassa' }),
      t({ id: 'a', scadenza: '2026-12-01', priorita: 'alta' }),
    ]);
    expect(r.map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('taskDiOggi', () => {
  it('separa scaduti e di oggi, esclusi i completati', () => {
    const r = taskDiOggi(lista, adesso);
    expect(r.scaduti.map((x) => x.id)).toEqual(['scaduto']);
    expect(r.oggi.map((x) => x.id)).toEqual(['oggi']);
  });
});
