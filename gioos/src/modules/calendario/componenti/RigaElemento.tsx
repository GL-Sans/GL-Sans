import { Flag, Repeat } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { formatData, formatOra } from '@/lib/date';
import { useTema } from '@/theme/TemaProvider';

import type { ElementoCalendario } from '../stato';

export function descriviOrario(el: ElementoCalendario, giorno?: Date): string {
  if (el.tuttoIlGiorno) {
    const giorni = Math.round((el.fine.getTime() - el.inizio.getTime()) / 86400000);
    return giorni > 1
      ? `Tutto il giorno · fino al ${formatData(new Date(el.fine.getTime() - 86400000))}`
      : 'Tutto il giorno';
  }
  if (el.tipo === 'scadenza' || el.fine.getTime() === el.inizio.getTime())
    return formatOra(el.inizio);
  const stessoGiorno = el.inizio.toDateString() === el.fine.toDateString();
  if (!stessoGiorno && giorno && giorno.toDateString() !== el.inizio.toDateString()) {
    return `fino alle ${formatOra(el.fine)} del ${formatData(el.fine)}`;
  }
  return stessoGiorno
    ? `${formatOra(el.inizio)} – ${formatOra(el.fine)}`
    : `${formatOra(el.inizio)} → ${formatData(el.fine)} ${formatOra(el.fine)}`;
}

type Props = { elemento: ElementoCalendario; giorno?: Date; onPress: () => void };

/** Riga di un evento del telefono o di una scadenza dell'app. */
export function RigaElemento({ elemento: el, giorno, onPress }: Props) {
  const { colori } = useTema();
  const titolo = el.tipo === 'evento' ? el.evento.titolo || '(senza titolo)' : el.scadenza.titolo;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titolo}, ${descriviOrario(el, giorno)}`}
      onPress={onPress}
      className="min-h-tocco flex-row items-stretch rounded-xl bg-superficie active:opacity-70"
    >
      <View className="w-1.5 rounded-l-xl" style={{ backgroundColor: el.colore }} />
      <View className="flex-1 px-3 py-2.5">
        <View className="flex-row items-center gap-1.5">
          {el.tipo === 'scadenza' ? <Flag size={14} color={el.colore} /> : null}
          <Text className="flex-1 text-base font-medium text-testo" numberOfLines={2}>
            {titolo}
          </Text>
          {el.tipo === 'evento' && el.evento.ricorrente ? (
            <Repeat size={14} color={colori.tenue} />
          ) : null}
        </View>
        <Text className="mt-0.5 text-sm text-tenue">{descriviOrario(el, giorno)}</Text>
        {el.tipo === 'evento' && el.evento.luogo ? (
          <Text className="text-sm text-tenue" numberOfLines={1}>
            {el.evento.luogo}
          </Text>
        ) : null}
        <View className="mt-1 flex-row flex-wrap gap-1.5">
          {el.tipo === 'scadenza' ? <Badge testo="Scadenza app" colore={el.colore} /> : null}
          {el.tipo === 'evento' && el.evento.calendari.length > 1 ? (
            <Badge testo={`in ${el.evento.calendari.length} calendari`} />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
