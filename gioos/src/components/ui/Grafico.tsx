import { useState } from 'react';
import { Text, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';

import { formatNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

export type Punto = { valore: number; etichetta: string };

const ALTEZZA = 180;
const LARGHEZZA_ASSE = 40;

function useLarghezza() {
  const [larghezza, setLarghezza] = useState(0);
  return {
    larghezza,
    onLayout: (e: { nativeEvent: { layout: { width: number } } }) =>
      setLarghezza(e.nativeEvent.layout.width),
  };
}

function etichetteRade(punti: Punto[], massimo = 6): string[] {
  const passo = Math.max(1, Math.ceil(punti.length / massimo));
  return punti.map((p, i) => (i % passo === 0 || i === punti.length - 1 ? p.etichetta : ''));
}

type PropsLinee = {
  punti: Punto[];
  colore?: string;
  /** Linea tratteggiata di riferimento (es. obiettivo). */
  riferimento?: number | null;
  decimali?: number;
  vuoto?: string;
};

/** Grafico a linee con area, adattato alla larghezza disponibile. */
export function GraficoLinee({
  punti,
  colore,
  riferimento = null,
  decimali = 0,
  vuoto = 'Nessun dato da mostrare',
}: PropsLinee) {
  const { colori } = useTema();
  const { larghezza, onLayout } = useLarghezza();
  const c = colore ?? colori.primario;
  if (punti.length === 0)
    return <Text className="py-6 text-center text-sm text-tenue">{vuoto}</Text>;
  const valori = punti.map((p) => p.valore);
  const massimo = Math.max(...valori, riferimento ?? -Infinity);
  const minimo = Math.min(...valori, riferimento ?? Infinity);
  const margine = (massimo - minimo) * 0.15 || Math.abs(massimo) * 0.1 || 1;
  const base = minimo >= 0 && minimo - margine < 0 ? 0 : Math.floor(minimo - margine);
  const area = larghezza - LARGHEZZA_ASSE - 16;
  const spazio = punti.length > 1 ? area / (punti.length - 1) : area;
  const etichette = etichetteRade(punti);

  return (
    <View onLayout={onLayout} style={{ minHeight: ALTEZZA + 40 }}>
      {larghezza > 0 ? (
        <LineChart
          data={punti.map((p, i) => ({ value: p.valore - base, label: etichette[i] }))}
          width={area}
          height={ALTEZZA}
          spacing={spazio}
          initialSpacing={6}
          endSpacing={6}
          color={c}
          thickness={2.5}
          dataPointsColor={c}
          dataPointsRadius={punti.length > 40 ? 0 : 3}
          areaChart
          startFillColor={c}
          endFillColor={c}
          startOpacity={0.25}
          endOpacity={0.02}
          curved
          noOfSections={4}
          maxValue={Math.max(massimo - base + margine, 1)}
          yAxisLabelWidth={LARGHEZZA_ASSE}
          formatYLabel={(v) => formatNumero(Number(v) + base, decimali)}
          yAxisTextStyle={{ color: colori.tenue, fontSize: 10 }}
          xAxisLabelTextStyle={{
            color: colori.tenue,
            fontSize: 10,
            width: 48,
            textAlign: 'center',
          }}
          rulesColor={colori.bordo}
          yAxisColor={colori.bordo}
          xAxisColor={colori.bordo}
          disableScroll
          showReferenceLine1={riferimento !== null}
          referenceLine1Position={riferimento !== null ? riferimento - base : 0}
          referenceLine1Config={{ color: colori.avviso, dashWidth: 6, dashGap: 4, thickness: 1.5 }}
        />
      ) : null}
    </View>
  );
}

type PropsBarre = {
  barre: (Punto & { colore?: string })[];
  colore?: string;
  decimali?: number;
  vuoto?: string;
};

/** Grafico a barre adattato alla larghezza disponibile. */
export function GraficoBarre({
  barre,
  colore,
  decimali = 0,
  vuoto = 'Nessun dato da mostrare',
}: PropsBarre) {
  const { colori } = useTema();
  const { larghezza, onLayout } = useLarghezza();
  if (barre.length === 0)
    return <Text className="py-6 text-center text-sm text-tenue">{vuoto}</Text>;
  const area = larghezza - LARGHEZZA_ASSE - 16;
  const slot = area / barre.length;
  const larghezzaBarra = Math.max(6, Math.min(36, slot * 0.6));
  const massimo = Math.max(...barre.map((b) => b.valore), 1);
  const etichette = etichetteRade(barre, 8);

  return (
    <View onLayout={onLayout} style={{ minHeight: ALTEZZA + 40 }}>
      {larghezza > 0 ? (
        <BarChart
          data={barre.map((b, i) => ({
            value: Math.max(b.valore, 0),
            label: etichette[i],
            frontColor: b.colore ?? colore ?? colori.primario,
          }))}
          width={area}
          height={ALTEZZA}
          barWidth={larghezzaBarra}
          spacing={slot - larghezzaBarra}
          initialSpacing={(slot - larghezzaBarra) / 2}
          roundedTop
          noOfSections={4}
          maxValue={massimo * 1.15}
          yAxisLabelWidth={LARGHEZZA_ASSE}
          formatYLabel={(v) => formatNumero(Number(v), decimali)}
          yAxisTextStyle={{ color: colori.tenue, fontSize: 10 }}
          xAxisLabelTextStyle={{
            color: colori.tenue,
            fontSize: 10,
            width: Math.max(slot, 30),
            textAlign: 'center',
          }}
          rulesColor={colori.bordo}
          yAxisColor={colori.bordo}
          xAxisColor={colori.bordo}
          disableScroll
        />
      ) : null}
    </View>
  );
}

/** Riquadro con un numero grande e un'etichetta. */
export function Statistica({
  etichetta,
  valore,
  colore,
  dettaglio,
}: {
  etichetta: string;
  valore: string;
  colore?: string;
  dettaglio?: string;
}) {
  return (
    <View className="min-w-[46%] flex-1 rounded-2xl border border-bordo bg-superficie p-3">
      <Text className="text-xs font-medium uppercase tracking-wide text-tenue">{etichetta}</Text>
      <Text
        className="mt-1 text-2xl font-bold text-testo"
        style={colore ? { color: colore } : undefined}
      >
        {valore}
      </Text>
      {dettaglio ? <Text className="text-xs text-tenue">{dettaglio}</Text> : null}
    </View>
  );
}
