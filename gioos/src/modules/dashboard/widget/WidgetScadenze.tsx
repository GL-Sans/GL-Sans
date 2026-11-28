import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns';
import { router } from 'expo-router';
import { Hourglass } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatData } from '@/lib/date';
import { contoAllaRovescia } from '@/lib/scadenze';
import { useElementiCalendario } from '@/modules/calendario/stato';
import { useTema } from '@/theme/TemaProvider';

import { CardWidget, VuotoWidget } from './CardWidget';

/** Scadenze dei moduli nei prossimi 30 giorni, con conto alla rovescia. */
export function WidgetScadenze() {
  const { colori } = useTema();
  const oggi = useMemo(() => startOfDay(new Date()), []);
  const fine = useMemo(() => addDays(oggi, 31), [oggi]);
  const { elementi } = useElementiCalendario(oggi, fine);
  const scadenze = elementi.filter((e) => e.tipo === 'scadenza');

  return (
    <CardWidget titolo="Prossime scadenze" icona={Hourglass} colore={colori.avviso}>
      {scadenze.length === 0 ? (
        <VuotoWidget testo="Nessuna scadenza nei prossimi 30 giorni" />
      ) : (
        <View className="gap-1">
          {scadenze.slice(0, 8).map((el) => {
            if (el.tipo !== 'scadenza') return null;
            const giorni = differenceInCalendarDays(el.inizio, oggi);
            return (
              <Pressable
                key={el.chiave}
                accessibilityRole="button"
                onPress={() => router.push(el.scadenza.rotta)}
                className="min-h-tocco flex-row items-center active:opacity-70"
              >
                <View
                  className="mr-3 h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: el.colore }}
                />
                <View className="flex-1">
                  <Text className="text-base text-testo" numberOfLines={1}>
                    {el.scadenza.titolo}
                  </Text>
                  <Text className="text-xs text-tenue">{formatData(el.inizio)}</Text>
                </View>
                <Text
                  className="text-sm font-semibold"
                  style={{ color: giorni <= 3 ? colori.avviso : colori.tenue }}
                >
                  {contoAllaRovescia(giorni)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </CardWidget>
  );
}
