import { addMonths, startOfMonth } from 'date-fns';
import { router } from 'expo-router';
import { ClipboardCheck, GraduationCap, Plus, Timer } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { GraficoBarre, GraficoLinee, Statistica } from '@/components/ui/Grafico';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { INFO_AREE } from '@/lib/aree';
import { formatCon, formatData } from '@/lib/date';
import { contoAllaRovescia, giorniAllaScadenza } from '@/lib/scadenze';
import {
  mediaPerMateria,
  minutiPerMateria,
  minutiPerSettimana,
  percentuale,
  prossimaFase,
  seriePerMateria,
} from '@/lib/studio';
import { formatMinuti } from '@/lib/timer';
import { formatNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import { BannerTimer } from './componenti/BannerTimer';
import { STATI_CONCORSO, useConcorsi, useQuiz, useSessioni } from './dati';

type Vista = 'concorsi' | 'sessioni' | 'quiz' | 'statistiche';
const COLORE = INFO_AREE.studio.colore;

export default function SchermataStudio() {
  const { colori } = useTema();
  const concorsi = useConcorsi();
  const sessioni = useSessioni();
  const quiz = useQuiz();
  const [vista, setVista] = useState<Vista>('concorsi');
  const serie = useMemo(() => seriePerMateria(quiz), [quiz]);
  const materieQuiz = [...serie.keys()];
  const [materia, setMateria] = useState<string | null>(null);
  const materiaScelta = materia && serie.has(materia) ? materia : (materieQuiz[0] ?? null);
  const nomiConcorsi = new Map(concorsi.map((c) => [c.id, c.nome]));

  const rottaNuovo =
    vista === 'concorsi'
      ? '/studio/concorso/modifica'
      : vista === 'quiz'
        ? '/studio/quiz'
        : '/studio/sessione';
  const nuovo =
    vista === 'statistiche' ? undefined : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Aggiungi"
        onPress={() => router.push(rottaNuovo)}
        className="min-h-tocco min-w-tocco items-center justify-center rounded-full"
        style={{ backgroundColor: COLORE }}
      >
        <Plus size={24} color="#FFFFFF" />
      </Pressable>
    );

  let contenuto;
  if (vista === 'concorsi') {
    const ordinati = [...concorsi].sort(
      (a, b) =>
        (prossimaFase(a.fasi)?.quando.getTime() ?? Infinity) -
        (prossimaFase(b.fasi)?.quando.getTime() ?? Infinity),
    );
    contenuto =
      concorsi.length === 0 ? (
        <EmptyState
          icona={GraduationCap}
          titolo="Nessun concorso"
          descrizione="Aggiungi un concorso con le sue fasi: preselettiva, scritto, orale…"
          azione={{
            etichetta: 'Nuovo concorso',
            onPress: () => router.push('/studio/concorso/modifica'),
          }}
        />
      ) : (
        <View className="gap-3">
          {ordinati.map((c) => {
            const p = prossimaFase(c.fasi);
            const g = p ? giorniAllaScadenza(p.data) : null;
            const stato = STATI_CONCORSO[c.stato];
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => router.push(`/studio/concorso/${c.id}`)}
                className="rounded-2xl border border-bordo bg-superficie p-4 active:opacity-70"
              >
                <View className="flex-row items-start">
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-testo">{c.nome}</Text>
                    {c.ente ? <Text className="text-sm text-tenue">{c.ente}</Text> : null}
                  </View>
                  <Badge testo={stato.etichetta} colore={stato.colore} />
                </View>
                {p ? (
                  <View className="mt-3 flex-row items-center rounded-xl bg-rialzo p-3">
                    <View className="flex-1">
                      <Text className="text-sm font-medium text-testo">{p.nome}</Text>
                      <Text className="text-xs text-tenue">
                        {formatCon(p.quando, 'EEEE d MMMM yyyy')}
                        {p.luogo ? ` · ${p.luogo}` : ''}
                      </Text>
                    </View>
                    {g !== null ? (
                      <Text
                        className="text-lg font-bold"
                        style={{ color: g <= 7 ? colori.avviso : COLORE }}
                      >
                        {contoAllaRovescia(g)}
                      </Text>
                    ) : null}
                  </View>
                ) : (
                  <Text className="mt-2 text-sm text-tenue">
                    {c.fasi.length ? 'Nessuna fase in programma' : 'Nessuna fase inserita'}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      );
  } else if (vista === 'sessioni') {
    contenuto = (
      <View>
        <View className="mb-4 flex-row gap-3">
          <Button
            titolo="Avvia timer"
            icona={Timer}
            className="flex-1"
            onPress={() => router.push('/studio/sessione')}
          />
          <Button
            titolo="Inserisci"
            variante="secondario"
            onPress={() => router.push({ pathname: '/studio/sessione', params: { manuale: '1' } })}
          />
        </View>
        {sessioni.length === 0 ? (
          <EmptyState
            icona={Timer}
            titolo="Nessuna sessione"
            descrizione="Usa il timer (continua anche se esci dall'app) oppure inserisci una sessione a mano."
          />
        ) : (
          <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
            {sessioni.slice(0, 100).map((s) => (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/studio/sessione', params: { id: s.id } })}
                className="min-h-tocco flex-row items-center border-b border-bordo px-4 py-2.5"
              >
                <View className="flex-1">
                  <Text className="text-base text-testo">{s.materia || 'Senza materia'}</Text>
                  <Text className="text-xs text-tenue">
                    {formatData(s.data)}
                    {s.examId && nomiConcorsi.get(s.examId)
                      ? ` · ${nomiConcorsi.get(s.examId)}`
                      : ''}
                  </Text>
                </View>
                <Text className="text-base font-semibold text-testo">
                  {formatMinuti(s.durataMinuti)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  } else if (vista === 'quiz') {
    const punti = materiaScelta ? (serie.get(materiaScelta) ?? []) : [];
    const medie = mediaPerMateria(quiz);
    contenuto =
      quiz.length === 0 ? (
        <EmptyState
          icona={ClipboardCheck}
          titolo="Nessun quiz registrato"
          descrizione="Registra i risultati delle simulazioni per vedere i progressi per materia."
          azione={{ etichetta: 'Nuovo risultato', onPress: () => router.push('/studio/quiz') }}
        />
      ) : (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mb-3"
            contentContainerClassName="gap-2"
          >
            {materieQuiz.map((m) => (
              <Chip
                key={m}
                etichetta={m}
                attivo={m === materiaScelta}
                onPress={() => setMateria(m)}
              />
            ))}
          </ScrollView>
          <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
            <Text className="mb-2 text-sm font-semibold text-testo">
              % risposte corrette · {materiaScelta}
            </Text>
            <GraficoLinee
              punti={punti.map((p) => ({
                valore: p.percentuale,
                etichetta: formatCon(p.data, 'd/M'),
              }))}
              colore={COLORE}
              riferimento={null}
            />
          </View>
          <Text className="mb-2 text-sm font-semibold text-testo">Media per materia</Text>
          <View className="mb-4 overflow-hidden rounded-2xl border border-bordo bg-superficie">
            {medie.map((m) => (
              <View
                key={m.materia}
                className="min-h-tocco flex-row items-center border-b border-bordo px-4"
              >
                <Text className="flex-1 text-base text-testo">{m.materia}</Text>
                <Text className="mr-3 text-xs text-tenue">{m.numero} quiz</Text>
                <Text
                  className="text-base font-semibold"
                  style={{
                    color:
                      m.percentuale >= 70
                        ? colori.successo
                        : m.percentuale >= 50
                          ? colori.avviso
                          : colori.pericolo,
                  }}
                >
                  {formatNumero(m.percentuale, 1)}%
                </Text>
              </View>
            ))}
          </View>
          <Text className="mb-2 text-sm font-semibold text-testo">Ultimi risultati</Text>
          <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
            {quiz.slice(0, 50).map((q) => (
              <Pressable
                key={q.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/studio/quiz', params: { id: q.id } })}
                className="min-h-tocco flex-row items-center border-b border-bordo px-4 py-2"
              >
                <View className="flex-1">
                  <Text className="text-base text-testo">{q.materia}</Text>
                  <Text className="text-xs text-tenue">
                    {formatData(q.data)}
                    {q.durataMinuti ? ` · ${formatMinuti(q.durataMinuti)}` : ''}
                  </Text>
                </View>
                <Text className="text-base font-semibold text-testo">
                  {q.corrette}/{q.totale} · {formatNumero(percentuale(q.corrette, q.totale), 0)}%
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      );
  } else {
    const settimane = minutiPerSettimana(sessioni, 8);
    const questaSettimana = settimane[settimane.length - 1]?.minuti ?? 0;
    const meseDa = startOfMonth(new Date());
    const perMateria = minutiPerMateria(sessioni, meseDa, addMonths(meseDa, 1));
    const totaleMese = perMateria.reduce((t, m) => t + m.minuti, 0);
    contenuto =
      sessioni.length === 0 ? (
        <EmptyState
          icona={Timer}
          titolo="Ancora nessuna sessione"
          descrizione="Le statistiche si basano sulle sessioni di studio."
        />
      ) : (
        <View>
          <View className="mb-4 flex-row flex-wrap gap-3">
            <Statistica
              etichetta="Questa settimana"
              valore={formatMinuti(questaSettimana)}
              colore={COLORE}
            />
            <Statistica etichetta={formatCon(meseDa, 'MMMM')} valore={formatMinuti(totaleMese)} />
          </View>
          <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
            <Text className="mb-2 text-sm font-semibold text-testo">
              Ore di studio per settimana
            </Text>
            <GraficoBarre
              barre={settimane.map((s) => ({
                valore: Math.round((s.minuti / 60) * 10) / 10,
                etichetta: s.etichetta,
              }))}
              colore={COLORE}
              decimali={1}
            />
          </View>
          <Text className="mb-2 text-sm font-semibold capitalize text-testo">
            Per materia · {formatCon(meseDa, 'MMMM yyyy')}
          </Text>
          <View className="rounded-2xl border border-bordo bg-superficie p-4">
            {perMateria.length === 0 ? (
              <Text className="text-sm text-tenue">Nessuna sessione questo mese</Text>
            ) : null}
            {perMateria.map((m) => (
              <View key={m.materia} className="mb-3">
                <View className="mb-1 flex-row">
                  <Text className="flex-1 text-sm text-testo">{m.materia}</Text>
                  <Text className="text-sm font-semibold text-testo">{formatMinuti(m.minuti)}</Text>
                </View>
                <View className="h-2 overflow-hidden rounded-full bg-rialzo">
                  <View
                    className="h-2 rounded-full"
                    style={{
                      width: `${(m.minuti / Math.max(totaleMese, 1)) * 100}%`,
                      backgroundColor: COLORE,
                    }}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>
      );
  }

  return (
    <Schermata safeTop={false} titolo="Studio" destra={nuovo}>
      <BannerTimer />
      <Tabs
        voci={[
          { valore: 'concorsi', etichetta: 'Concorsi' },
          { valore: 'sessioni', etichetta: 'Sessioni' },
          { valore: 'quiz', etichetta: 'Quiz' },
          { valore: 'statistiche', etichetta: 'Ore' },
        ]}
        valore={vista}
        onCambia={setVista}
        className="mb-4"
      />
      {contenuto}
    </Schermata>
  );
}
