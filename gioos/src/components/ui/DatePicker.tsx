import { addMonths, subMonths } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatCon, formatData } from '@/lib/date';
import { useTema } from '@/theme/TemaProvider';

import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { GrigliaMese } from './GrigliaMese';

type Props = {
  etichetta?: string;
  valore: Date | null;
  onCambia: (d: Date | null) => void;
  /** Mostra "Nessuna data" per svuotare il campo. */
  facoltativo?: boolean;
  segnaposto?: string;
  errore?: string;
};

/** Selettore di data con calendario mensile (settimana dal lunedì). */
export function DatePicker({
  etichetta,
  valore,
  onCambia,
  facoltativo = false,
  segnaposto = 'Scegli una data',
  errore,
}: Props) {
  const { colori } = useTema();
  const [aperto, setAperto] = useState(false);
  const [mese, setMese] = useState<Date>(valore ?? new Date());

  const apri = () => {
    setMese(valore ?? new Date());
    setAperto(true);
  };

  return (
    <View className="mb-4">
      {etichetta ? (
        <Text className="mb-1.5 text-sm font-medium text-tenue">{etichetta}</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={etichetta ?? segnaposto}
        onPress={apri}
        className={`min-h-tocco flex-row items-center rounded-xl border bg-rialzo px-3 ${errore ? 'border-pericolo' : 'border-bordo'}`}
      >
        <CalendarDays size={18} color={colori.tenue} />
        <Text className={`ml-2 flex-1 text-base ${valore ? 'text-testo' : 'text-tenue'}`}>
          {valore ? formatData(valore) : segnaposto}
        </Text>
      </Pressable>
      {errore ? <Text className="mt-1 text-sm text-pericolo">{errore}</Text> : null}
      <BottomSheet visibile={aperto} onChiudi={() => setAperto(false)} titolo={etichetta ?? 'Data'}>
        <View className="mb-2 flex-row items-center justify-between">
          <Pressable
            accessibilityLabel="Mese precedente"
            onPress={() => setMese((m) => subMonths(m, 1))}
            className="min-h-tocco min-w-tocco items-center justify-center"
          >
            <ChevronLeft size={22} color={colori.testo} />
          </Pressable>
          <Text className="text-base font-semibold capitalize text-testo">
            {formatCon(mese, 'MMMM yyyy')}
          </Text>
          <Pressable
            accessibilityLabel="Mese successivo"
            onPress={() => setMese((m) => addMonths(m, 1))}
            className="min-h-tocco min-w-tocco items-center justify-center"
          >
            <ChevronRight size={22} color={colori.testo} />
          </Pressable>
        </View>
        <GrigliaMese
          mese={mese}
          selezionato={valore}
          onSeleziona={(g) => {
            const nuova = new Date(g);
            if (valore) nuova.setHours(valore.getHours(), valore.getMinutes(), 0, 0);
            onCambia(nuova);
            setAperto(false);
          }}
        />
        <View className="mt-3 flex-row gap-3">
          <Button
            titolo="Oggi"
            variante="secondario"
            className="flex-1"
            onPress={() => {
              const oggi = new Date();
              if (valore) oggi.setHours(valore.getHours(), valore.getMinutes(), 0, 0);
              onCambia(oggi);
              setAperto(false);
            }}
          />
          {facoltativo ? (
            <Button
              titolo="Nessuna data"
              variante="secondario"
              className="flex-1"
              onPress={() => {
                onCambia(null);
                setAperto(false);
              }}
            />
          ) : null}
        </View>
      </BottomSheet>
    </View>
  );
}
