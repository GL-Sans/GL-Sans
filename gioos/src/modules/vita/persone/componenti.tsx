import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { useToast } from '@/components/ui/Toast';
import type { TipoInterazione } from '@/db/schema';
import { vibrazioneSuccesso } from '@/lib/aptico';
import { useTema } from '@/theme/TemaProvider';

import { registraInterazione, TIPI_INTERAZIONE } from './dati';

/** Pulsante "Sentito oggi": registra subito un contatto di oggi. */
export function PulsanteSentito({
  personId,
  nome,
  tipo = 'messaggio',
  compatto = false,
}: {
  personId: string;
  nome: string;
  tipo?: TipoInterazione;
  compatto?: boolean;
}) {
  const { colori } = useTema();
  const toast = useToast();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sentito oggi ${nome}`}
      onPress={async () => {
        await registraInterazione(personId, tipo);
        vibrazioneSuccesso();
        toast({ messaggio: `${nome}: contatto di oggi registrato`, tipo: 'successo' });
      }}
      className={`min-h-tocco flex-row items-center justify-center rounded-xl border border-bordo bg-rialzo ${compatto ? 'min-w-tocco' : 'flex-1 px-3'}`}
    >
      <Check size={18} color={colori.successo} />
      {compatto ? null : (
        <Text className="ml-2 text-sm font-semibold text-testo">Sentito oggi</Text>
      )}
    </Pressable>
  );
}

/** Scelta rapida del tipo di contatto. */
export function SheetTipoContatto({
  visibile,
  onChiudi,
  onScegli,
}: {
  visibile: boolean;
  onChiudi: () => void;
  onScegli: (t: TipoInterazione) => void;
}) {
  return (
    <BottomSheet visibile={visibile} onChiudi={onChiudi} titolo="Come vi siete sentiti?">
      <View className="gap-2 pb-2">
        {(Object.keys(TIPI_INTERAZIONE) as TipoInterazione[]).map((t) => (
          <Pressable
            key={t}
            accessibilityRole="button"
            onPress={() => onScegli(t)}
            className="min-h-tocco justify-center rounded-xl border border-bordo bg-rialzo px-4"
          >
            <Text className="text-base text-testo">{TIPI_INTERAZIONE[t]}</Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}
