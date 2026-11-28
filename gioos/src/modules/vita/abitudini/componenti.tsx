import { addDays } from 'date-fns';
import { Flame } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { SpuntaVoce } from '@/components/ui/EditorChecklist';
import { fattiQuestaSettimana, grigliaHeatmap, streak } from '@/lib/abitudini';
import { vibrazioneLeggera } from '@/lib/aptico';
import { INFO_AREE } from '@/lib/aree';
import { aGiornoISO, formatCon } from '@/lib/date';
import { useTema } from '@/theme/TemaProvider';

import { impostaGiorno, type Abitudine } from './dati';

/** Riga di un'abitudine con spunta di oggi, streak e ultimi 7 giorni. */
export function RigaAbitudine({
  a,
  giorni,
  onApri,
}: {
  a: Abitudine;
  giorni: string[];
  onApri: () => void;
}) {
  const { colori } = useTema();
  const colore = INFO_AREE[a.area].colore;
  const oggi = aGiornoISO(new Date());
  const fattoOggi = giorni.includes(oggi);
  const s = streak(a, giorni);
  const ultimi = Array.from({ length: 7 }, (_, i) => aGiornoISO(addDays(new Date(), i - 6)));
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onApri}
      className="rounded-2xl border border-bordo bg-superficie p-3 active:opacity-80"
    >
      <View className="flex-row items-center">
        <SpuntaVoce
          fatto={fattoOggi}
          etichetta={`${a.nome}: fatto oggi`}
          colore={colore}
          onPress={() => void impostaGiorno(a.id, oggi, !fattoOggi)}
        />
        <View className="flex-1">
          <Text className="text-base font-semibold text-testo">{a.nome}</Text>
          <Text className="text-xs text-tenue">
            {a.frequenza === 'giornaliera'
              ? 'Ogni giorno'
              : `${fattiQuestaSettimana(giorni)}/${a.obiettivoSettimanale ?? 1} questa settimana`}
            {a.orarioPromemoria ? ` · promemoria ${a.orarioPromemoria}` : ''}
          </Text>
        </View>
        <View className="flex-row items-center gap-1 pr-1">
          <Flame size={18} color={s > 0 ? colori.avviso : colori.tenue} />
          <Text
            className="text-base font-bold"
            style={{ color: s > 0 ? colori.avviso : colori.tenue }}
          >
            {s}
          </Text>
        </View>
      </View>
      <View className="mt-2 flex-row justify-between pl-12">
        {ultimi.map((g) => {
          const fatto = giorni.includes(g);
          return (
            <Pressable
              key={g}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: fatto }}
              accessibilityLabel={`${a.nome} ${formatCon(g, 'EEEE d MMMM')}`}
              onPress={() => {
                vibrazioneLeggera();
                void impostaGiorno(a.id, g, !fatto);
              }}
              className="min-h-tocco items-center justify-center"
            >
              <Text className="mb-0.5 text-[10px] uppercase text-tenue">
                {formatCon(g, 'EEEEE')}
              </Text>
              <View
                className="h-7 w-7 rounded-lg"
                style={{ backgroundColor: fatto ? colore : colori.rialzo }}
              />
            </Pressable>
          );
        })}
      </View>
    </Pressable>
  );
}

/** Heatmap delle ultime settimane (colonne = settimane, righe = lunedì…domenica). */
export function Heatmap({
  giorni,
  colore,
  settimane = 17,
}: {
  giorni: string[];
  colore: string;
  settimane?: number;
}) {
  const { colori } = useTema();
  const griglia = grigliaHeatmap(giorni, settimane);
  return (
    <View className="flex-row gap-[3px]">
      <View className="mr-1 justify-between py-0.5">
        {['L', '', 'M', '', 'V', '', 'D'].map((g, i) => (
          <Text key={i} className="h-3.5 text-[9px] text-tenue">
            {g}
          </Text>
        ))}
      </View>
      {griglia.map((settimana) => (
        <View key={settimana[0]?.giorno} className="flex-1 gap-[3px]">
          {settimana.map((c) => (
            <View
              key={c.giorno}
              accessibilityLabel={`${c.giorno}: ${c.fatto ? 'fatto' : 'non fatto'}`}
              className="aspect-square rounded-[3px]"
              style={{
                backgroundColor: c.futuro ? 'transparent' : c.fatto ? colore : colori.rialzo,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
