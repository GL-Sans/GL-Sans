import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata } from '@/components/ui/Schermata';
import { salvaImpostazione, useImpostazione } from '@/db/impostazioni';
import { risolviWidget, sposta, type PreferenzaWidget } from '@/modules/dashboard/ordine';
import { widgetDisponibili } from '@/modules/registry';
import { useTema } from '@/theme/TemaProvider';

/** Ordine e visibilità dei widget della Home. */
export default function SchermataHome() {
  const { colori } = useTema();
  const salvati = useImpostazione('widgetDashboard');
  const disponibili = useMemo(() => widgetDisponibili(), []);
  const nomi = new Map(disponibili.map((w) => [w.id, w.nome]));
  const lista = risolviWidget(
    disponibili.map((w) => w.id),
    salvati,
  );
  const salva = (l: PreferenzaWidget[]) => void salvaImpostazione('widgetDashboard', l);

  return (
    <Schermata safeTop={false}>
      <Text className="mb-4 text-sm text-tenue">
        Usa le frecce per riordinare e l&apos;interruttore per mostrare o nascondere. I widget dei
        moduli non ancora attivi compariranno qui quando saranno pronti.
      </Text>
      <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
        {lista.map((w, i) => (
          <View
            key={w.id}
            className={`min-h-tocco flex-row items-center pl-4 pr-2 ${i < lista.length - 1 ? 'border-b border-bordo' : ''}`}
          >
            <Text className={`flex-1 py-3 text-base ${w.visibile ? 'text-testo' : 'text-tenue'}`}>
              {nomi.get(w.id) ?? w.id}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sposta su ${nomi.get(w.id)}`}
              disabled={i === 0}
              onPress={() => salva(sposta(lista, i, -1))}
              className={`min-h-tocco min-w-tocco items-center justify-center ${i === 0 ? 'opacity-30' : ''}`}
            >
              <ChevronUp size={22} color={colori.testo} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sposta giù ${nomi.get(w.id)}`}
              disabled={i === lista.length - 1}
              onPress={() => salva(sposta(lista, i, 1))}
              className={`min-h-tocco min-w-tocco items-center justify-center ${i === lista.length - 1 ? 'opacity-30' : ''}`}
            >
              <ChevronDown size={22} color={colori.testo} />
            </Pressable>
            <Interruttore
              etichetta={`Mostra ${nomi.get(w.id)}`}
              valore={w.visibile}
              onCambia={(v) => salva(lista.map((x) => (x.id === w.id ? { ...x, visibile: v } : x)))}
            />
          </View>
        ))}
      </View>
    </Schermata>
  );
}
