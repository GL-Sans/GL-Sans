import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { CalendarDays, Ellipsis, House, LayoutGrid, type LucideIcon } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useTema } from '@/theme/TemaProvider';

import { AzioniRapide } from './AzioniRapide';
import { FAB } from './ui/FAB';

const VOCI: Record<string, { etichetta: string; icona: LucideIcon }> = {
  index: { etichetta: 'Home', icona: House },
  calendario: { etichetta: 'Calendario', icona: CalendarDays },
  schede: { etichetta: 'Schede', icona: LayoutGrid },
  altro: { etichetta: 'Altro', icona: Ellipsis },
};

/** Tab bar in basso con il pulsante "+" al centro. */
export function BarraTab({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colori } = useTema();
  const [azioniAperte, setAzioniAperte] = useState(false);
  const meta = Math.ceil(state.routes.length / 2);

  return (
    <View
      className="flex-row items-center border-t border-bordo bg-superficie px-2"
      style={{ paddingBottom: Math.max(insets.bottom, 8), paddingTop: 6 }}
    >
      {state.routes.map((route, index) => {
        const voce = VOCI[route.name];
        if (!voce) return null;
        const attiva = index === state.index;
        const Icona = voce.icona;
        const colore = attiva ? colori.primario : colori.tenue;
        const onPress = () => {
          const evento = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!attiva && !evento.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Fragment key={route.key}>
            {index === meta ? (
              <View className="items-center px-2">
                <FAB onPress={() => setAzioniAperte(true)} etichetta="Crea nuovo" />
              </View>
            ) : null}
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: attiva }}
              accessibilityLabel={voce.etichetta}
              onPress={onPress}
              className="min-h-tocco flex-1 items-center justify-center py-1"
            >
              <Icona size={24} color={colore} strokeWidth={attiva ? 2.4 : 2} />
              <Text className="mt-0.5 text-xs font-medium" style={{ color: colore }}>
                {voce.etichetta}
              </Text>
            </Pressable>
          </Fragment>
        );
      })}
      <AzioniRapide visibile={azioniAperte} onChiudi={() => setAzioniAperte(false)} />
    </View>
  );
}
