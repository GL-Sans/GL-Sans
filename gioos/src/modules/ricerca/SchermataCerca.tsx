import { router, Stack } from 'expo-router';
import { Search } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { GruppoRighe, Riga } from '@/components/ui/Riga';
import { Schermata } from '@/components/ui/Schermata';
import { cercaOvunque } from '@/modules/registry';
import type { DefinizioneModulo, RisultatoRicerca } from '@/modules/tipi';
import { useTema } from '@/theme/TemaProvider';

type Gruppo = { modulo: DefinizioneModulo; risultati: RisultatoRicerca[] };

/** Ricerca globale su tutti i moduli e sugli eventi del calendario (±90 giorni). */
export default function SchermataCerca() {
  const { colori } = useTema();
  const [testo, setTesto] = useState('');
  const [gruppi, setGruppi] = useState<Gruppo[]>([]);
  const [cercando, setCercando] = useState(false);
  const q = testo.trim();

  useEffect(() => {
    if (q.length < 2) return;
    let annullata = false;
    const t = setTimeout(() => {
      setCercando(true);
      cercaOvunque(q)
        .then((r) => {
          if (!annullata) setGruppi(r);
        })
        .finally(() => {
          if (!annullata) setCercando(false);
        });
    }, 300);
    return () => {
      annullata = true;
      clearTimeout(t);
    };
  }, [q]);

  const visibili = q.length < 2 ? [] : gruppi;

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: 'Cerca' }} />
      <View className="mb-4 min-h-tocco flex-row items-center rounded-xl border border-bordo bg-rialzo px-3">
        <Search size={20} color={colori.tenue} />
        <TextInput
          autoFocus
          value={testo}
          onChangeText={setTesto}
          placeholder="Cerca in task, note, persone, eventi…"
          placeholderTextColor={colori.tenue}
          className="ml-2 flex-1 py-3 text-base text-testo"
          returnKeyType="search"
        />
        {cercando ? <ActivityIndicator color={colori.primario} /> : null}
      </View>
      {q.length < 2 ? (
        <Text className="text-center text-sm text-tenue">Scrivi almeno 2 caratteri.</Text>
      ) : !cercando && visibili.length === 0 ? (
        <EmptyState
          icona={Search}
          titolo="Nessun risultato"
          descrizione={`Niente trovato per «${q}».`}
        />
      ) : (
        visibili.map((g) => (
          <View key={g.modulo.id} className="mb-5">
            <Text className="mb-2 px-1 text-xs font-bold uppercase tracking-wider text-tenue">
              {g.modulo.nome} · {g.risultati.length}
            </Text>
            <GruppoRighe>
              {g.risultati.map((r, i) => (
                <Riga
                  key={r.chiave}
                  titolo={r.titolo}
                  sottotitolo={r.sottotitolo}
                  icona={g.modulo.icona}
                  coloreIcona={g.modulo.colore}
                  ultima={i === g.risultati.length - 1}
                  onPress={() => router.push(r.rotta)}
                />
              ))}
            </GruppoRighe>
          </View>
        ))
      )}
    </Schermata>
  );
}
