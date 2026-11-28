import {
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { GraficoBarre, Statistica } from '@/components/ui/Grafico';
import { Tabs } from '@/components/ui/Tabs';
import { useImpostazione } from '@/db/impostazioni';
import { formatCon, INIZIO_SETTIMANA } from '@/lib/date';
import { statisticheFolletto } from '@/lib/folletto';
import { formatEuro, formatNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import type { Appuntamento } from './dati';

type Periodo = 'settimana' | 'mese';
const opz = { weekStartsOn: INIZIO_SETTIMANA } as const;

function intervallo(p: Periodo, rif: Date) {
  return p === 'settimana'
    ? { da: startOfWeek(rif, opz), a: new Date(endOfWeek(rif, opz).getTime() + 1) }
    : { da: startOfMonth(rif), a: new Date(endOfMonth(rif).getTime() + 1) };
}

export function StatisticheFolletto({ appuntamenti }: { appuntamenti: Appuntamento[] }) {
  const { colori } = useTema();
  const imponibile = useImpostazione('follettoImponibilePct');
  const ritenuta = useImpostazione('follettoRitenutaPct');
  const [periodo, setPeriodo] = useState<Periodo>('mese');
  const [rif, setRif] = useState(new Date());
  const { da, a } = intervallo(periodo, rif);
  const s = statisticheFolletto(appuntamenti, da, a, imponibile, ritenuta);

  const storico = Array.from({ length: periodo === 'settimana' ? 8 : 6 }, (_, i) => {
    const r = periodo === 'settimana' ? subWeeks(rif, 7 - i) : subMonths(rif, 5 - i);
    const iv = intervallo(periodo, r);
    const st = statisticheFolletto(appuntamenti, iv.da, iv.a, imponibile, ritenuta);
    return {
      valore: st.netto,
      etichetta: periodo === 'settimana' ? formatCon(iv.da, 'd/M') : formatCon(iv.da, 'MMM'),
    };
  });

  const titolo =
    periodo === 'settimana'
      ? `${formatCon(da, 'd MMM')} – ${formatCon(new Date(a.getTime() - 1), 'd MMM yyyy')}`
      : formatCon(da, 'MMMM yyyy');
  const sposta = (v: 1 | -1) =>
    setRif((r) =>
      periodo === 'settimana'
        ? v === 1
          ? addWeeks(r, 1)
          : subWeeks(r, 1)
        : v === 1
          ? addMonths(r, 1)
          : subMonths(r, 1),
    );

  return (
    <View>
      <Tabs
        voci={[
          { valore: 'settimana', etichetta: 'Settimana' },
          { valore: 'mese', etichetta: 'Mese' },
        ]}
        valore={periodo}
        onCambia={setPeriodo}
        className="mb-3"
      />
      <View className="mb-3 flex-row items-center">
        <Pressable
          accessibilityLabel="Periodo precedente"
          onPress={() => sposta(-1)}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronLeft size={22} color={colori.testo} />
        </Pressable>
        <Text className="flex-1 text-center text-base font-semibold capitalize text-testo">
          {titolo}
        </Text>
        <Pressable
          accessibilityLabel="Periodo successivo"
          onPress={() => sposta(1)}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronRight size={22} color={colori.testo} />
        </Pressable>
      </View>
      <View className="mb-4 flex-row flex-wrap gap-3">
        <Statistica
          etichetta="Dimostrazioni"
          valore={String(s.dimostrazioni)}
          dettaglio={`${s.appuntamenti} appuntamenti`}
        />
        <Statistica
          etichetta="Vendite"
          valore={String(s.vendite)}
          colore={colori.successo}
          dettaglio={s.fatturato ? `${formatEuro(s.fatturato)} venduto` : undefined}
        />
        <Statistica etichetta="Conversione" valore={`${formatNumero(s.conversione * 100, 0)}%`} />
        <Statistica
          etichetta="Da fare"
          valore={String(s.programmati + s.rimandati)}
          dettaglio={s.annullati ? `${s.annullati} annullati` : undefined}
        />
        <Statistica etichetta="Provvigioni lorde" valore={formatEuro(s.lordo)} />
        <Statistica
          etichetta="Provvigioni nette"
          valore={formatEuro(s.netto)}
          colore={colori.successo}
          dettaglio={`imponibile ${imponibile}%, ritenuta ${ritenuta}%`}
        />
      </View>
      <View className="rounded-2xl border border-bordo bg-superficie p-3">
        <Text className="mb-2 text-sm font-semibold text-testo">
          Provvigioni nette per {periodo === 'settimana' ? 'settimana' : 'mese'}
        </Text>
        <GraficoBarre barre={storico} colore={colori.successo} />
      </View>
    </View>
  );
}
