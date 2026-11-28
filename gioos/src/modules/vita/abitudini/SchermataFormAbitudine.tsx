import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import type { Area, FrequenzaAbitudine } from '@/db/schema';
import { ELENCO_AREE } from '@/lib/aree';
import { richiediPermessoNotifiche } from '@/lib/notifiche';
import { riprogrammaNotifiche } from '@/modules/notifiche-app';

import { leggiAbitudine, salvaAbitudine } from './dati';

export default function SchermataFormAbitudine() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const [nome, setNome] = useState('');
  const [area, setArea] = useState<Area>('personale');
  const [frequenza, setFrequenza] = useState<FrequenzaAbitudine>('giornaliera');
  const [obiettivo, setObiettivo] = useState('3');
  const [promemoria, setPromemoria] = useState<string | null>(null);
  const [attiva, setAttiva] = useState(true);
  const [errore, setErrore] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (!id) return;
    void leggiAbitudine(id).then((a) => {
      if (!a) return;
      setNome(a.nome);
      setArea(a.area);
      setFrequenza(a.frequenza);
      setObiettivo(String(a.obiettivoSettimanale ?? 3));
      setPromemoria(a.orarioPromemoria);
      setAttiva(a.attiva);
    });
  }, [id]);

  const salva = async () => {
    const o = Number(obiettivo);
    const e = {
      nome: nome.trim() ? undefined : 'Inserisci il nome',
      obiettivo:
        frequenza === 'settimanale' && !(Number.isInteger(o) && o >= 1 && o <= 7)
          ? 'Da 1 a 7 volte'
          : undefined,
    };
    setErrore(e);
    if (e.nome || e.obiettivo) return;
    const nuovo = await salvaAbitudine(id ?? null, {
      nome,
      area,
      frequenza,
      obiettivoSettimanale: frequenza === 'settimanale' ? o : null,
      orarioPromemoria: promemoria,
      attiva,
    });
    await riprogrammaNotifiche();
    if (id) router.back();
    else router.replace(`/abitudini/${nuovo}`);
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Modifica abitudine' : 'Nuova abitudine' }} />
      <Input
        etichetta="Nome"
        placeholder="Es. Leggere 20 minuti"
        value={nome}
        onChangeText={setNome}
        errore={errore.nome}
        autoFocus={!id}
      />
      <Select
        etichetta="Area"
        valore={area}
        opzioni={ELENCO_AREE.map((a) => ({ valore: a.id, etichetta: a.nome, colore: a.colore }))}
        onCambia={setArea}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Frequenza</Text>
      <Tabs
        voci={[
          { valore: 'giornaliera', etichetta: 'Ogni giorno' },
          { valore: 'settimanale', etichetta: 'A settimana' },
        ]}
        valore={frequenza}
        onCambia={setFrequenza}
        className="mb-4"
      />
      {frequenza === 'settimanale' ? (
        <Input
          etichetta="Volte a settimana"
          keyboardType="number-pad"
          value={obiettivo}
          onChangeText={setObiettivo}
          errore={errore.obiettivo}
        />
      ) : null}
      <View className="mb-4 flex-row items-center">
        <View className="flex-1 pr-3">
          <Text className="text-base text-testo">Promemoria giornaliero</Text>
          <Text className="text-sm text-tenue">
            Solo nei giorni in cui non l&apos;hai ancora fatta
          </Text>
        </View>
        <Interruttore
          etichetta="Promemoria giornaliero"
          valore={promemoria !== null}
          onCambia={async (v) => {
            if (!v) return setPromemoria(null);
            if (!(await richiediPermessoNotifiche())) {
              toast({ messaggio: 'Permesso notifiche negato', tipo: 'errore' });
              return;
            }
            setPromemoria('21:00');
          }}
        />
      </View>
      {promemoria !== null ? (
        <TimePicker
          etichetta="Orario del promemoria"
          valore={promemoria}
          onCambia={setPromemoria}
        />
      ) : null}
      <View className="mb-4 flex-row items-center">
        <Text className="flex-1 text-base text-testo">Attiva</Text>
        <Interruttore etichetta="Abitudine attiva" valore={attiva} onCambia={setAttiva} />
      </View>
      <View className="gap-3">
        <Button titolo="Salva" onPress={() => void salva()} />
        <Button titolo="Annulla" variante="secondario" onPress={() => router.back()} />
      </View>
    </Schermata>
  );
}
