import { router } from 'expo-router';
import { Plus, Repeat } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { useTema } from '@/theme/TemaProvider';

import { RigaAbitudine } from './componenti';
import { giorniPerAbitudine, useAbitudini, useRegistri } from './dati';

export default function SchermataAbitudini() {
  const { colori } = useTema();
  const abitudini = useAbitudini();
  const registri = useRegistri();
  const giorni = useMemo(() => giorniPerAbitudine(registri), [registri]);
  const attive = abitudini.filter((a) => a.attiva);
  const inPausa = abitudini.filter((a) => !a.attiva);

  const nuovo = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nuova abitudine"
      onPress={() => router.push('/abitudini/modifica')}
      className="min-h-tocco min-w-tocco items-center justify-center rounded-full"
      style={{ backgroundColor: '#F97316' }}
    >
      <Plus size={24} color="#FFFFFF" />
    </Pressable>
  );

  return (
    <Schermata safeTop={false} titolo="Abitudini" destra={nuovo}>
      {abitudini.length === 0 ? (
        <EmptyState
          icona={Repeat}
          titolo="Nessuna abitudine"
          descrizione="Leggere, meditare, bere acqua… spunta ogni giorno e costruisci la tua serie."
          azione={{
            etichetta: 'Nuova abitudine',
            onPress: () => router.push('/abitudini/modifica'),
          }}
        />
      ) : (
        <>
          <View className="gap-3">
            {attive.map((a) => (
              <RigaAbitudine
                key={a.id}
                a={a}
                giorni={giorni.get(a.id) ?? []}
                onApri={() => router.push(`/abitudini/${a.id}`)}
              />
            ))}
          </View>
          {inPausa.length > 0 ? (
            <View className="mt-6">
              <Text className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-tenue">
                In pausa
              </Text>
              <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
                {inPausa.map((a) => (
                  <Pressable
                    key={a.id}
                    accessibilityRole="button"
                    onPress={() => router.push(`/abitudini/${a.id}`)}
                    className="min-h-tocco justify-center border-b border-bordo px-4"
                  >
                    <Text className="text-base" style={{ color: colori.tenue }}>
                      {a.nome}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
    </Schermata>
  );
}
