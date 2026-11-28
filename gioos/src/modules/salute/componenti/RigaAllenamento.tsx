import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { INFO_AREE } from '@/lib/aree';
import { formatCon } from '@/lib/date';
import { formatPasso, passoSecondiKm } from '@/lib/salute';
import { formatMinuti } from '@/lib/timer';
import { formatNumero } from '@/lib/valuta';

import { TIPI_ALLENAMENTO, type Allenamento } from '../dati';
import { etichettaScala } from './Scala';

export function descriviAllenamento(w: Allenamento): string {
  const parti = [formatMinuti(w.durataMinuti)];
  if (w.distanzaKm) parti.push(`${formatNumero(w.distanzaKm, 2)} km`);
  const passo = passoSecondiKm(w.distanzaKm, w.tempoSecondi);
  if (passo) parti.push(formatPasso(passo));
  if (w.esercizi.length) parti.push(`${w.esercizi.length} esercizi`);
  return parti.join(' · ');
}

export function RigaAllenamento({ w }: { w: Allenamento }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/salute/allenamento', params: { id: w.id } })}
      className="flex-row items-center rounded-xl border border-bordo bg-superficie p-3 active:opacity-70"
    >
      <View
        className="mr-3 h-11 w-11 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${INFO_AREE.salute.colore}22` }}
      >
        <Text className="text-xs font-bold uppercase" style={{ color: INFO_AREE.salute.colore }}>
          {formatCon(w.data, 'EEE')}
        </Text>
        <Text className="text-sm font-bold text-testo">{formatCon(w.data, 'd/M')}</Text>
      </View>
      <View className="flex-1">
        <Text className="text-base font-semibold text-testo">{TIPI_ALLENAMENTO[w.tipo]}</Text>
        <Text className="text-sm text-tenue">{descriviAllenamento(w)}</Text>
      </View>
      <Text className="text-xs text-tenue">{etichettaScala(w.sensazione)}</Text>
    </Pressable>
  );
}
