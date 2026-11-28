import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

type Props = {
  etichetta: string;
  voci: string[];
  onCambia: (v: string[]) => void;
  segnaposto?: string;
};

/** Elenco di testi con aggiunta, rimozione e riordino (categorie, conti). */
export function ListaEditabile({ etichetta, voci, onCambia, segnaposto = 'Aggiungi' }: Props) {
  const { colori } = useTema();
  const [nuova, setNuova] = useState('');
  const aggiungi = () => {
    const t = nuova.trim();
    if (t && !voci.some((v) => v.toLowerCase() === t.toLowerCase())) onCambia([...voci, t]);
    setNuova('');
  };
  const sposta = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= voci.length) return;
    const c = [...voci];
    [c[i], c[j]] = [c[j] ?? '', c[i] ?? ''];
    onCambia(c);
  };
  return (
    <View className="mb-6">
      <Text className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-tenue">
        {etichetta}
      </Text>
      <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
        {voci.map((v, i) => (
          <View key={v} className="min-h-tocco flex-row items-center border-b border-bordo pl-4">
            <Text className="flex-1 text-base text-testo">{v}</Text>
            <Pressable
              accessibilityLabel={`Sposta su ${v}`}
              disabled={i === 0}
              onPress={() => sposta(i, -1)}
              className={`min-h-tocco min-w-tocco items-center justify-center ${i === 0 ? 'opacity-30' : ''}`}
            >
              <ChevronUp size={18} color={colori.tenue} />
            </Pressable>
            <Pressable
              accessibilityLabel={`Sposta giù ${v}`}
              disabled={i === voci.length - 1}
              onPress={() => sposta(i, 1)}
              className={`min-h-tocco min-w-tocco items-center justify-center ${i === voci.length - 1 ? 'opacity-30' : ''}`}
            >
              <ChevronDown size={18} color={colori.tenue} />
            </Pressable>
            <Pressable
              accessibilityLabel={`Rimuovi ${v}`}
              onPress={() => onCambia(voci.filter((x) => x !== v))}
              className="min-h-tocco min-w-tocco items-center justify-center"
            >
              <X size={18} color={colori.pericolo} />
            </Pressable>
          </View>
        ))}
        <View className="min-h-tocco flex-row items-center pl-4">
          <TextInput
            value={nuova}
            onChangeText={setNuova}
            onSubmitEditing={aggiungi}
            submitBehavior="submit"
            placeholder={segnaposto}
            placeholderTextColor={colori.tenue}
            className="flex-1 py-3 text-base text-testo"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aggiungi"
            onPress={aggiungi}
            className="min-h-tocco min-w-tocco items-center justify-center"
          >
            <Plus size={20} color={colori.primario} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
