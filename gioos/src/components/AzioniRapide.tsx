import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { azioniRapide } from '@/modules/registry';

import { BottomSheet } from './ui/BottomSheet';
import { useToast } from './ui/Toast';

type Props = { visibile: boolean; onChiudi: () => void };

/** Contenuto del pulsante "+": crea velocemente evento, task, nota, ecc. */
export function AzioniRapide({ visibile, onChiudi }: Props) {
  const toast = useToast();
  const azioni = azioniRapide();

  return (
    <BottomSheet visibile={visibile} onChiudi={onChiudi} titolo="Crea">
      <View className="flex-row flex-wrap justify-between pb-2">
        {azioni.map((a) => {
          const Icona = a.icona;
          return (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={a.pronta ? a.etichetta : `${a.etichetta}, in arrivo`}
              onPress={() => {
                onChiudi();
                if (a.pronta) router.push(a.rotta);
                else
                  toast({
                    messaggio: `«${a.etichetta}» sarà disponibile in un prossimo aggiornamento`,
                  });
              }}
              className={`mb-3 w-[31%] items-center rounded-2xl border border-bordo bg-rialzo px-2 py-4 active:opacity-70 ${a.pronta ? '' : 'opacity-50'}`}
            >
              <View
                className="mb-2 h-11 w-11 items-center justify-center rounded-full"
                style={{ backgroundColor: `${a.colore}26` }}
              >
                <Icona size={22} color={a.colore} />
              </View>
              <Text className="text-center text-sm font-medium text-testo" numberOfLines={2}>
                {a.etichetta}
              </Text>
              {a.pronta ? null : <Text className="mt-0.5 text-xs text-tenue">In arrivo</Text>}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}
