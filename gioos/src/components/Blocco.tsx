import { Fingerprint, Lock } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useImpostazione, useImpostazioneStato } from '@/db/impostazioni';
import {
  autenticaBiometria,
  biometriaDisponibile,
  controllaPin,
  haPin,
  serveSblocco,
} from '@/lib/blocco';
import { useTema } from '@/theme/TemaProvider';

import { TastierinoPin } from './TastierinoPin';

const TENTATIVI_MAX = 5;
const ATTESA_MS = 30_000;

function SchermataBlocco({ onSbloccato }: { onSbloccato: () => void }) {
  const { colori } = useTema();
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const [biometria, setBiometria] = useState(false);
  const [tentativi, setTentativi] = useState(0);
  const [bloccatoFino, setBloccatoFino] = useState(0);

  const provaBiometria = useCallback(async () => {
    if (await autenticaBiometria()) onSbloccato();
  }, [onSbloccato]);

  useEffect(() => {
    void biometriaDisponibile().then((d) => {
      setBiometria(d);
      if (d) void provaBiometria();
    });
  }, [provaBiometria]);

  const conferma = async () => {
    const adesso = Date.now();
    if (adesso < bloccatoFino) {
      setErrore(
        `Troppi tentativi: riprova tra ${Math.ceil((bloccatoFino - adesso) / 1000)} secondi`,
      );
      return;
    }
    if (await controllaPin(pin)) {
      onSbloccato();
      return;
    }
    const n = tentativi + 1;
    setTentativi(n);
    setPin('');
    if (n >= TENTATIVI_MAX) {
      setBloccatoFino(adesso + ATTESA_MS);
      setTentativi(0);
      setErrore('Troppi tentativi: riprova tra 30 secondi');
    } else {
      setErrore(`PIN errato (${TENTATIVI_MAX - n} tentativi rimasti)`);
    }
  };

  return (
    <View
      className="absolute inset-0 z-50 items-center justify-center bg-sfondo px-6"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-rialzo">
        <Lock size={30} color={colori.primario} />
      </View>
      <Text className="mb-1 text-2xl font-bold text-testo">GioOS è bloccato</Text>
      <Text className="mb-6 text-sm text-tenue">
        Inserisci il PIN{biometria ? ' o usa l’impronta' : ''}
      </Text>
      <TastierinoPin
        valore={pin}
        onCambia={(v) => {
          setPin(v);
          setErrore(null);
        }}
        onConferma={() => void conferma()}
        extra={
          biometria ? { etichetta: 'Impronta', onPress: () => void provaBiometria() } : undefined
        }
      />
      {errore ? <Text className="mt-4 text-center text-sm text-pericolo">{errore}</Text> : null}
      {biometria ? (
        <View className="mt-6 flex-row items-center gap-2">
          <Fingerprint size={18} color={colori.tenue} />
          <Text className="text-xs text-tenue">Impronta o volto disponibili</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Mostra la schermata di blocco all'avvio e dopo X minuti in background (se il blocco è attivo). */
export function BloccoProvider({ children }: { children: ReactNode }) {
  const { valore: attivo, pronto } = useImpostazioneStato('bloccoAttivo');
  const minuti = useImpostazione('bloccoMinuti');
  const [bloccato, setBloccato] = useState(true);
  const [verificato, setVerificato] = useState(false);
  const inBackgroundDa = useRef<number | null>(null);

  // All'avvio: bloccato solo se il blocco è attivo e c'è un PIN.
  useEffect(() => {
    if (!pronto) return;
    void haPin().then((p) => {
      setBloccato(attivo && p);
      setVerificato(true);
    });
  }, [pronto, attivo]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (stato) => {
      if (stato === 'background') inBackgroundDa.current = Date.now();
      if (stato === 'active' && inBackgroundDa.current !== null) {
        const trascorso = Date.now() - inBackgroundDa.current;
        inBackgroundDa.current = null;
        if (attivo && serveSblocco(trascorso, minuti))
          void haPin().then((p) => p && setBloccato(true));
      }
    });
    return () => sub.remove();
  }, [attivo, minuti]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {!verificato ? (
        <View className="absolute inset-0 z-50 bg-sfondo" />
      ) : bloccato ? (
        <SchermataBlocco onSbloccato={() => setBloccato(false)} />
      ) : null}
    </View>
  );
}
