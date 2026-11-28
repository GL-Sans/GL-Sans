import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Schema del database locale di GioOS.
 * Ogni tabella ha i campi comuni: id (uuid v4), createdAt, updatedAt (ISO), deletedAt (ISO o null).
 * Nota: nei nomi delle colonne non uso lettere accentate (es. "unita", "qualita").
 */

// ---------- Tipi condivisi ----------

export const AREE = ['folletto', 'hirewave', 'studio', 'salute', 'personale'] as const;
export type Area = (typeof AREE)[number];

export type PrioritaTask = 'alta' | 'media' | 'bassa';
export type StatoTask = 'da_fare' | 'in_corso' | 'fatto';
export type VoceChecklist = { id: string; testo: string; fatto: boolean };

export type EsitoAppuntamento =
  'programmato' | 'venduto' | 'non_venduto' | 'rimandato' | 'annullato';
export type TipoHirewave = 'todo' | 'scadenza' | 'contatto' | 'kpi';

export type StatoConcorso = 'preparazione' | 'iscritto' | 'in_corso' | 'superato' | 'non_superato';
export type FaseConcorso = {
  id: string;
  nome: string;
  data?: string;
  luogo?: string;
  esito?: string;
  deviceEventId?: string;
};

export type TipoAllenamento = 'palestra' | 'corsa' | 'calisthenics' | 'altro';
export type Esercizio = { nome: string; serie: number; ripetizioni: number; pesoKg?: number };
export type TipoPasto = 'colazione' | 'pranzo' | 'cena' | 'spuntino';

export type TipoMovimento = 'entrata' | 'uscita';
export type Relazione = 'amico' | 'famiglia' | 'lavoro' | 'altro';
export type TipoInterazione = 'visto' | 'chiamata' | 'messaggio';
export type FrequenzaAbitudine = 'giornaliera' | 'settimanale';
export type StatoObiettivo = 'attivo' | 'raggiunto' | 'abbandonato';
export type Milestone = { id: string; testo: string; fatto: boolean; data?: string };

// ---------- Campi comuni ----------

