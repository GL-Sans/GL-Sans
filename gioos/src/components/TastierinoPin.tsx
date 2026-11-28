import { Delete } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { vibrazioneLeggera } from '@/lib/aptico';
import { useTema } from '@/theme/TemaProvider';

type Props = {
  valore: string;
  onCambia: (v: string) => void;
  onConferma: () => void;
  lunghezzaMax?: number;
  extra?: { etichetta: string; onPress: () => void };
};

/** Tastierino numerico per il PIN. */
export function TastierinoPin({ valore, onCambia, onConferma, lunghezzaMax = 8, extra }: Props) {
  const { colori } = useTema();
  const tasti = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'extra', '0', 'canc'];
  return (
    <View>
      <View className="mb-6 h-6 flex-row items-center justify-center gap-3">
        {Array.from({ length: Math.max(4, valore.length) }, (_, i) => (
          <View
            key={i}
            className="h-3.5 w-3.5 rounded-full"
            style={{ backgroundColor: i < valore.length ? colori.primario : colori.bordo }}
          />
        ))}
      </View>
      <View className="flex-row flex-wrap justify-center">
        {tasti.map((t) => {
          if (t === 'extra') {
            return (
              <Pressable
                key={t}
                accessibilityRole="button"
                disabled={!extra}
                onPress={extra?.onPress}
                className="m-2 h-16 w-20 items-center justify-center"
              >
                <Text className="text-sm font-semibold text-primario">
                  {extra?.etichetta ?? ''}
                </Text>
              </Pressable>
            );
          }
          if (t === 'canc') {
            return (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityLabel="Cancella"
                onPress={() => onCambia(valore.slice(0, -1))}
                onLongPress={() => onCambia('')}
                className="m-2 h-16 w-20 items-center justify-center"
              >
                <Delete size={26} color={colori.testo} />
              </Pressable>
            );
          }
          return (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityLabel={t}
              onPress={() => {
                vibrazioneLeggera();
                if (valore.length < lunghezzaMax) onCambia(valore + t);
              }}
              className="m-2 h-16 w-20 items-center justify-center rounded-2xl bg-rialzo active:opacity-60"
            >
              <Text className="text-2xl font-semibold text-testo">{t}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onConferma}
        disabled={valore.length < 4}
        className={`mx-auto mt-4 min-h-tocco w-56 items-center justify-center rounded-xl bg-primario ${valore.length < 4 ? 'opacity-40' : ''}`}
      >
        <Text className="text-base font-bold text-su-primario">Conferma</Text>
      </Pressable>
    </View>
  );
}
