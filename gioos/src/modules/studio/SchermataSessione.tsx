import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pause, Play, Square, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { INFO_AREE } from '@/lib/aree';
import { aGiornoISO } from '@/lib/date';
import { vibrazioneSuccesso } from '@/lib/aptico';
import { attivo, formatDurata, minutiDa } from '@/lib/timer';

import { CampoMateria } from './componenti/CampoMateria';
import {
  eliminaSessione,
  leggiSessione,
  materieUsate,
  salvaSessione,
  useConcorsi,
  useQuiz,
  useSessioni,
} from './dati';
import { useTimerStudio } from './timer';

type Bozza = { materia: string; examId: string | null; data: Date; minuti: string; note: string };

export default function SchermataSessione() {
  const { id, manuale } = useLocalSearchParams<{ id?: string; manuale?: string }>();
  const toast = useToast();
  const conferma = useConferma();
  const concorsi = useConcorsi();
  const materie = materieUsate(useSessioni(), useQuiz());
  const t = useTimerStudio();
  const [bozza, setBozza] = useState<Bozza | null>(
    manuale ? { materia: '', examId: null, data: new Date(), minuti: '60', note: '' } : null,
  );
  const [errori, setErrori] = useState<{ materia?: string; minuti?: string }>({});

  useEffect(() => {
    if (!id) return;
    void leggiSessione(id).then(
      (s) =>
        s &&
        setBozza({
          materia: s.materia,
          examId: s.examId,
          data: new Date(`${s.data}T12:00:00`),
          minuti: String(s.durataMinuti),
          note: s.note,
        }),
    );
  }, [id]);

  const opzioniConcorsi = [
    { valore: 'nessuno', etichetta: 'Nessuno' },
    ...concorsi.map((c) => ({ valore: c.id, etichetta: c.nome })),
  ];

  const salva = async () => {
    if (!bozza) return;
    const minuti = Number(bozza.minuti.replace(',', '.'));
    const e = {
      materia: bozza.materia.trim() ? undefined : 'Inserisci la materia',
      minuti:
        Number.isFinite(minuti) && minuti > 0 && minuti <= 24 * 60
          ? undefined
          : 'Minuti non validi',
    };
    setErrori(e);
    if (e.materia || e.minuti) return;
    await salvaSessione(id ?? null, {
      materia: bozza.materia,
      examId: bozza.examId,
      data: aGiornoISO(bozza.data),
      durataMinuti: Math.round(minuti),
      note: bozza.note,
    });
    if (!id && !manuale) await t.azzera();
    vibrazioneSuccesso();
    toast({ messaggio: 'Sessione salvata', tipo: 'successo' });
    router.back();
  };

  // ---------- Form (manuale, modifica o fine timer) ----------
  if (bozza) {
    return (
      <Schermata safeTop={false}>
        <Stack.Screen options={{ title: id ? 'Sessione di studio' : 'Salva la sessione' }} />
        <CampoMateria
          valore={bozza.materia}
          onCambia={(materia) => setBozza({ ...bozza, materia })}
          suggerimenti={materie}
          errore={errori.materia}
        />
        <Select
          etichetta="Concorso"
          valore={bozza.examId ?? 'nessuno'}
          opzioni={opzioniConcorsi}
          onCambia={(v) => setBozza({ ...bozza, examId: v === 'nessuno' ? null : v })}
        />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <DatePicker
              etichetta="Data"
              valore={bozza.data}
              onCambia={(d) => d && setBozza({ ...bozza, data: d })}
            />
          </View>
          <View className="w-32">
            <Input
              etichetta="Minuti"
              keyboardType="number-pad"
              value={bozza.minuti}
              onChangeText={(minuti) => setBozza({ ...bozza, minuti })}
              errore={errori.minuti}
            />
          </View>
        </View>
        <Input
          etichetta="Note"
          value={bozza.note}
          onChangeText={(note) => setBozza({ ...bozza, note })}
          multiline
          style={{ minHeight: 80, textAlignVertical: 'top' }}
          placeholder="Argomenti, pagine…"
        />
        <View className="gap-3">
          <Button titolo="Salva sessione" onPress={() => void salva()} />
          {id ? (
            <Button
              titolo="Elimina"
              icona={Trash2}
              variante="secondario"
              onPress={async () => {
                const annulla = await eliminaSessione(id);
                router.back();
                toast({
                  messaggio: 'Sessione eliminata',
                  azione: { etichetta: 'Annulla', onPress: () => void annulla() },
                });
              }}
            />
          ) : manuale ? (
            <Button titolo="Annulla" variante="secondario" onPress={() => router.back()} />
          ) : (
            <Button titolo="Torna al timer" variante="secondario" onPress={() => setBozza(null)} />
          )}
        </View>
      </Schermata>
    );
  }

  // ---------- Timer ----------
  const inUso = attivo(t.timer);
  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: 'Timer di studio' }} />
      <View
        className="mb-6 items-center rounded-3xl py-10"
        style={{ backgroundColor: `${INFO_AREE.studio.colore}1A` }}
      >
        <Text className="text-sm font-medium text-tenue">
          {t.correndo ? 'In corso' : inUso ? 'In pausa' : 'Pronto'}
        </Text>
        <Text className="text-6xl font-bold text-testo" style={{ fontVariant: ['tabular-nums'] }}>
          {formatDurata(t.trascorso)}
        </Text>
        <Text className="mt-2 px-6 text-center text-xs text-tenue">
          Il timer continua anche se esci dall&apos;app o blocchi il telefono.
        </Text>
      </View>
      <CampoMateria
        valore={t.timer.materia}
        onCambia={(materia) => void t.aggiornaDettagli({ materia })}
        suggerimenti={materie}
      />
      <Select
        etichetta="Concorso"
        valore={t.timer.examId ?? 'nessuno'}
        opzioni={opzioniConcorsi}
        onCambia={(v) => void t.aggiornaDettagli({ examId: v === 'nessuno' ? null : v })}
      />
      <View className="gap-3">
        {t.correndo ? (
          <Button
            titolo="Pausa"
            icona={Pause}
            variante="secondario"
            onPress={() => void t.pausa()}
          />
        ) : (
          <Button
            titolo={inUso ? 'Riprendi' : 'Avvia'}
            icona={Play}
            onPress={() => void t.avvia()}
          />
        )}
        {inUso ? (
          <>
            <Button
              titolo="Stop e salva"
              icona={Square}
              onPress={async () => {
                await t.pausa();
                setBozza({
                  materia: t.timer.materia,
                  examId: t.timer.examId,
                  data: new Date(t.timer.avviatoIlMs ?? Date.now()),
                  minuti: String(minutiDa(t.trascorso)),
                  note: '',
                });
              }}
            />
            <Button
              titolo="Scarta"
              variante="fantasma"
              onPress={async () => {
                const ok = await conferma({
                  titolo: 'Scartare il timer?',
                  messaggio: 'Il tempo misurato non verrà salvato.',
                  conferma: 'Scarta',
                  pericoloso: true,
                });
                if (ok) await t.azzera();
              }}
            />
          </>
        ) : (
          <Button
            titolo="Inserisci a mano"
            variante="fantasma"
            onPress={() =>
              setBozza({
                materia: t.timer.materia,
                examId: t.timer.examId,
                data: new Date(),
                minuti: '60',
                note: '',
              })
            }
          />
        )}
      </View>
    </Schermata>
  );
}
