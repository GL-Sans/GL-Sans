// Converte le migrazioni SQL generate da drizzle-kit in un modulo TypeScript
// (src/db/migrations/migrations.ts) importabile sia dall'app sia dai test,
// senza plugin Babel per i file .sql.
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const cartella = join(radice, 'src', 'db', 'migrations');
const journal = JSON.parse(readFileSync(join(cartella, 'meta', '_journal.json'), 'utf8'));

const voci = journal.entries.map((e) => {
  const sqlText = readFileSync(join(cartella, `${e.tag}.sql`), 'utf8');
  return `    m${String(e.idx).padStart(4, '0')}: ${JSON.stringify(sqlText)},`;
});

const contenuto = `// File generato da scripts/bundle-migrazioni.mjs: non modificarlo a mano.
// Rigeneralo con: npm run db:generate

export const SCHEMA_VERSION = ${journal.entries.length};

const migrations = {
  journal: ${JSON.stringify({ entries: journal.entries }, null, 2).replace(/\n/g, '\n  ')},
  migrations: {
${voci.join('\n')}
  },
};

export default migrations;
`;

writeFileSync(join(cartella, 'migrations.ts'), contenuto);
const jsGenerato = join(cartella, 'migrations.js');
if (existsSync(jsGenerato)) rmSync(jsGenerato);
console.log(`Migrazioni impacchettate: ${journal.entries.length}`);
