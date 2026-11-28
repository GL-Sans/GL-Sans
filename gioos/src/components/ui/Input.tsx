import { useState, type ComponentProps } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

type Props = Omit<TextInputProps, 'className'> & {
  etichetta?: string;
  errore?: string;
  aiuto?: string;
  suffisso?: string;
  ref?: ComponentProps<typeof TextInput>['ref'];
};

export function Input({
  etichetta,
  errore,
  aiuto,
  suffisso,
  ref,
  onFocus,
  onBlur,
  ...resto
}: Props) {
  const { colori } = useTema();
  const [focus, setFocus] = useState(false);
  const bordo = errore ? 'border-pericolo' : focus ? 'border-primario' : 'border-bordo';

  return (
    <View className="mb-4">
      {etichetta ? (
        <Text className="mb-1.5 text-sm font-medium text-tenue">{etichetta}</Text>
      ) : null}
      <View
        className={`min-h-tocco flex-row items-center rounded-xl border bg-rialzo px-3 ${bordo}`}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={colori.tenue}
          cursorColor={colori.primario}
          selectionColor={colori.primario}
          className="flex-1 py-3 text-base text-testo"
          onFocus={(e) => {
            setFocus(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocus(false);
            onBlur?.(e);
          }}
          {...resto}
        />
        {suffisso ? <Text className="ml-2 text-base text-tenue">{suffisso}</Text> : null}
      </View>
      {errore ? (
        <Text className="mt-1 text-sm text-pericolo">{errore}</Text>
      ) : aiuto ? (
        <Text className="mt-1 text-sm text-tenue">{aiuto}</Text>
      ) : null}
    </View>
  );
}
