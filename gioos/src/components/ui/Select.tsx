import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

import { BottomSheet } from './BottomSheet';

export type OpzioneSelect<T extends string> = { valore: T; etichetta: string; colore?: string };

type Props<T extends string> = {
  etichetta?: string;
  valore: T | null;
  opzioni: OpzioneSelect<T>[];
  onCambia: (valore: T) => void;
  segnaposto?: string;
};

/** Campo di scelta: tocca per aprire l'elenco delle opzioni in un bottom sheet. */
export function Select<T extends string>({
  etichetta,
  valore,
  opzioni,
  onCambia,
  segnaposto = 'Scegli…',
}: Props<T>) {
  const { colori } = useTema();
  const [aperto, setAperto] = useState(false);
  const corrente = opzioni.find((o) => o.valore === valore);

  return (
    <View className="mb-4">
      {etichetta ? (
        <Text className="mb-1.5 text-sm font-medium text-tenue">{etichetta}</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={etichetta ?? segnaposto}
        onPress={() => setAperto(true)}
        className="min-h-tocco flex-row items-center rounded-xl border border-bordo bg-rialzo px-3"
      >
        {corrente?.colore ? (
          <View
            className="mr-2 h-3 w-3 rounded-full"
            style={{ backgroundColor: corrente.colore }}
          />
        ) : null}
        <Text className={`flex-1 text-base ${corrente ? 'text-testo' : 'text-tenue'}`}>
          {corrente?.etichetta ?? segnaposto}
        </Text>
        <ChevronDown size={20} color={colori.tenue} />
      </Pressable>
      <BottomSheet visibile={aperto} onChiudi={() => setAperto(false)} titolo={etichetta}>
        {opzioni.map((o) => (
          <Pressable
            key={o.valore}
            accessibilityRole="button"
            onPress={() => {
              onCambia(o.valore);
              setAperto(false);
            }}
            className="min-h-tocco flex-row items-center border-b border-bordo py-3 active:opacity-70"
          >
            {o.colore ? (
              <View className="mr-3 h-3 w-3 rounded-full" style={{ backgroundColor: o.colore }} />
            ) : null}
            <Text className="flex-1 text-base text-testo">{o.etichetta}</Text>
            {o.valore === valore ? <Check size={20} color={colori.primario} /> : null}
          </Pressable>
        ))}
      </BottomSheet>
    </View>
  );
}
