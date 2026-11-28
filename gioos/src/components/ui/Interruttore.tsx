import { Switch } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

type Props = {
  valore: boolean;
  onCambia: (v: boolean) => void;
  etichetta: string;
  disabilitato?: boolean;
};

/** Switch con i colori del tema. */
export function Interruttore({ valore, onCambia, etichetta, disabilitato = false }: Props) {
  const { colori } = useTema();
  return (
    <Switch
      accessibilityLabel={etichetta}
      value={valore}
      onValueChange={onCambia}
      disabled={disabilitato}
      trackColor={{ false: colori.bordo, true: colori.primario }}
      thumbColor="#FFFFFF"
    />
  );
}
