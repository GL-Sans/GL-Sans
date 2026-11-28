/** Codifica/decodifica Base64 e UTF-8 senza dipendere da API non sempre presenti su Hermes. */

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const INDICE = new Int16Array(128).fill(-1);
for (let i = 0; i < ALFABETO.length; i++) INDICE[ALFABETO.charCodeAt(i)] = i;

export function bytesToBase64(dati: Uint8Array): string {
  const parti: string[] = [];
  let blocco = '';
  for (let i = 0; i < dati.length; i += 3) {
    const a = dati[i] ?? 0;
    const b = dati[i + 1];
    const c = dati[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    blocco +=
      ALFABETO.charAt((n >> 18) & 63) +
      ALFABETO.charAt((n >> 12) & 63) +
      (b === undefined ? '=' : ALFABETO.charAt((n >> 6) & 63)) +
      (c === undefined ? '=' : ALFABETO.charAt(n & 63));
    if (blocco.length >= 8192) {
      parti.push(blocco);
      blocco = '';
    }
  }
  parti.push(blocco);
  return parti.join('');
}

export function base64ToBytes(testo: string): Uint8Array {
  const pulito = testo.replace(/[^A-Za-z0-9+/]/g, '');
  const lunghezza = Math.floor((pulito.length * 3) / 4);
  const out = new Uint8Array(lunghezza);
  let j = 0;
  for (let i = 0; i < pulito.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => {
      const c = pulito.charCodeAt(i + k);
      return Number.isNaN(c) ? -1 : (INDICE[c] ?? -1);
    });
    const [a = 0, b = 0, c = -1, d = -1] = v;
    const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
    if (j < lunghezza) out[j++] = (n >> 16) & 255;
    if (c >= 0 && j < lunghezza) out[j++] = (n >> 8) & 255;
    if (d >= 0 && j < lunghezza) out[j++] = n & 255;
  }
  return out.subarray(0, j);
}

export function utf8Encode(testo: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < testo.length; i++) {
    let cp = testo.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < testo.length) {
      const basso = testo.charCodeAt(i + 1);
      if (basso >= 0xdc00 && basso <= 0xdfff) {
        cp = 0x10000 + ((cp - 0xd800) << 10) + (basso - 0xdc00);
        i++;
      }
    }
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 63),
        0x80 | ((cp >> 6) & 63),
        0x80 | (cp & 63),
      );
  }
  return Uint8Array.from(out);
}

export function utf8Decode(dati: Uint8Array): string {
  const parti: string[] = [];
  let codici: number[] = [];
  for (let i = 0; i < dati.length;) {
    const b = dati[i] ?? 0;
    let cp: number;
    if (b < 0x80) {
      cp = b;
      i += 1;
    } else if (b >> 5 === 6) {
      cp = ((b & 31) << 6) | ((dati[i + 1] ?? 0) & 63);
      i += 2;
    } else if (b >> 4 === 14) {
      cp = ((b & 15) << 12) | (((dati[i + 1] ?? 0) & 63) << 6) | ((dati[i + 2] ?? 0) & 63);
      i += 3;
    } else {
      cp =
        ((b & 7) << 18) |
        (((dati[i + 1] ?? 0) & 63) << 12) |
        (((dati[i + 2] ?? 0) & 63) << 6) |
        ((dati[i + 3] ?? 0) & 63);
      i += 4;
    }
    if (cp >= 0x10000) {
      cp -= 0x10000;
      codici.push(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023));
    } else codici.push(cp);
    if (codici.length >= 8192) {
      parti.push(String.fromCharCode(...codici));
      codici = [];
    }
  }
  parti.push(String.fromCharCode(...codici));
  return parti.join('');
}
