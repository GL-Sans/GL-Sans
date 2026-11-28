import { router } from 'expo-router';
import { Cake, Plus, Search, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Schermata } from '@/components/ui/Schermata';
import { INFO_AREE } from '@/lib/aree';
import { contoAllaRovescia } from '@/lib/scadenze';
import {
  daSentire,
  fraseDaSentire,
  giorniSenzaContatto,
  ordinaDaSentire,
  prossimoCompleanno,
} from '@/lib/persone';
import { useTema } from '@/theme/TemaProvider';

import { PulsanteSentito } from './componenti';
import { RELAZIONI, usePersone } from './dati';

export default function SchermataPersone() {
  const { colori } = useTema();
  const persone = usePersone();
  const [testo, setTesto] = useState('');
  const q = testo.trim().toLowerCase();
  const ordinate = ordinaDaSentire(
    persone.filter((p) => !q || `${p.nome} ${p.note}`.toLowerCase().includes(q)),
  );
  const compleanni = persone
    .map((p) => ({ p, c: prossimoCompleanno(p.compleanno) }))
    .filter(
      (
        x,
      ): x is {
        p: (typeof persone)[number];
        c: NonNullable<ReturnType<typeof prossimoCompleanno>>;
      } => x.c !== null && x.c.giorni <= 30,
    )
    .sort((a, b) => a.c.giorni - b.c.giorni);

  const nuovo = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nuova persona"
      onPress={() => router.push('/persone/modifica')}
      className="min-h-tocco min-w-tocco items-center justify-center rounded-full"
      style={{ backgroundColor: INFO_AREE.personale.colore }}
    >
      <Plus size={24} color="#FFFFFF" />
    </Pressable>
  );

  return (
    <Schermata safeTop={false} titolo="Persone" destra={nuovo}>
      {persone.length === 0 ? (
        <EmptyState
          icona={Users}
          titolo="Nessuna persona"
          descrizione="Aggiungi amici e familiari con ogni quanto vuoi sentirli: GioOS ti ricorda chi non senti da troppo."
          azione={{
            etichetta: 'Aggiungi persona',
            onPress: () => router.push('/persone/modifica'),
          }}
        />
      ) : (
        <>
          {compleanni.length > 0 ? (
            <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
              <View className="mb-2 flex-row items-center gap-2">
                <Cake size={18} color={INFO_AREE.personale.colore} />
                <Text className="text-sm font-semibold text-testo">
                  Compleanni nei prossimi 30 giorni
                </Text>
              </View>
              {compleanni.map(({ p, c }) => (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/persone/${p.id}`)}
                  className="min-h-tocco flex-row items-center"
                >
                  <Text className="flex-1 text-base text-testo">
                    {p.nome}
                    {c.anni !== null ? ` · ${c.anni} anni` : ''}
                  </Text>
                  <Text
                    className="font-semibold"
                    style={{ color: c.giorni <= 3 ? INFO_AREE.personale.colore : colori.tenue }}
                  >
                    {contoAllaRovescia(c.giorni)}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <View className="mb-3 min-h-tocco flex-row items-center rounded-xl border border-bordo bg-rialzo px-3">
            <Search size={18} color={colori.tenue} />
            <TextInput
              value={testo}
              onChangeText={setTesto}
              placeholder="Cerca"
              placeholderTextColor={colori.tenue}
              className="ml-2 flex-1 py-2 text-base text-testo"
            />
          </View>
          <View className="gap-2">
            {ordinate.map((p) => {
              const ritardoso = daSentire(p);
              const g = giorniSenzaContatto(p);
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/persone/${p.id}`)}
                  className="flex-row items-center rounded-xl border border-bordo bg-superficie p-3 active:opacity-70"
                >
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="text-base font-semibold text-testo">{p.nome}</Text>
                      <Badge testo={RELAZIONI[p.relazione]} />
                    </View>
                    <Text
                      className="mt-0.5 text-sm"
                      style={{ color: ritardoso ? colori.pericolo : colori.tenue }}
                    >
                      {ritardoso
                        ? fraseDaSentire(p)
                        : p.ultimoContatto
                          ? `Sentito ${g === 0 ? 'oggi' : `${g} giorni fa`} · ogni ${p.frequenzaGiorni} giorni`
                          : 'Nessun contatto registrato'}
                    </Text>
                  </View>
                  <PulsanteSentito personId={p.id} nome={p.nome} compatto />
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Schermata>
  );
}
