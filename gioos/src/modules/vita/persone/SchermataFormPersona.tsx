import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import type { Relazione } from '@/db/schema';
import { aGiornoISO } from '@/lib/date';
import { parseScadenza } from '@/lib/scadenze';

import { leggiPersona, RELAZIONI, salvaPersona } from './dati';

const FREQUENZE = [7, 14, 30, 60, 90];

export default function SchermataFormPersona() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [nome, setNome] = useState('');
  const [relazione, setRelazione] = useState<Relazione>('amico');
  const [telefono, setTelefono] = useState('');
  const [compleanno, setCompleanno] = useState<Date | null>(null);
  const [frequenza, setFrequenza] = useState('14');
  const [note, setNote] = useState('');
  const [errori, setErrori] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (!id) return;
    void leggiPersona(id).then((p) => {
      if (!p) return;
      setNome(p.nome);
      setRelazione(p.relazione);
      setTelefono(p.telefono ?? '');
      setCompleanno(parseScadenza(p.compleanno)?.data ?? null);
      setFrequenza(String(p.frequenzaGiorni));
      setNote(p.note);
    });
  }, [id]);

  const salva = async () => {
    const f = Number(frequenza);
    const e = {
      nome: nome.trim() ? undefined : 'Inserisci il nome',
      frequenza:
        Number.isInteger(f) && f >= 0 && f <= 3650 ? undefined : 'Numero di giorni non valido',
    };
    setErrori(e);
    if (e.nome || e.frequenza) return;
    const nuovo = await salvaPersona(id ?? null, {
      nome,
      relazione,
      telefono,
      compleanno: compleanno ? aGiornoISO(compleanno) : null,
      frequenzaGiorni: f,
      note,
    });
    if (id) router.back();
    else router.replace(`/persone/${nuovo}`);
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Modifica persona' : 'Nuova persona' }} />
      <Input
        etichetta="Nome"
        value={nome}
        onChangeText={setNome}
        errore={errori.nome}
        autoFocus={!id}
      />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Relazione</Text>
      <View className="mb-4">
        <SceltaChip<Relazione>
          opzioni={(Object.keys(RELAZIONI) as Relazione[]).map((r) => ({
            valore: r,
            etichetta: RELAZIONI[r],
          }))}
          valore={relazione}
          onCambia={setRelazione}
        />
      </View>
      <Input
        etichetta="Telefono"
        keyboardType="phone-pad"
        value={telefono}
        onChangeText={setTelefono}
        placeholder="Per Chiama e WhatsApp"
      />
      <DatePicker
        etichetta="Compleanno"
        valore={compleanno}
        onCambia={setCompleanno}
        facoltativo
        segnaposto="Non indicato"
      />
      <Input
        etichetta="Sentire ogni (giorni)"
        keyboardType="number-pad"
        value={frequenza}
        onChangeText={setFrequenza}
        errore={errori.frequenza}
        aiuto="0 = nessun promemoria"
      />
      <View className="-mt-2 mb-4 flex-row flex-wrap gap-2">
        {FREQUENZE.map((f) => (
          <Button
            key={f}
            titolo={`${f} gg`}
            variante={String(f) === frequenza ? 'primario' : 'secondario'}
            piccolo
            onPress={() => setFrequenza(String(f))}
          />
        ))}
      </View>
      <Input
        etichetta="Note"
        value={note}
        onChangeText={setNote}
        multiline
        style={{ minHeight: 80, textAlignVertical: 'top' }}
        placeholder="Interessi, figli, cose da ricordare…"
      />
      <View className="gap-3">
        <Button titolo="Salva" onPress={() => void salva()} />
        <Button titolo="Annulla" variante="secondario" onPress={() => router.back()} />
      </View>
    </Schermata>
  );
}
