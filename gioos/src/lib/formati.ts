import { formatNumero } from './valuta';

/** 1536 → "1,5 KB"; 0 → "0 B". */
export function formatDimensione(byte: number): string {
  if (!Number.isFinite(byte) || byte < 0) return '—';
  if (byte < 1024) return `${byte} B`;
  const unita = ['KB', 'MB', 'GB', 'TB'];
  let v = byte / 1024;
  let i = 0;
  while (v >= 1024 && i < unita.length - 1) {
    v /= 1024;
    i++;
  }
  return `${formatNumero(v, v >= 100 ? 0 : 1)} ${unita[i]}`;
}

export function estensione(nome: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(nome.trim());
  return m?.[1]?.toLowerCase() ?? '';
}

export type TipoFile =
  | 'immagine'
  | 'pdf'
  | 'testo'
  | 'audio'
  | 'video'
  | 'foglio'
  | 'presentazione'
  | 'documento'
  | 'archivio'
  | 'altro';

const PER_ESTENSIONE: Record<string, TipoFile> = {
  pdf: 'pdf',
  txt: 'testo',
  md: 'testo',
  csv: 'foglio',
  json: 'testo',
  doc: 'documento',
  docx: 'documento',
  odt: 'documento',
  rtf: 'documento',
  xls: 'foglio',
  xlsx: 'foglio',
  ods: 'foglio',
  ppt: 'presentazione',
  pptx: 'presentazione',
  odp: 'presentazione',
  zip: 'archivio',
  rar: 'archivio',
  '7z': 'archivio',
  jpg: 'immagine',
  jpeg: 'immagine',
  png: 'immagine',
  gif: 'immagine',
  webp: 'immagine',
  heic: 'immagine',
  mp3: 'audio',
  m4a: 'audio',
  wav: 'audio',
  ogg: 'audio',
  mp4: 'video',
  mov: 'video',
  mkv: 'video',
  webm: 'video',
};

export function tipoFile(mime: string, nome = ''): TipoFile {
  const m = mime.toLowerCase();
  if (m.startsWith('image/')) return 'immagine';
  if (m === 'application/pdf') return 'pdf';
  if (m.startsWith('audio/')) return 'audio';
  if (m.startsWith('video/')) return 'video';
  if (m.startsWith('text/')) return m === 'text/csv' ? 'foglio' : 'testo';
  return PER_ESTENSIONE[estensione(nome)] ?? 'altro';
}

const MIME_PER_ESTENSIONE: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  json: 'application/json',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
};

export function mimeDaNome(nome: string): string {
  return MIME_PER_ESTENSIONE[estensione(nome)] ?? 'application/octet-stream';
}

/** Nome file sicuro (senza separatori di percorso), mantenendo l'estensione. */
export function nomeSicuro(nome: string): string {
  const pulito = nome.replace(/[\\/:*?"<>|\n\r\t]/g, '_').trim();
  return pulito.length > 0 ? pulito.slice(0, 180) : 'file';
}
