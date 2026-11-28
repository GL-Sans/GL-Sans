import { addDays, startOfDay } from 'date-fns';
import { router } from 'expo-router';
import { Sun } from 'lucide-react-native';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { eventiDelGiorno } from '@/lib/calendario-device';
import { RigaElemento } from '@/modules/calendario/componenti/RigaElemento';
import { apriElemento } from '@/modules/calendario/SchermataCalendario';
import { useElementiCalendario } from '@/modules/calendario/stato';

import { CardWidget, VuotoWidget } from './CardWidget';

/** Eventi del telefono e scadenze dell'app di oggi e domani. */
export function WidgetOggi() {
  const oggi = useMemo(() => startOfDay(new Date()), []);
  const domani = useMemo(() => addDays(oggi, 1), [oggi]);
  const fine = useMemo(() => addDays(oggi, 2), [oggi]);
  const { elementi, permessoConcesso } = useElementiCalendario(oggi, fine);

  const giorni = [
    { etichetta: 'Oggi', giorno: oggi },
    { etichetta: 'Domani', giorno: domani },
  ];

  return (
    <CardWidget
      titolo="Oggi e domani"
      icona={Sun}
      azione={{ etichetta: 'Calendario', onPress: () => router.navigate('/calendario') }}
    >
      {!permessoConcesso ? (
        <Text className="mb-2 text-sm text-avviso">
          Consenti l&apos;accesso al calendario dalla scheda Calendario per vedere i tuoi eventi.
        </Text>
      ) : null}
      {giorni.map(({ etichetta, giorno }) => {
        const lista = eventiDelGiorno(elementi, giorno);
        return (
          <View key={etichetta} className="mb-2">
            <Text className="mb-1.5 text-xs font-bold uppercase tracking-wide text-tenue">
              {etichetta}
            </Text>
            {lista.length === 0 ? (
              <VuotoWidget testo="Nessun impegno" />
            ) : (
              <View className="gap-1.5">
                {lista.slice(0, 6).map((el) => (
                  <RigaElemento
                    key={el.chiave}
                    elemento={el}
                    giorno={giorno}
                    onPress={() => apriElemento(el)}
                  />
                ))}
                {lista.length > 6 ? (
                  <Text className="text-sm text-tenue">e altri {lista.length - 6}</Text>
                ) : null}
              </View>
            )}
          </View>
        );
      })}
    </CardWidget>
  );
}
