import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

type Props = { tag: string[]; onCambia: (tag: string[]) => void; suggerimenti?: string[] };

export function normalizzaTag(t: string): string {
  return t.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-');
}

/** Elenco di tag con aggiunta (Invio o virgola) e rimozione. */
export function EditorTag({ tag, onCambia, suggerimenti = [] }: Props) {
  const { colori } = useTema();
  const [testo, setTesto] = useState('');

  const aggiungi = (valore: string) => {
    const t = normalizzaTag(valore);
    if (t && !tag.includes(t)) onCambia([...tag, t]);
    setTesto('');
  };
  const proposte = suggerimenti
    .filter((s) => !tag.includes(s) && (testo === '' || s.startsWith(normalizzaTag(testo))))
    .slice(0, 8);

  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-medium text-tenue">Tag</Text>
      <View className="flex-row flex-wrap items-center gap-2 rounded-xl border border-bordo bg-rialzo p-2">
        {tag.map((t) => (
          <Pressable
            key={t}
            accessibilityRole="button"
            accessibilityLabel={`Rimuovi tag ${t}`}
            onPress={() => onCambia(tag.filter((x) => x !== t))}
            className="min-h-9 flex-row items-center rounded-full bg-primario/20 px-3"
          >
            <Text className="text-sm text-primario">#{t}</Text>
            <X size={14} color={colori.primario} style={{ marginLeft: 4 }} />
          </Pressable>
        ))}
        <TextInput
          value={testo}
          onChangeText={(v) => (v.endsWith(',') ? aggiungi(v.slice(0, -1)) : setTesto(v))}
          onSubmitEditing={() => aggiungi(testo)}
          submitBehavior="submit"
          placeholder="Aggiungi tag"
          placeholderTextColor={colori.tenue}
          autoCapitalize="none"
          className="min-h-tocco min-w-[120px] flex-1 px-1 text-base text-testo"
        />
      </View>
      {proposte.length > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-2">
          {proposte.map((s) => (
            <Pressable
              key={s}
              accessibilityRole="button"
              onPress={() => aggiungi(s)}
              className="min-h-9 justify-center rounded-full border border-bordo px-3"
            >
              <Text className="text-sm text-tenue">#{s}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