const campiComuni = () => ({
  id: text('id').primaryKey(),
  createdAt: text('createdAt')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  updatedAt: text('updatedAt')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`),
  deletedAt: text('deletedAt'),
});

const json = <T>(nome: string) => text(nome, { mode: 'json' }).$type<T>();
const bool = (nome: string) => integer(nome, { mode: 'boolean' });

// ---------- Attività, note, documenti ----------

export const tasks = sqliteTable(
  'tasks',
  {
    ...campiComuni(),
    titolo: text('titolo').notNull(),
    area: text('area').$type<Area>().notNull(),
    /** "YYYY-MM-DD" oppure "YYYY-MM-DDTHH:mm" (ora locale). */
    scadenza: text('scadenza'),
    priorita: text('priorita').$type<PrioritaTask>().notNull().default('media'),
    stato: text('stato').$type<StatoTask>().notNull().default('da_fare'),
    checklist: json<VoceChecklist[]>('checklist').notNull().default([]),
    note: text('note').notNull().default(''),
    completatoIl: text('completatoIl'),
    /** true se l'utente vuole una notifica alla scadenza. */
    notifica: bool('notifica').notNull().default(false),
    notificaId: text('notificaId'),
    goalId: text('goalId'),
  },
  (t) => [
    index('tasks_area_idx').on(t.area),
    index('tasks_scadenza_idx').on(t.scadenza),
    index('tasks_stato_idx').on(t.stato),
    index('tasks_deleted_idx').on(t.deletedAt),
    index('tasks_goal_idx').on(t.goalId),
  ],
);

export const notes = sqliteTable(
  'notes',
  {
    ...campiComuni(),
    titolo: text('titolo').notNull(),
    corpo: text('corpo').notNull().default(''),
    tag: json<string[]>('tag').notNull().default([]),
    area: text('area').$type<Area>(),
    fissata: bool('fissata').notNull().default(false),
  },
  (t) => [
    index('notes_area_idx').on(t.area),
    index('notes_fissata_idx').on(t.fissata),
    index('notes_deleted_idx').on(t.deletedAt),
  ],
);

export const folders = sqliteTable(
  'folders',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    parentId: text('parentId'),
  },
  (t) => [index('folders_parent_idx').on(t.parentId), index('folders_deleted_idx').on(t.deletedAt)],
);

export const documents = sqliteTable(
  'documents',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    cartellaId: text('cartellaId'),
    mime: text('mime').notNull(),
    dimensione: integer('dimensione').notNull(),
    percorsoFile: text('percorsoFile').notNull(),
    tag: json<string[]>('tag').notNull().default([]),
    area: text('area').$type<Area>(),
  },
  (t) => [
    index('documents_cartella_idx').on(t.cartellaId),
    index('documents_area_idx').on(t.area),
    index('documents_deleted_idx').on(t.deletedAt),
  ],
);

// ---------- Lavoro ----------

export const follettoClients = sqliteTable(
  'folletto_clients',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    telefono: text('telefono').notNull().default(''),
    citta: text('citta').notNull().default(''),
    indirizzo: text('indirizzo').notNull().default(''),
    note: text('note').notNull().default(''),
  },
  (t) => [index('folletto_clients_deleted_idx').on(t.deletedAt)],
);

export const follettoAppointments = sqliteTable(
  'folletto_appointments',
  {
    ...campiComuni(),
    clienteId: text('clienteId').notNull(),
    dataOra: text('dataOra').notNull(),
    esito: text('esito').$type<EsitoAppuntamento>().notNull().default('programmato'),
    prodotto: text('prodotto').notNull().default(''),
    importoVendita: real('importoVendita'),
    provvigioneLorda: real('provvigioneLorda'),
    note: text('note').notNull().default(''),
    deviceEventId: text('deviceEventId'),
  },
  (t) => [
    index('folletto_app_cliente_idx').on(t.clienteId),
    index('folletto_app_data_idx').on(t.dataOra),
    index('folletto_app_esito_idx').on(t.esito),
    index('folletto_app_deleted_idx').on(t.deletedAt),
  ],
);

export const hirewaveItems = sqliteTable(
  'hirewave_items',
  {
    ...campiComuni(),
    tipo: text('tipo').$type<TipoHirewave>().notNull(),
    titolo: text('titolo').notNull(),
    data: text('data'),
    valore: real('valore'),
    note: text('note').notNull().default(''),
    /** Per i to-do: completato. */
    fatto: bool('fatto').notNull().default(false),
    /** Per i contatti: telefono o email. */
    contatto: text('contatto').notNull().default(''),
  },
  (t) => [
    index('hirewave_tipo_idx').on(t.tipo),
    index('hirewave_data_idx').on(t.data),
    index('hirewave_deleted_idx').on(t.deletedAt),
  ],
);

// ---------- Studio ----------

export const exams = sqliteTable(
  'exams',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    ente: text('ente').notNull().default(''),
    stato: text('stato').$type<StatoConcorso>().notNull().default('preparazione'),
    fasi: json<FaseConcorso[]>('fasi').notNull().default([]),
    note: text('note').notNull().default(''),
  },
  (t) => [index('exams_stato_idx').on(t.stato), index('exams_deleted_idx').on(t.deletedAt)],
);

export const studySessions = sqliteTable(
  'study_sessions',
  {
    ...campiComuni(),
    examId: text('examId'),
    materia: text('materia').notNull(),
    data: text('data').notNull(),
    durataMinuti: integer('durataMinuti').notNull(),
    note: text('note').notNull().default(''),
  },
  (t) => [
    index('study_sessions_exam_idx').on(t.examId),
    index('study_sessions_data_idx').on(t.data),
    index('study_sessions_deleted_idx').on(t.deletedAt),
  ],
);

export const quizResults = sqliteTable(
  'quiz_results',
  {
    ...campiComuni(),
    examId: text('examId'),
    materia: text('materia').notNull(),
    data: text('data').notNull(),
    corrette: integer('corrette').notNull(),
    totale: integer('totale').notNull(),
    durataMinuti: integer('durataMinuti'),
  },
  (t) => [
    index('quiz_results_exam_idx').on(t.examId),
    index('quiz_results_data_idx').on(t.data),
    index('quiz_results_deleted_idx').on(t.deletedAt),
  ],
);

// ---------- Salute ----------

export const workouts = sqliteTable(
  'workouts',
  {
    ...campiComuni(),
    data: text('data').notNull(),
    tipo: text('tipo').$type<TipoAllenamento>().notNull(),
    durataMinuti: integer('durataMinuti').notNull(),
    esercizi: json<Esercizio[]>('esercizi').notNull().default([]),
    distanzaKm: real('distanzaKm'),
    tempoSecondi: integer('tempoSecondi'),
    sensazione: integer('sensazione').notNull().default(3),
    note: text('note').notNull().default(''),
  },
  (t) => [
    index('workouts_data_idx').on(t.data),
    index('workouts_tipo_idx').on(t.tipo),
    index('workouts_deleted_idx').on(t.deletedAt),
  ],
);

export const workoutTemplates = sqliteTable(
  'workout_templates',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    tipo: text('tipo').$type<TipoAllenamento>().notNull(),
    esercizi: json<Esercizio[]>('esercizi').notNull().default([]),
  },
  (t) => [index('workout_templates_deleted_idx').on(t.deletedAt)],
);

export const physicalTests = sqliteTable(
  'physical_tests',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    data: text('data').notNull(),
    valore: real('valore').notNull(),
    unita: text('unita').notNull(),
    obiettivo: real('obiettivo'),
    miglioreAlto: bool('miglioreAlto').notNull().default(true),
  },
  (t) => [
    index('physical_tests_nome_idx').on(t.nome),
    index('physical_tests_data_idx').on(t.data),
    index('physical_tests_deleted_idx').on(t.deletedAt),
  ],
);

export const meals = sqliteTable(
  'meals',
  {
    ...campiComuni(),
    data: text('data').notNull(),
    pasto: text('pasto').$type<TipoPasto>().notNull(),
    descrizione: text('descrizione').notNull(),
  },
  (t) => [index('meals_data_idx').on(t.data), index('meals_deleted_idx').on(t.deletedAt)],
);

export const sleep = sqliteTable(
  'sleep',
  {
    ...campiComuni(),
    data: text('data').notNull(),
    ore: real('ore').notNull(),
    qualita: integer('qualita').notNull(),
  },
  (t) => [index('sleep_data_idx').on(t.data), index('sleep_deleted_idx').on(t.deletedAt)],
);

export const body = sqliteTable(
  'body',
  {
    ...campiComuni(),
    data: text('data').notNull(),
    pesoKg: real('pesoKg').notNull(),
  },
  (t) => [index('body_data_idx').on(t.data), index('body_deleted_idx').on(t.deletedAt)],
);

// ---------- Vita personale ----------

export const transactions = sqliteTable(
  'transactions',
  {
    ...campiComuni(),
    data: text('data').notNull(),
    tipo: text('tipo').$type<TipoMovimento>().notNull(),
    importo: real('importo').notNull(),
    categoria: text('categoria').notNull(),
    conto: text('conto').notNull(),
    note: text('note').notNull().default(''),
  },
  (t) => [
    index('transactions_data_idx').on(t.data),
    index('transactions_categoria_idx').on(t.categoria),
    index('transactions_deleted_idx').on(t.deletedAt),
  ],
);

export const budgets = sqliteTable(
  'budgets',
  {
    ...campiComuni(),
    mese: text('mese').notNull(),
    categoria: text('categoria').notNull(),
    limite: real('limite').notNull(),
  },
  (t) => [index('budgets_mese_idx').on(t.mese), index('budgets_deleted_idx').on(t.deletedAt)],
);

export const savingsGoals = sqliteTable(
  'savings_goals',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    obiettivo: real('obiettivo').notNull(),
    accumulato: real('accumulato').notNull().default(0),
    scadenza: text('scadenza'),
  },
  (t) => [
    index('savings_goals_scadenza_idx').on(t.scadenza),
    index('savings_goals_deleted_idx').on(t.deletedAt),
  ],
);

export const people = sqliteTable(
  'people',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    relazione: text('relazione').$type<Relazione>().notNull().default('amico'),
    telefono: text('telefono'),
    compleanno: text('compleanno'),
    frequenzaGiorni: integer('frequenzaGiorni').notNull().default(14),
    ultimoContatto: text('ultimoContatto'),
    note: text('note').notNull().default(''),
  },
  (t) => [
    index('people_ultimo_idx').on(t.ultimoContatto),
    index('people_compleanno_idx').on(t.compleanno),
    index('people_deleted_idx').on(t.deletedAt),
  ],
);

export const interactions = sqliteTable(
  'interactions',
  {
    ...campiComuni(),
    personId: text('personId').notNull(),
    data: text('data').notNull(),
    tipo: text('tipo').$type<TipoInterazione>().notNull(),
    note: text('note').notNull().default(''),
  },
  (t) => [
    index('interactions_person_idx').on(t.personId),
    index('interactions_data_idx').on(t.data),
    index('interactions_deleted_idx').on(t.deletedAt),
  ],
);

export const habits = sqliteTable(
  'habits',
  {
    ...campiComuni(),
    nome: text('nome').notNull(),
    area: text('area').$type<Area>().notNull(),
    frequenza: text('frequenza').$type<FrequenzaAbitudine>().notNull().default('giornaliera'),
    obiettivoSettimanale: integer('obiettivoSettimanale'),
    orarioPromemoria: text('orarioPromemoria'),
    attiva: bool('attiva').notNull().default(true),
  },
  (t) => [
    index('habits_area_idx').on(t.area),
    index('habits_attiva_idx').on(t.attiva),
    index('habits_deleted_idx').on(t.deletedAt),
  ],
);

export const habitLogs = sqliteTable(
  'habit_logs',
  {
    ...campiComuni(),
    habitId: text('habitId').notNull(),
    data: text('data').notNull(),
  },
  (t) => [
    uniqueIndex('habit_logs_habit_data_uq').on(t.habitId, t.data),
    index('habit_logs_data_idx').on(t.data),
    index('habit_logs_deleted_idx').on(t.deletedAt),
  ],
);

export const goals = sqliteTable(
  'goals',
  {
    ...campiComuni(),
    titolo: text('titolo').notNull(),
    area: text('area').$type<Area>().notNull(),
    scadenza: text('scadenza'),
    stato: text('stato').$type<StatoObiettivo>().notNull().default('attivo'),
    milestone: json<Milestone[]>('milestone').notNull().default([]),
    perche: text('perche').notNull().default(''),
  },
  (t) => [
    index('goals_area_idx').on(t.area),
    index('goals_stato_idx').on(t.stato),
    index('goals_scadenza_idx').on(t.scadenza),
    index('goals_deleted_idx').on(t.deletedAt),
  ],
);

// ---------- Impostazioni ----------

export const settings = sqliteTable(
  'settings',
  {
    ...campiComuni(),
    chiave: text('chiave').notNull(),
    valore: text('valore').notNull(),
  },
  (t) => [
    uniqueIndex('settings_chiave_uq').on(t.chiave),
    index('settings_deleted_idx').on(t.deletedAt),
  ],
);

/** Tutte le tabelle, nell'ordine usato da backup e cestino. */
export const TABELLE = {
  tasks,
  notes,
  folders,
  documents,
  folletto_clients: follettoClients,
  folletto_appointments: follettoAppointments,
  hirewave_items: hirewaveItems,
  exams,
  study_sessions: studySessions,
  quiz_results: quizResults,
  workouts,
  workout_templates: workoutTemplates,
  physical_tests: physicalTests,
  meals,
  sleep,
  body,
  transactions,
  budgets,
  savings_goals: savingsGoals,
  people,
  interactions,
  habits,
  habit_logs: habitLogs,
  goals,
  settings,
} as const;

export type NomeTabella = keyof typeof TABELLE;
