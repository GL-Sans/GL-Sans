import * as Crypto from 'expo-crypto';

/** Genera un uuid v4 con il generatore crittografico del sistema. */
export function uuid(): string {
  return Crypto.randomUUID();
}
