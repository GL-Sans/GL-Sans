import { router, Stack, useLocalSearchParams } from 'expo-router';
import { BookmarkPlus, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { SceltaChip } from '@/components/ui/Chip';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import type { TipoAllenamento } from '@/db/schema';
import { vibrazioneSuccesso } from '@/lib/aptico';
import { aGiornoISO } from '@/lib/date';
import { formatPasso, formatTempo, parseTempo, passoSecondiKm } from '@/lib/salute';
import { formatNumero, parseNumero } from '@/lib/valuta';

import { daRighe, EditorEsercizi, inRighe, type RigaEsercizio } from './componenti/EditorEsercizi';
import { Scala } from './componenti/Scala';
import {
  eliminaAllenamento,
  leggiAllenamento,
  leggiTemplate,
  salvaAllenamento,
  salvaTemplate,
  TIPI_ALLENAMENTO,
} from './dati';

export default function SchermataAllenamento() {
  const { id, template } = useLocalSearchParams<{ id?: string; template?: string }>();
  const toast = useToast();
  const [data, setData] = useState(new Date());
  const [tipo, setTipo] = useState<TipoAllenamento>('palestra');
  const [durata, setDurata] = useState('60');
  const [righe, setRighe] = useState<RigaEsercizio[]>([]);
  const [distanza, setDistanza] = useState('');
  const [tempo, setTempo] = useState('');
  const [sensazione, setSensazione] = useState(3);
  const [note, setNote] = useState('');
  const [errori, setErrori] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (id) {
      void leggiAllenamento(id).then((w) => {
        if (!w) return;
        setData(new Date(`${w.data}T12:00:00`));
        setTipo(w.tipo);
        setDurata(String(w.durataMinuti));
        setRighe(inRighe(w.esercizi));
        setDistanza(w.distanzaKm ? formatNumero(w.distanzaKm, 2) : '');
        setTempo(formatTempo(w.tempoSecondi));
        setSensazione(w.sensazione);
        setNote(w.note);
      });
    } else if (template) {
      void leggiTemplate(template).then((t) => {
        if (!t) return;
        setTipo(t.tipo);
        setRighe(inRighe(t.esercizi));
      });
    }
  }, [id, template]);

  const corsa = tipo === 'corsa';
  const km = parseNumero(distanza);
  const secondi = tempo.trim() ? parseTempo(tempo) : null;
  const passo = passoSecondiKm(km, secondi);

  const salva = async () => {
    const minuti = Number(durata);
    const e = {
      durata:
        Number.isInteger(minuti) && minuti > 0 && minuti < 1440 ? undefined : 'Minuti non validi',
      distanza: distanza.trim() && (km === null || km <= 0) ? 'Distanza non valida' : undefined,
      tempo: tempo.trim() && secondi === null ? 'Formato mm:ss o h:mm:ss' : undefined,
    };
    setErrori(e);
    if (Object.values(e).some(Boolean)) return;
    await salvaAllenamento(id ?? null, {
      data: aGiornoISO(data),
      tipo,
      durataMinuti: minuti,
      esercizi: corsa ? [] : daRighe(righe),
      distanzaKm: km,
      tempoSecondi: secondi,
      sensazione,
      note: note.trim(),
    });
    vibrazioneSuccesso();
    toast({ messaggio: 'Allenamento salvato', tipo: 'successo' });
    router.back();
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: id ? 'Allenamento' : 'Nuovo allenamento' }} />
      <Text className="mb-1.5 text-sm font-medium text-tenue">Tipo</Text>
      <View className="mb-4">
        <SceltaChip<TipoAllenamento>
          opzioni={(Object.keys(TIPI_ALLENAMENTO) as TipoAllenamento[]).map((t) => ({
            valore: t,
            etichetta: TIPI_ALLENAMENTO[t],
          }))}
          valore={tipo}
          onCambia={setTipo}
        />
      </View>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <DatePicker etichetta="Data" valore={data} onCambia={(d) => d && setData(d)} />
        </View>
        <View className="w-32">
          <Input
            etichetta="Durata (min)"
            keyboardType="number-pad"
            value={durata}
            onChangeText={setDurata}
            errore={errori.durata}
          />
        </View>
      </View>
      {corsa || distanza ? (
        <>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Input
                etichetta="Distanza"
                suffisso="km"
                keyboardType="decimal-pad"
                value={distanza}
                onChangeText={setDistanza}
                errore={errori.distanza}
              />
            </View>
            <View className="flex-1">
              <Input
                etichetta="Tempo"
                placeholder="mm:ss"
                value={tempo}
                onChangeText={setTempo}
                errore={errori.tempo}
              />
            </View>
          </View>
          {passo ? (
            <Text className="-mt-2 mb-4 text-base font-semibold text-successo">
              Passo medio {formatPasso(passo)}
            </Text>
          ) : null}
        </>
      ) : null}
      {!corsa ? <EditorEsercizi righe={righe} onCambia={setRighe} /> : null}
      <Scala etichetta="Sensazione" valore={sensazione} onCambia={setSensazione} />
      <Input
        etichetta="Note"
        value={note}
        onChangeText={setNote}
        multiline
        style={{ minHeight: 80, textAlignVertical: 'top' }}
      />
      <View className="gap-3">
        <Button titolo="Salva allenamento" onPress={() => void salva()} />
        {!corsa && daRighe(righe).length > 0 ? (
          <Button
            titolo="Salva come template"
            icona={BookmarkPlus}
            variante="secondario"
            onPress={async () => {
              const nome = `${TIPI_ALLENAMENTO[tipo]} ${aGiornoISO(data).split('-').reverse().join('/')}`;
              const nuovo = await salvaTemplate(null, { nome, tipo, esercizi: daRighe(righe) });
              toast({
                messaggio: 'Template creato: puoi rinominarlo',
                azione: {
                  etichetta: 'Rinomina',
                  onPress: () =>
                    router.push({ pathname: '/salute/template', params: { id: nuovo } }),
                },
              });
            }}
          />
        ) : null}
        {id ? (
          <Button
            titolo="Elimina"
            icona={Trash2}
            variante="secondario"
            onPress={async () => {
              const annulla = await eliminaAllenamento(id);
              router.back();
              toast({
                messaggio: 'Allenamento eliminato',
                azione: { etichetta: 'Annulla', onPress: () => void annulla() },
              });
            }}
          />
        ) : null}
      </View>
    </Schermata>
  );
}
