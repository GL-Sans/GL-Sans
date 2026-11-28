import { Clock } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

import { BottomSheet } from './BottomSheet';
import { Button } from './Button';

const ORE = Array.from({ length: 24 }, (_, i) => i);
const MINUTI = Array.from({ length: 12 }, (_, i) => i * 5);
const due = (n: number) => String(n).padStart(2, '0');

type Props = {
  etichetta?: string;
  /** Orario nel formato "HH:mm". */
  valore: string | null;
  onCambia: (v: string) => void;
  segnaposto?: string;
};

/** Selettore di orario 24h (minuti a passi di 5). */
export function TimePicker({
  etichetta,
  valore,
  onCambia,
  segnaposto = 'Scegli un orario',
}: Props) {
  const { colori } = useTema();
  const [aperto, setAperto] = useState(false);
  const [ora, setOra] = useState(0);
  const [minuto, setMinuto] = useState(0);

  const apri = () => {
    const [h, m] = (valore ?? '09:00').split(':').map(Number);
    setOra(h ?? 9);
    setMinuto(Math.round((m ?? 0) / 5) * 5 >= 60 ? 55 : Math.round((m ?? 0) / 5) * 5);
    setAperto(true);
  };

  const cella = (attiva: boolean) =>
    `m-0.5 h-11 items-center justify-center rounded-lg ${attiva ? 'bg-primario' : 'bg-rialzo'}`;

  return (
    <View className="mb-4">
      {etichetta ? (
        <Text className="mb-1.5 text-sm font-medium text-tenue">{etichetta}</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={etichetta ?? segnaposto}
        onPress={apri}
        className="min-h-tocco flex-row items-center rounded-xl border border-bordo bg-rialzo px-3"
      >
        <Clock size={18} color={colori.tenue} />
        <Text className={`ml-2 flex-1 text-base ${valore ? 'text-testo' : 'text-tenue'}`}>
          {valore ?? segnaposto}
        </Text>
      </Pressable>
      <BottomSheet
        visibile={aperto}
        onChiudi={() => setAperto(false)}
        titolo={etichetta ?? 'Orario'}
      >
        <Text className="mb-3 text-center text-4xl font-bold text-testo">
          {due(ora)}:{due(minuto)}
        </Text>
        <Text className="mb-1 text-sm font-medium text-tenue">Ora</Text>
        <View className="flex-row flex-wrap">
          {ORE.map((h) => (
            <Pressable
              key={h}
              accessibilityLabel={`Ore ${h}`}
              onPress={() => setOra(h)}
              className={cella(h === ora)}
              style={{ width: '15.5%' }}
            >
              <Text className={h === ora ? 'font-bold text-su-primario' : 'text-testo'}>
                {due(h)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text className="mb-1 mt-3 text-sm font-medium text-tenue">Minuti</Text>
        <View className="flex-row flex-wrap">
          {MINUTI.map((m) => (
            <Pressable
              key={m}
              accessibilityLabel={`Minuti ${m}`}
              onPress={() => setMinuto(m)}
              className={cella(m === minuto)}
              style={{ width: '15.5%' }}
            >
              <Text className={m === minuto ? 'font-bold text-su-primario' : 'text-testo'}>
                {due(m)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Button
          titolo="Fatto"
          className="mt-4"
          onPress={() => {
            onCambia(`${due(ora)}:${due(minuto)}`);
            setAperto(false);
          }}
        />
      </BottomSheet>
    </View>
  );
}
