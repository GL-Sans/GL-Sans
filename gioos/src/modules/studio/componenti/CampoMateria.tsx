import { Pressable, ScrollView, Text } from 'react-native';

import { Input } from '@/components/ui/Input';

type Props = {
  valore: string;
  onCambia: (v: string) => void;
  suggerimenti: string[];
  errore?: string;
};

/** Campo "materia" con le materie già usate come scorciatoie. */
export function CampoMateria({ valore, onCambia, suggerimenti, errore }: Props) {
  const proposte = suggerimenti
    .filter(
      (s) =>
        s.toLowerCase() !== valore.trim().toLowerCase() &&
        s.toLowerCase().includes(valore.trim().toLowerCase()),
    )
    .slice(0, 10);
  return (
    <>
      <Input
        etichetta="Materia"
        placeholder="Es. Diritto amministrativo"
        value={valore}
        onChangeText={onCambia}
        errore={errore}
      />
      {proposte.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mt-2 mb-4"
          contentContainerClassName="gap-2"
        >
          {proposte.map((s) => (
            <Pressable
              key={s}
              accessibilityRole="button"
              onPress={() => onCambia(s)}
              className="min-h-9 justify-center rounded-full border border-bordo px-3"
            >
              <Text className="text-sm text-tenue">{s}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
    </>
  );
}
