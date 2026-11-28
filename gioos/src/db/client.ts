import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

export const NOME_DATABASE = 'gioos.db';

/** Connessione SQLite nativa (con listener dei cambiamenti per useLiveQuery). */
export const sqlite = openDatabaseSync(NOME_DATABASE, { enableChangeListener: true });
sqlite.execSync('PRAGMA journal_mode = WAL;');

/** Client drizzle tipizzato con tutto lo schema. */
export const db = drizzle(sqlite, { schema });

export type Db = typeof db;
