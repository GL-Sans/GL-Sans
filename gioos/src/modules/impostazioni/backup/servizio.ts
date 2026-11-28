import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';

import { creaBackup, sostituisciDatabase } from '@/db/backup';
import { leggiImpostazione, salvaImpostazione } from '@/db/impostazioni';
import { cartellaArchivio, fileArchivio, scriviNellArchivio } from '@/lib/archivio';
import { base64ToBytes, bytesToBase64 } from '@/lib/base64';
import {
  backupDaEliminare,
  backupNecessario,
  interpretaBackup,
  nomeFileBackup,
  type FileBackup,
} from '@/lib/backup';
import { cifra, decifra, eBustaCifrata, type BustaCifrata } from '@/lib/crypto';
import { notificaCambioCalendario } from '@/modules/calendario/stato';
import { riprogrammaNotifiche } from '@/modules/notifiche-app';

const CHIAVE_PASSWORD_AUTOMATICA = 'gioos.backup.password';
const CARTELLA_SICUREZZA = 'backup-sicurezza';

async function leggiDocumento(percorso: string): Promise<string | null> {
  const f = fileArchivio(percorso);
  if (!f.exists) return null;
  return bytesToBase64(await f.bytes());
}

/** Contenuto del file di backup (JSON, oppure busta cifrata se c'è la password). */
export async function generaBackup(
  password: string | null,
): Promise<{ nome: string; testo: string; mime: string }> {
  const backup = await creaBackup(leggiDocumento);
  const json = JSON.stringify(backup);
  const adesso = new Date();
  if (password) {
    return {
      nome: nomeFileBackup(adesso, true),
      testo: JSON.stringify(await cifra(json, password)),
      mime: 'application/octet-stream',
    };
  }
  return { nome: nomeFileBackup(adesso, false), testo: json, mime: 'application/json' };
}

/** Esporta e apre la condivisione (Drive, email, Download…). */
export async function esportaECondividi(password: string | null): Promise<string> {
  const { nome, testo, mime } = await generaBackup(password);
  const f = new File(Paths.cache, nome);
  if (f.exists) f.delete();
  f.create();
  f.write(testo);
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: 'Salva il backup di GioOS' });
  await salvaImpostazione('ultimoBackup', new Date().toISOString());
  return nome;
}

/** Fa scegliere una volta la cartella del telefono per i backup automatici (es. Download/GioOS). */
export async function scegliCartellaBackup(): Promise<string> {
  const dir = await Directory.pickDirectoryAsync();
  await salvaImpostazione('cartellaBackup', dir.uri);
  return dir.uri;
}

/** Scrive un backup nella cartella scelta e tiene solo gli ultimi 5. */
export async function salvaNellaCartella(): Promise<string> {
  const uri = await leggiImpostazione('cartellaBackup');
  if (!uri) throw new Error('Nessuna cartella scelta per i backup');
  const password = await SecureStore.getItemAsync(CHIAVE_PASSWORD_AUTOMATICA);
  const { nome, testo, mime } = await generaBackup(password);
  const dir = new Directory(uri);
  const f = dir.createFile(nome, mime);
  f.write(testo);
  const esistenti = dir.list().filter((x): x is File => x instanceof File);
  const daEliminare = new Set(
    backupDaEliminare(
      esistenti.map((x) => x.name),
      5,
    ),
  );
  for (const x of esistenti) if (daEliminare.has(x.name)) x.delete();
  await salvaImpostazione('ultimoBackup', new Date().toISOString());
  await salvaImpostazione('erroreBackupAutomatico', null);
  return nome;
}

/** All'apertura dell'app: se è passata una settimana dall'ultimo backup, ne scrive uno nella cartella. */
export async function backupAutomaticoSeServe(): Promise<void> {
  const [uri, ultimo] = await Promise.all([
    leggiImpostazione('cartellaBackup'),
    leggiImpostazione('ultimoBackup'),
  ]);
  if (!uri || !backupNecessario(ultimo)) return;
  try {
    await salvaNellaCartella();
  } catch (e) {
    await salvaImpostazione('erroreBackupAutomatico', e instanceof Error ? e.message : String(e));
  }
}

export async function impostaPasswordAutomatica(password: string | null): Promise<void> {
  if (password) await SecureStore.setItemAsync(CHIAVE_PASSWORD_AUTOMATICA, password);
  else await SecureStore.deleteItemAsync(CHIAVE_PASSWORD_AUTOMATICA);
}

export async function haPasswordAutomatica(): Promise<boolean> {
  return (await SecureStore.getItemAsync(CHIAVE_PASSWORD_AUTOMATICA)) !== null;
}

// ---------- Import ----------

export type FileLetto = { nome: string; contenuto: unknown };

/** Fa scegliere un file e ne legge il JSON. Restituisce null se annullato. */
export async function scegliFileBackup(): Promise<FileLetto | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled) return null;
  const a = r.assets[0];
  if (!a) return null;
  const testo = await new File(a.uri).text();
  try {
    return { nome: a.name, contenuto: JSON.parse(testo) };
  } catch {
    throw new Error('Il file non è un backup di GioOS leggibile');
  }
}

export function richiedePassword(f: FileLetto): f is FileLetto & { contenuto: BustaCifrata } {
  return eBustaCifrata(f.contenuto);
}

/** Decifra (se serve), valida e migra. */
export async function preparaImport(f: FileLetto, password: string | null): Promise<FileBackup> {
  let dati = f.contenuto;
  if (eBustaCifrata(dati)) {
    if (!password) throw new Error('Serve la password del backup');
    dati = JSON.parse(await decifra(dati, password)) as unknown;
  }
  return interpretaBackup(dati);
}

/** Backup di sicurezza dello stato attuale, prima di un import (tiene gli ultimi 3). */
export async function backupDiSicurezza(): Promise<string> {
  const dir = new Directory(Paths.document, CARTELLA_SICUREZZA);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const { nome, testo } = await generaBackup(null);
  const f = new File(dir, nome);
  if (f.exists) f.delete();
  f.create();
  f.write(testo);
  const esistenti = dir.list().filter((x): x is File => x instanceof File);
  const daEliminare = new Set(
    backupDaEliminare(
      esistenti.map((x) => x.name),
      3,
    ),
  );
  for (const x of esistenti) if (daEliminare.has(x.name)) x.delete();
  return f.uri;
}

/** Sostituzione completa: backup di sicurezza, database, documenti, notifiche. */
export async function eseguiImport(backup: FileBackup): Promise<void> {
  await backupDiSicurezza();
  await sostituisciDatabase(backup);
  const archivio = cartellaArchivio();
  for (const x of archivio.list()) x.delete();
  for (const d of backup.documenti) scriviNellArchivio(d.percorso, base64ToBytes(d.base64));
  await riprogrammaNotifiche();
  notificaCambioCalendario();
}
