import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { aGiornoISO } from '@/lib/date';
import { percentuale } from '@/lib/studio';
import { formatNumero } from '@/lib/valuta';

import { CampoMateria } from './componenti/CampoMateria';
import {
  eliminaQuiz,
  leggiQuiz,
  materieUsate,
  salvaQuiz,
  useConcorsi,
  useQuiz,
  useSessioni,
} from './dati';

export default function SchermataFormQuiz() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const toast = useToast();
  const concorsi = useConcorsi();
  const materie = materieUsate(useSessioni(), useQuiz());
  const [materia, setMateria] = useState('');
  const [examId, setExamId] = useState<string | null>(null);
  const [data, setData] = useState(new Date());
  const [corrette, setCorrette] = useState('');
  const [totale, setTotale] = useState('');
  const [durata, setDurata] = useState('');
  const [errori, setErrori] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (!id) return;
    void leggiQuiz(id).then((q) => {
      if (!q) return;
      setMateria(q.materia);
      setExamId(q.examId);
      setData(new Date(`${q.data}T12:00:00`));
      setCorrette(String(q.corrette));
      setTotale(String(q.totale));
      setDurata(q.durataMinuti ? String(q.durataMinuti) : '');
    });
  }, [id]);

  const c = Number(corrette);
  const tot = Number(totale);
  const valido = Number.isInteger(c) && Number.isInteger(tot) && tot > 0 && c >= 0 && c <= tot;

  const salva = async () => {
    const d = durata.trim() === '' ? null : Number(durata);
    const e = {
      materia: materia.trim() ? undefined : 'Inserisci la materia',
      totale: Number.isInteger(tot) && tot > 0 ? undefined : 'Numero di domande non valido',
      corrette: valido ? undefined : 'Le corrette devono essere tra 0 e il totale',
      durata: d === null || (Number.isFinite(d) && d > 0) ? undefined : 'Minuti non validi',
    };
    setErrori(e);
    if (Object.values(e).some(Boolean)) return;
    await salvaQuiz(id ?? null, {
      materia,
      examId,
      data: aGiornoISO(data),
      corrette: c,
      totale: tot,
      durataMinuti: d === null ? null : Math.round(d),
    });
    toast({ messaggio: 'Risultato salvato', tipo: 'successo' });
    router.back();
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Risultato quiz' : 'Nuovo risultato quiz' }} />
      <CampoMateria
        valore={materia}
        onCambia={setMateria}
        suggerimenti={materie}
        errore={errori.materia}
      />
      <Select
        etichetta="Concorso"
        valore={examId ?? 'nessuno'}
        opzioni={[
          { valore: 'nessuno', etichetta: 'Nessuno' },
          ...concorsi.map((x) => ({ valore: x.id, etichetta: x.nome })),
        ]}
        onCambia={(v) => setExamId(v === 'nessuno' ? null : v)}
      />
      <DatePicker etichetta="Data" valore={data} onCambia={(d) => d && setData(d)} />
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Input
            etichetta="Corrette"
            keyboardType="number-pad"
            value={corrette}
            onChangeText={setCorrette}
            errore={errori.corrette}
          />
        </View>
        <View className="flex-1">
          <Input
            etichetta="Totale domande"
            keyboardType="number-pad"
            value={totale}
            onChangeText={setTotale}
            errore={errori.totale}
          />
        </View>
      </View>
      {valido ? (
        <Text className="-mt-2 mb-4 text-base font-semibold text-successo">
          {formatNumero(percentuale(c, tot), 1)}% corrette
        </Text>
      ) : null}
      <Input
        etichetta="Durata (minuti, facoltativa)"
        keyboardType="number-pad"
        value={durata}
        onChangeText={setDurata}
        errore={errori.durata}
      />
      <View className="gap-3">
        <Button titolo="Salva" onPress={() => void salva()} />
        {id ? (
          <Button
            titolo="Elimina"
            icona={Trash2}
            variante="secondario"
            onPress={async () => {
              const annulla = await eliminaQuiz(id);
              router.back();
              toast({
                messaggio: 'Risultato eliminato',
                azione: { etichetta: 'Annulla', onPress: () => void annulla() },
              });
            }}
          />
        ) : null}
      </View>
    </Schermata>
  );
}
