import { router } from 'expo-router';
import { Flame, Repeat } from 'lucide-react-native';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { SpuntaVoce } from '@/components/ui/EditorChecklist';
import { fattiQuestaSettimana, streak } from '@/lib/abitudini';
import { INFO_AREE } from '@/lib/aree';
import { aGiornoISO } from '@/lib/date';
import { CardWidget, VuotoWidget } from '@/modules/dashboard/widget/CardWidget';
import { useTema } from '@/theme/TemaProvider';

import { giorniPerAbitudine, impostaGiorno, useAbitudini, useRegistri } from './dati';

/** Abitudini di oggi: spunta con un tocco e streak. */
export function WidgetAbitudini() {
  const { colori } = useTema();
  const abitudini = useAbitudini().filter((a) => a.attiva);
  const registri = useRegistri();
  const giorni = useMemo(() => giorniPerAbitudine(registri), [registri]);
  const oggi = aGiornoISO(new Date());
  return (
    <CardWidget
      titolo="Abitudini di oggi"
      icona={Repeat}
      colore="#F97316"
      azione={{ etichetta: 'Tutte', onPress: () => router.push('/abitudini') }}
    >
      {abitudini.length === 0 ? <VuotoWidget testo="Nessuna abitudine attiva" /> : null}
      {abitudini.map((a) => {
        const g = giorni.get(a.id) ?? [];
        const fatto = g.includes(oggi);
        const s = streak(a, g);
        return (
          <View key={a.id} className="flex-row items-center">
            <SpuntaVoce
              fatto={fatto}
              etichetta={a.nome}
              colore={INFO_AREE[a.area].colore}
              onPress={() => void impostaGiorno(a.id, oggi, !fatto)}
            />
            <View className="flex-1">
              <Text className={`text-base ${fatto ? 'text-tenue line-through' : 'text-testo'}`}>
                {a.nome}
              </Text>
              {a.frequenza === 'settimanale' ? (
                <Text className="text-xs text-tenue">
                  {fattiQuestaSettimana(g)}/{a.obiettivoSettimanale ?? 1} questa settimana
                </Text>
              ) : null}
            </View>
            <Flame size={16} color={s > 0 ? colori.avviso : colori.tenue} />
            <Text
              className="ml-1 w-6 text-sm font-bold"
              style={{ color: s > 0 ? colori.avviso : colori.tenue }}
            >
              {s}
            </Text>
          </View>
        );
      })}
    </CardWidget>
  );
}
