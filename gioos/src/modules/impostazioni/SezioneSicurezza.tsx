import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { Interruttore } from '@/components/ui/Interruttore';
import { Sezione } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { TastierinoPin } from '@/components/TastierinoPin';
import { salvaImpostazione, useImpostazione } from '@/db/impostazioni';
import { biometriaDisponibile, eliminaPin, pinValido, salvaPin } from '@/lib/blocco';

const MINUTI = [
  { valore: '0', etichetta: 'Subito' },
  { valore: '1', etichetta: '1 min' },
  { valore: '5', etichetta: '5 min' },
  { valore: '15', etichetta: '15 min' },
  { valore: '30', etichetta: '30 min' },
];

export function SezioneSicurezza() {
  const toast = useToast();
  const attivo = useImpostazione('bloccoAttivo');
  const minuti = useImpostazione('bloccoMinuti');
  const [biometria, setBiometria] = useState<boolean | null>(null);
  const [impostaPin, setImpostaPin] = useState(false);
  const [primo, setPrimo] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    void biometriaDisponibile().then(setBiometria);
  }, []);

  const apri = () => {
    setPrimo(null);
    setPin('');
    setErrore(null);
    setImpostaPin(true);
  };

  const conferma = async () => {
    if (!pinValido(pin)) return setErrore('Il PIN deve avere da 4 a 8 cifre');
    if (primo === null) {
      setPrimo(pin);
      setPin('');
      setErrore(null);
      return;
    }
    if (pin !== primo) {
      setPrimo(null);
      setPin('');
      return setErrore('I PIN non coincidono, riprova');
    }
    setSalvando(true);
    try {
      await salvaPin(pin);
      await salvaImpostazione('bloccoAttivo', true);
      setImpostaPin(false);
      toast({ messaggio: 'Blocco attivato', tipo: 'successo' });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Sezione titolo="Sicurezza">
      <View className="rounded-2xl border border-bordo bg-superficie p-4">
        <View className="mb-3 flex-row items-center">
          <View className="flex-1 pr-3">
            <Text className="text-base text-testo">Blocco all&apos;apertura</Text>
            <Text className="text-sm text-tenue">
              {biometria
                ? 'Impronta o volto, con PIN di riserva'
                : biometria === false
                  ? 'Con PIN (nessuna impronta registrata sul telefono)'
                  : 'Con impronta o PIN'}
            </Text>
          </View>
          <Interruttore
            etichetta="Blocco all'apertura"
            valore={attivo}
            onCambia={async (v) => {
              if (v) apri();
              else {
                await salvaImpostazione('bloccoAttivo', false);
                await eliminaPin();
              }
            }}
          />
        </View>
        {attivo ? (
          <>
            <Text className="mb-2 text-sm text-tenue">Richiedi di nuovo dopo in background:</Text>
            <SceltaChip
              opzioni={MINUTI}
              valore={String(minuti)}
              onCambia={(v) => void salvaImpostazione('bloccoMinuti', Number(v))}
            />
            <Button titolo="Cambia PIN" variante="secondario" className="mt-3" onPress={apri} />
          </>
        ) : null}
      </View>
      <BottomSheet
        visibile={impostaPin}
        onChiudi={() => setImpostaPin(false)}
        titolo={primo === null ? 'Scegli un PIN (4–8 cifre)' : 'Ripeti il PIN'}
      >
        <TastierinoPin
          valore={pin}
          onCambia={(v) => {
            setPin(v);
            setErrore(null);
          }}
          onConferma={() => void conferma()}
        />
        {errore ? <Text className="mt-3 text-center text-sm text-pericolo">{errore}</Text> : null}
        {salvando ? (
          <Text className="mt-3 text-center text-sm text-tenue">Salvataggio…</Text>
        ) : null}
      </BottomSheet>
    </Sezione>
  );
}
