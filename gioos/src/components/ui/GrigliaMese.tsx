import {
  addDays,
  endOfMonth,
  endOfWeek,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { Pressable, Text, View } from 'react-native';

import { INIZIO_SETTIMANA } from '@/lib/date';

const GIORNI = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

/** Tutti i giorni (da lunedì a domenica) che compongono la griglia del mese. */
export function giorniGrigliaMese(mese: Date): Date[] {
  const da = startOfWeek(startOfMonth(mese), { weekStartsOn: INIZIO_SETTIMANA });
  const a = endOfWeek(endOfMonth(mese), { weekStartsOn: INIZIO_SETTIMANA });
  const giorni: Date[] = [];
  for (let d = da; d <= a; d = addDays(d, 1)) giorni.push(d);
  return giorni;
}

type Props = {
  mese: Date;
  selezionato: Date | null;
  onSeleziona: (giorno: Date) => void;
  /** Colori dei pallini sotto il numero (massimo 3 mostrati). */
  marcatori?: (giorno: Date) => string[];
  altezzaCella?: number;
};

export function GrigliaMese({
  mese,
  selezionato,
  onSeleziona,
  marcatori,
  altezzaCella = 48,
}: Props) {
  const giorni = giorniGrigliaMese(mese);
  const settimane: Date[][] = [];
  for (let i = 0; i < giorni.length; i += 7) settimane.push(giorni.slice(i, i + 7));

  return (
    <View>
      <View className="mb-1 flex-row">
        {GIORNI.map((g, i) => (
          <Text key={i} className="flex-1 text-center text-xs font-semibold text-tenue">
            {g}
          </Text>
        ))}
      </View>
      {settimane.map((s) => (
        <View key={s[0]?.toISOString()} className="flex-row">
          {s.map((g) => {
            const sel = selezionato !== null && isSameDay(g, selezionato);
            const oggi = isToday(g);
            const fuori = !isSameMonth(g, mese);
            const punti = marcatori ? marcatori(g).slice(0, 3) : [];
            return (
              <Pressable
                key={g.toISOString()}
                accessibilityRole="button"
                accessibilityLabel={g.toLocaleDateString('it-IT')}
                accessibilityState={{ selected: sel }}
                onPress={() => onSeleziona(g)}
                className="flex-1 items-center justify-center"
                style={{ height: altezzaCella }}
              >
                <View
                  className={`h-9 w-9 items-center justify-center rounded-full ${sel ? 'bg-primario' : oggi ? 'border border-primario' : ''}`}
                >
                  <Text
                    className={`text-sm ${sel ? 'font-bold text-su-primario' : fuori ? 'text-tenue opacity-50' : oggi ? 'font-bold text-primario' : 'text-testo'}`}
                  >
                    {g.getDate()}
                  </Text>
                </View>
                <View className="mt-0.5 h-1.5 flex-row gap-0.5">
                  {punti.map((c, i) => (
                    <View
                      key={i}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
