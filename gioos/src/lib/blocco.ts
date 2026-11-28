import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { hashPin, verificaPin, type HashPin } from './crypto';

const CHIAVE_PIN = 'gioos.pin';

export async function salvaPin(pin: string): Promise<void> {
  const h = await hashPin(pin);
  await SecureStore.setItemAsync(CHIAVE_PIN, JSON.stringify(h));
}

export async function haPin(): Promise<boolean> {
  return (await SecureStore.getItemAsync(CHIAVE_PIN)) !== null;
}

export async function eliminaPin(): Promise<void> {
  await SecureStore.deleteItemAsync(CHIAVE_PIN);
}

export async function controllaPin(pin: string): Promise<boolean> {
  const grezzo = await SecureStore.getItemAsync(CHIAVE_PIN);
  if (!grezzo) return false;
  try {
    return await verificaPin(pin, JSON.parse(grezzo) as HashPin);
  } catch {
    return false;
  }
}

export function pinValido(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

export async function biometriaDisponibile(): Promise<boolean> {
  return (
    (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())
  );
}

export async function autenticaBiometria(): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Sblocca GioOS',
    cancelLabel: 'Usa il PIN',
    disableDeviceFallback: true,
  });
  return r.success;
}

/** true se, tornando in primo piano dopo `msInBackground`, va richiesto lo sblocco. */
export function serveSblocco(msInBackground: number, minuti: number): boolean {
  return msInBackground >= minuti * 60_000;
}
