/**
 * Cifratura dei backup: AES-256-GCM con chiave derivata da password tramite
 * PBKDF2-SHA256 (250.000 iterazioni), salt e nonce casuali. Librerie @noble (pure JS).
 */
import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import * as Crypto from 'expo-crypto';

import { base64ToBytes, bytesToBase64, utf8Decode, utf8Encode } from './base64';

export const ITERAZIONI_BACKUP = 250_000;

export type BustaCifrata = {
  app: 'GioOS';
  cifrato: true;
  algoritmo: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterazioni: number;
  salt: string;
  nonce: string;
  dati: string;
};

export function byteCasuali(n: number): Uint8Array {
  return Crypto.getRandomBytes(n);
}

export function derivaChiave(
  password: string,
  salt: Uint8Array,
  iterazioni: number,
): Promise<Uint8Array> {
  return pbkdf2Async(sha256, utf8Encode(password), salt, { c: iterazioni, dkLen: 32 });
}

export async function cifra(
  testo: string,
  password: string,
  iterazioni = ITERAZIONI_BACKUP,
): Promise<BustaCifrata> {
  const salt = byteCasuali(16);
  const nonce = byteCasuali(12);
  const chiave = await derivaChiave(password, salt, iterazioni);
  const cifrato = gcm(chiave, nonce).encrypt(utf8Encode(testo));
  return {
    app: 'GioOS',
    cifrato: true,
    algoritmo: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterazioni,
    salt: bytesToBase64(salt),
    nonce: bytesToBase64(nonce),
    dati: bytesToBase64(cifrato),
  };
}

export class PasswordErrata extends Error {
  constructor() {
    super('Password errata o file danneggiato');
  }
}

export async function decifra(busta: BustaCifrata, password: string): Promise<string> {
  const chiave = await derivaChiave(password, base64ToBytes(busta.salt), busta.iterazioni);
  try {
    return utf8Decode(gcm(chiave, base64ToBytes(busta.nonce)).decrypt(base64ToBytes(busta.dati)));
  } catch {
    throw new PasswordErrata();
  }
}

export function eBustaCifrata(x: unknown): x is BustaCifrata {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    o.cifrato === true &&
    typeof o.salt === 'string' &&
    typeof o.nonce === 'string' &&
    typeof o.dati === 'string' &&
    typeof o.iterazioni === 'number'
  );
}

// ---------- Hash del PIN ----------

export type HashPin = { salt: string; hash: string; iterazioni: number };

/** Iterazioni per il PIN: abbastanza per rallentare tentativi offline, veloce allo sblocco. */
export const ITERAZIONI_PIN = 20_000;

export async function hashPin(pin: string, iterazioni = ITERAZIONI_PIN): Promise<HashPin> {
  const salt = byteCasuali(16);
  const hash = await derivaChiave(pin, salt, iterazioni);
  return { salt: bytesToBase64(salt), hash: bytesToBase64(hash), iterazioni };
}

export async function verificaPin(pin: string, salvato: HashPin): Promise<boolean> {
  const calcolato = await derivaChiave(pin, base64ToBytes(salvato.salt), salvato.iterazioni);
  const atteso = base64ToBytes(salvato.hash);
  if (calcolato.length !== atteso.length) return false;
  let diff = 0;
  for (let i = 0; i < atteso.length; i++) diff |= (calcolato[i] ?? 0) ^ (atteso[i] ?? 0);
  return diff === 0;
}
