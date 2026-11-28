/**
 * Archivio privato dei documenti: i file importati vengono copiati in
 * <documentDirectory>/archivio/<uuid>.<estensione>. Nel database si salva il percorso relativo.
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { estensione } from './formati';
import { uuid } from './uuid';

export const CARTELLA_ARCHIVIO = 'archivio';

export function cartellaArchivio(): Directory {
  const d = new Directory(Paths.document, CARTELLA_ARCHIVIO);
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

export function fileArchivio(percorso: string): File {
  return new File(Paths.document, percorso);
}

/** Copia un file (es. scelto con il document picker) nell'archivio dell'app. */
export async function copiaNellArchivio(
  uriSorgente: string,
  nomeOriginale: string,
): Promise<{ percorso: string; dimensione: number }> {
  const ext = estensione(nomeOriginale);
  const nome = `${uuid()}${ext ? `.${ext}` : ''}`;
  const destinazione = new File(cartellaArchivio(), nome);
  await new File(uriSorgente).copy(destinazione);
  return { percorso: `${CARTELLA_ARCHIVIO}/${nome}`, dimensione: destinazione.size };
}

/** Scrive byte nell'archivio a un percorso relativo dato (usato dal ripristino del backup). */
export function scriviNellArchivio(percorso: string, dati: Uint8Array): void {
  cartellaArchivio();
  const f = fileArchivio(percorso);
  if (f.exists) f.delete();
  f.create({ intermediates: true });
  f.write(dati);
}

export function eliminaDallArchivio(percorso: string): void {
  try {
    const f = fileArchivio(percorso);
    if (f.exists) f.delete();
  } catch {
    // file già assente
  }
}

/** Apre il file con l'app di sistema (Intent ACTION_VIEW); se nessuna app lo gestisce, apre la condivisione. */
export async function apriConAppDiSistema(
  percorso: string,
  mime: string,
  titolo: string,
): Promise<void> {
  const f = fileArchivio(percorso);
  try {
    await f.preview();
  } catch {
    await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: `Apri «${titolo}» con…` });
  }
}

export async function condividiFile(percorso: string, mime: string, titolo: string): Promise<void> {
  await Sharing.shareAsync(fileArchivio(percorso).uri, {
    mimeType: mime,
    dialogTitle: `Condividi «${titolo}»`,
  });
}
