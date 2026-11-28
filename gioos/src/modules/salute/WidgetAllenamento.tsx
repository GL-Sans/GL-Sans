import { router } from 'expo-router';
import { Dumbbell } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { useImpostazione } from '@/db/impostazioni';
import { INFO_AREE } from '@/lib/aree';
import { formatData } from '@/lib/date';
import { allenamentiSettimana } from '@/lib/salute';
import { CardWidget } from '@/modules/dashboard/widget/CardWidget';
import { useTema } from '@/theme/TemaProvider';

import { descriviAllenamento } from './componenti/RigaAllenamento';
import { TIPI_ALLENAMENTO, useAllenamenti } from './dati';

/** Allenamenti della settimana rispetto all'obiettivo e ultimo allenamento. */
export function WidgetAllenamento() {
  const { colori } = useTema();
  const allenamenti = useAllenamenti();
  const obiettivo = useImpostazione('obiettivoAllenamentiSettimanali');
  const fatti = allenamentiSettimana(allenamenti).length;
  const ultimo = allenamenti[0];
  return (
    <CardWidget
      titolo="Allenamento"
      icona={Dumbbell}
      colore={INFO_AREE.salute.colore}
      azione={{ etichetta: 'Registra', onPress: () => router.push('/salute/allenamento') }}
    >
      <View className="mb-2 flex-row gap-1.5">
        {Array.from({ length: Math.max(obiettivo, fatti) }, (_, i) => (
          <View
            key={i}
            className="h-3 flex-1 rounded-full"
            style={{
              backgroundColor:
                i < fatti
                  ? fatti >= obiettivo
                    ? colori.successo
                    : INFO_AREE.salute.colore
                  : colori.rialzo,
            }}
          />
        ))}
      </View>
      <Text className="text-base text-testo">
        {fatti} su {obiettivo} questa settimana{fatti >= obiettivo ? ' — obiettivo raggiunto!' : ''}
      </Text>
      {ultimo ? (
        <Text className="mt-1 text-sm text-tenue">
          Ultimo: {TIPI_ALLENAMENTO[ultimo.tipo]} il {formatData(ultimo.data)} ·{' '}
          {descriviAllenamento(ultimo)}
        </Text>
      ) : (
        <Text className="mt-1 text-sm text-tenue">Nessun allenamento registrato</Text>
      )}
    </CardWidget>
  );
}
