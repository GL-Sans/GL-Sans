import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { moduliPerSezione } from '@/modules/registry';

export default function SchermataSchede() {
  const toast = useToast();
  const moduli = moduliPerSezione('schede');

  return (
    <Schermata titolo="Schede" sottotitolo="Tutte le aree della tua vita">
      <View className="flex-row flex-wrap justify-between">
        {moduli.map((m) => {
          const Icona = m.icona;
          return (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={m.pronto ? m.nome : `${m.nome}, in arrivo`}
              onPress={() =>
                m.pronto
                  ? router.push(m.rotta)
                  : toast({ messaggio: `${m.nome} sarà disponibile in un prossimo aggiornamento` })
              }
              className="mb-3 w-[48.5%] rounded-2xl border border-bordo bg-superficie p-4 active:opacity-80"
            >
              <View
                className="mb-3 h-11 w-11 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${m.colore}26` }}
              >
                <Icona size={22} color={m.colore} />
              </View>
              <Text className="text-base font-semibold text-testo">{m.nome}</Text>
              <Text className="mt-1 text-sm leading-5 text-tenue" numberOfLines={2}>
                {m.descrizione}
              </Text>
              {m.pronto ? null : <Badge testo="In arrivo" className="mt-3" />}
            </Pressable>
          );
        })}
      </View>
    </Schermata>
  );
}
