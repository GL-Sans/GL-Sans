import { Check, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { vibrazioneLeggera } from '@/lib/aptico';
import { uuid } from '@/lib/uuid';
import { useTema } from '@/theme/TemaProvider';

export type VoceLista = { id: string; testo: string; fatto: boolean };

type Props = {
  etichetta?: string;
  voci: VoceLista[];
  onCambia: (voci: VoceLista[]) => void;
  segnaposto?: string;
};

/** Elenco di voci spuntabili con aggiunta, modifica e rimozione. */
export function EditorChecklist({
  etichetta,
  voci,
  onCambia,
  segnaposto = 'Aggiungi una voce',
}: Props) {
  const { colori } = useTema();
  const [nuova, setNuova] = useState('');

  const aggiungi = () => {
    const testo = nuova.trim();
    if (!testo) return;
    onCambia([...voci, { id: uuid(), testo, fatto: false }]);
    setNuova('');
  };

  return (
    <View className="mb-4">
      {etichetta ? (
        <Text className="mb-1.5 text-sm font-medium text-tenue">{etichetta}</Text>
      ) : null}
      <View className="overflow-hidden rounded-xl border border-bordo bg-rialzo">
        {voci.map((v) => (
          <View key={v.id} className="min-h-tocco flex-row items-center border-b border-bordo">
            <SpuntaVoce
              fatto={v.fatto}
              etichetta={v.testo}
              onPress={() =>
                onCambia(voci.map((x) => (x.id === v.id ? { ...x, fatto: !x.fatto } : x)))
              }
            />
            <TextInput
              value={v.testo}
              onChangeText={(t) =>
                onCambia(voci.map((x) => (x.id === v.id ? { ...x, testo: t } : x)))
              }
              className={`flex-1 py-2 text-base ${v.fatto ? 'text-tenue line-through' : 'text-testo'}`}
              cursorColor={colori.primario}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Rimuovi ${v.testo}`}
              onPress={() => onCambia(voci.filter((x) => x.id !== v.id))}
              className="min-h-tocco min-w-tocco items-center justify-center"
            >
              <X size={18} color={colori.tenue} />
            </Pressable>
          </View>
        ))}
        <View className="min-h-tocco flex-row items-center px-3">
          <TextInput
            value={nuova}
            onChangeText={setNuova}
            onSubmitEditing={aggiungi}
            placeholder={segnaposto}
            placeholderTextColor={colori.tenue}
            cursorColor={colori.primario}
            returnKeyType="done"
            submitBehavior="submit"
            className="flex-1 py-3 text-base text-testo"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aggiungi voce"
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

/** Casella di spunta rotonda con feedback aptico. */
export function SpuntaVoce({
  fatto,
  onPress,
  etichetta,
  colore,
}: {
  fatto: boolean;
  onPress: () => void;
  etichetta: string;
  colore?: string;
}) {
  const { colori } = useTema();
  const c = colore ?? colori.primario;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: fatto }}
      accessibilityLabel={etichetta}
      onPress={() => {
        vibrazioneLeggera();
        onPress();
      }}
      className="min-h-tocco min-w-tocco items-center justify-center"
    >
      <View
        className="h-6 w-6 items-center justify-center rounded-full border-2"
        style={{
          borderColor: fatto ? c : colori.tenue,
          backgroundColor: fatto ? c : 'transparent',
        }}
      >
        {fatto ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}
