import { addDays, isToday, startOfDay } from 'date-fns';
import { router } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Moon,
  Plus,
  Scale,
  Trophy,
  Utensils,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { GraficoLinee, Statistica } from '@/components/ui/Grafico';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useImpostazione } from '@/db/impostazioni';
import type { TipoPasto } from '@/db/schema';
import { INFO_AREE } from '@/lib/aree';
import { aGiornoISO, formatCon, formatData } from '@/lib/date';
import {
  allenamentiSettimana,
  formatValore,
  media,
  riepilogoTest,
  serieUltimiGiorni,
} from '@/lib/salute';
import { formatNumero, parseNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import { RigaAllenamento } from './componenti/RigaAllenamento';
import { etichettaScala, Scala } from './componenti/Scala';
import {
  eliminaPasto,
  eliminaPeso,
  eliminaSonno,
  PASTI,
  salvaPasto,
  salvaPeso,
  salvaSonno,
  useAllenamenti,
  usePasti,
  usePeso,
  useSonno,
  useTemplate,
  useTestFisici,
  type Pasto,
} from './dati';

type Vista = 'allenamenti' | 'test' | 'pasti' | 'corpo';
const COLORE = INFO_AREE.salute.colore;

function VistaAllenamenti() {
  const { colori } = useTema();
  const allenamenti = useAllenamenti();
  const template = useTemplate();
  const obiettivo = useImpostazione('obiettivoAllenamentiSettimanali');
  const settimana = allenamentiSettimana(allenamenti);
  const pct = Math.min(1, settimana.length / Math.max(obiettivo, 1));
  return (
    <View>
      <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-4">
        <Text className="text-sm text-tenue">Questa settimana</Text>
        <Text className="text-3xl font-bold text-testo">
          {settimana.length}{' '}
          <Text className="text-lg font-normal text-tenue">/ {obiettivo} allenamenti</Text>
        </Text>
        <View className="mt-2 h-2.5 overflow-hidden rounded-full bg-rialzo">
          <View
            className="h-2.5 rounded-full"
            style={{ width: `${pct * 100}%`, backgroundColor: pct >= 1 ? colori.successo : COLORE }}
          />
        </View>
      </View>
      <Button
        titolo="Nuovo allenamento"
        icona={Plus}
        onPress={() => router.push('/salute/allenamento')}
        className="mb-3"
      />
      <View className="mb-1 flex-row items-center justify-between">
        <Text className="text-sm font-semibold text-testo">Template</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/salute/template')}
          className="min-h-tocco justify-center px-2"
        >
          <Text className="text-sm font-semibold text-primario">+ Nuovo template</Text>
        </Pressable>
      </View>
      {template.length === 0 ? (
        <Text className="mb-4 text-sm text-tenue">
          Salva le schede che ripeti (es. «Petto e tricipiti») per riempire l&apos;allenamento con
          un tocco.
        </Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-4"
          contentContainerClassName="gap-2"
        >
          {template.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityHint="Tieni premuto per modificare il template"
              onPress={() =>
                router.push({ pathname: '/salute/allenamento', params: { template: t.id } })
              }
              onLongPress={() =>
                router.push({ pathname: '/salute/template', params: { id: t.id } })
              }
              className="min-h-tocco justify-center rounded-xl border border-bordo bg-superficie px-4"
            >
              <Text className="text-sm font-semibold text-testo">{t.nome}</Text>
              <Text className="text-xs text-tenue">{t.esercizi.length} esercizi</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <Text className="mb-2 text-sm font-semibold text-testo">Storico</Text>
      {allenamenti.length === 0 ? (
        <EmptyState
          icona={Dumbbell}
          titolo="Nessun allenamento"
          descrizione="Registra palestra, corsa o calisthenics."
        />
      ) : (
        <View className="gap-2">
          {allenamenti.slice(0, 100).map((w) => (
            <RigaAllenamento key={w.id} w={w} />
          ))}
        </View>
      )}
    </View>
  );
}

function VistaTest() {
  const { colori } = useTema();
  const test = useTestFisici();
  const riepilogo = useMemo(() => riepilogoTest(test), [test]);
  if (riepilogo.length === 0) {
    return (
      <EmptyState
        icona={Trophy}
        titolo="Nessun test fisico"
        descrizione="Registra trazioni, piegamenti, tempi sui 5 km… e segui i record rispetto all'obiettivo."
        azione={{ etichetta: 'Nuovo test', onPress: () => router.push('/salute/test') }}
      />
    );
  }
  return (
    <View className="gap-3">
      <Button titolo="Registra un test" icona={Plus} onPress={() => router.push('/salute/test')} />
      {riepilogo.map((r) => (
        <Pressable
          key={r.nome}
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: '/salute/storico-test', params: { nome: r.nome } })
          }
          className="rounded-2xl border border-bordo bg-superficie p-4 active:opacity-70"
        >
          <View className="flex-row items-center">
            <Text className="flex-1 text-base font-semibold text-testo">{r.nome}</Text>
            {r.raggiunto ? <Badge testo="Obiettivo raggiunto" colore={colori.successo} /> : null}
          </View>
          <View className="mt-2 flex-row">
            <View className="flex-1">
              <Text className="text-xs text-tenue">Record</Text>
              <Text className="text-xl font-bold" style={{ color: COLORE }}>
                {formatValore(r.record.valore, r.unita)}
              </Text>
              <Text className="text-xs text-tenue">{formatData(r.record.data)}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-xs text-tenue">Ultimo</Text>
              <Text className="text-xl font-bold text-testo">
                {formatValore(r.ultimo.valore, r.unita)}
              </Text>
              <Text className="text-xs text-tenue">{formatData(r.ultimo.data)}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-xs text-tenue">Obiettivo</Text>
              <Text className="text-xl font-bold text-testo">
                {r.obiettivo !== null ? formatValore(r.obiettivo, r.unita) : '—'}
              </Text>
              <Text className="text-xs text-tenue">
                {r.miglioreAlto ? 'più alto è meglio' : 'più basso è meglio'}
              </Text>
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function VistaPasti() {
  const { colori } = useTema();
  const toast = useToast();
  const pasti = usePasti();
  const [giorno, setGiorno] = useState(() => startOfDay(new Date()));
  const [bozza, setBozza] = useState<{
    id: string | null;
    pasto: TipoPasto;
    descrizione: string;
  } | null>(null);
  const chiave = aGiornoISO(giorno);
  const delGiorno = pasti.filter((p) => p.data === chiave);

  const apri = (pasto: TipoPasto, p?: Pasto) =>
    setBozza({ id: p?.id ?? null, pasto, descrizione: p?.descrizione ?? '' });

  return (
    <View>
      <View className="mb-3 flex-row items-center">
        <Pressable
          accessibilityLabel="Giorno precedente"
          onPress={() => setGiorno((g) => addDays(g, -1))}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronLeft size={22} color={colori.testo} />
        </Pressable>
        <Text className="flex-1 text-center text-base font-semibold capitalize text-testo">
          {isToday(giorno) ? 'Oggi' : formatCon(giorno, 'EEEE d MMMM')}
        </Text>
        <Pressable
          accessibilityLabel="Giorno successivo"
          onPress={() => setGiorno((g) => addDays(g, 1))}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronRight size={22} color={colori.testo} />
        </Pressable>
      </View>
      <View className="gap-3">
        {PASTI.map((tipo) => {
          const voci = delGiorno.filter((p) => p.pasto === tipo.valore);
          return (
            <View key={tipo.valore} className="rounded-2xl border border-bordo bg-superficie p-3">
              <View className="flex-row items-center">
                <Text className="flex-1 text-base font-semibold text-testo">{tipo.etichetta}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Aggiungi ${tipo.etichetta}`}
                  onPress={() => apri(tipo.valore)}
                  className="min-h-tocco min-w-tocco items-center justify-center"
                >
                  <Plus size={20} color={colori.primario} />
                </Pressable>
              </View>
              {voci.length === 0 ? (
                <Text className="text-sm text-tenue">Niente annotato</Text>
              ) : null}
              {voci.map((p) => (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  onPress={() => apri(tipo.valore, p)}
                  className="min-h-tocco justify-center"
                >
                  <Text className="text-base leading-6 text-testo">{p.descrizione}</Text>
                </Pressable>
              ))}
            </View>
          );
        })}
      </View>
      <BottomSheet
        visibile={bozza !== null}
        onChiudi={() => setBozza(null)}
        titolo={bozza ? PASTI.find((p) => p.valore === bozza.pasto)?.etichetta : ''}
      >
        {bozza ? (
          <>
            <TextInput
              value={bozza.descrizione}
              onChangeText={(descrizione) => setBozza({ ...bozza, descrizione })}
              placeholder="Cosa hai mangiato?"
              placeholderTextColor={colori.tenue}
              multiline
              autoFocus
              className="mb-4 min-h-[96px] rounded-xl border border-bordo bg-rialzo p-3 text-base text-testo"
              style={{ textAlignVertical: 'top' }}
            />
            <Button
              titolo="Salva"
              className="mb-3"
              onPress={async () => {
                if (!bozza.descrizione.trim()) return;
                await salvaPasto(bozza.id, {
                  data: chiave,
                  pasto: bozza.pasto,
                  descrizione: bozza.descrizione,
                });
                setBozza(null);
              }}
            />
            {bozza.id ? (
              <Button
                titolo="Elimina"
                variante="fantasma"
                onPress={async () => {
                  const id = bozza.id;
                  if (!id) return;
                  const annulla = await eliminaPasto(id);
                  setBozza(null);
                  toast({
                    messaggio: 'Pasto eliminato',
                    azione: { etichetta: 'Annulla', onPress: () => void annulla() },
                  });
                }}
              />
            ) : null}
          </>
        ) : null}
      </BottomSheet>
    </View>
  );
}

function VistaCorpo() {
  const { colori } = useTema();
  const toast = useToast();
  const sonno = useSonno();
  const peso = usePeso();
  const [giorni, setGiorni] = useState<'30' | '90'>('30');
  const [ore, setOre] = useState('');
  const [qualita, setQualita] = useState(3);
  const [kg, setKg] = useState('');
  const n = Number(giorni);
  const serieSonno = serieUltimiGiorni(
    sonno.map((s) => ({ data: s.data, valore: s.ore })),
    n,
  );
  const seriePeso = serieUltimiGiorni(
    peso.map((p) => ({ data: p.data, valore: p.pesoKg })),
    n,
  );
  const mediaOre = media(serieSonno.map((s) => s.valore));
  const ultimoPeso = peso[0];
  const variazione =
    seriePeso.length >= 2
      ? (seriePeso[seriePeso.length - 1]?.valore ?? 0) - (seriePeso[0]?.valore ?? 0)
      : null;

  return (
    <View>
      <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-4">
        <View className="mb-2 flex-row items-center gap-2">
          <Moon size={18} color={COLORE} />
          <Text className="text-base font-semibold text-testo">Sonno di stanotte</Text>
        </View>
        <Input
          etichetta="Ore dormite"
          keyboardType="decimal-pad"
          value={ore}
          onChangeText={setOre}
          placeholder="Es. 7,5"
        />
        <Scala etichetta="Qualità" valore={qualita} onCambia={setQualita} />
        <Button
          titolo="Salva sonno"
          onPress={async () => {
            const h = parseNumero(ore);
            if (h === null || h <= 0 || h > 24) {
              toast({ messaggio: 'Inserisci le ore (tra 0 e 24)', tipo: 'errore' });
              return;
            }
            await salvaSonno({ data: aGiornoISO(new Date()), ore: h, qualita });
            setOre('');
            toast({ messaggio: 'Sonno registrato', tipo: 'successo' });
          }}
        />
      </View>
      <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-4">
        <View className="mb-2 flex-row items-center gap-2">
          <Scale size={18} color={COLORE} />
          <Text className="text-base font-semibold text-testo">Peso di oggi</Text>
        </View>
        <Input
          etichetta="Peso"
          keyboardType="decimal-pad"
          suffisso="kg"
          value={kg}
          onChangeText={setKg}
          placeholder={ultimoPeso ? formatNumero(ultimoPeso.pesoKg, 1) : 'Es. 78,4'}
        />
        <Button
          titolo="Salva peso"
          onPress={async () => {
            const v = parseNumero(kg);
            if (v === null || v < 20 || v > 400) {
              toast({ messaggio: 'Peso non valido', tipo: 'errore' });
              return;
            }
            await salvaPeso({ data: aGiornoISO(new Date()), pesoKg: v });
            setKg('');
            toast({ messaggio: 'Peso registrato', tipo: 'successo' });
          }}
        />
      </View>

      <Tabs
        voci={[
          { valore: '30', etichetta: '30 giorni' },
          { valore: '90', etichetta: '90 giorni' },
        ]}
        valore={giorni}
        onCambia={setGiorni}
        className="mb-3"
      />
      <View className="mb-4 flex-row flex-wrap gap-3">
        <Statistica
          etichetta="Sonno medio"
          valore={mediaOre !== null ? `${formatNumero(mediaOre, 1)} h` : '—'}
          colore={mediaOre !== null && mediaOre < 6.5 ? colori.avviso : undefined}
        />
        <Statistica
          etichetta="Peso"
          valore={ultimoPeso ? `${formatNumero(ultimoPeso.pesoKg, 1)} kg` : '—'}
          dettaglio={
            variazione !== null
              ? `${variazione >= 0 ? '+' : ''}${formatNumero(variazione, 1)} kg nel periodo`
              : undefined
          }
        />
      </View>
      <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
        <Text className="mb-2 text-sm font-semibold text-testo">Ore di sonno</Text>
        <GraficoLinee
          punti={serieSonno}
          colore="#6366F1"
          decimali={1}
          riferimento={8}
          vuoto="Nessun dato sul sonno nel periodo"
        />
      </View>
      <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
        <Text className="mb-2 text-sm font-semibold text-testo">Peso (kg)</Text>
        <GraficoLinee
          punti={seriePeso}
          colore={COLORE}
          decimali={1}
          vuoto="Nessun dato sul peso nel periodo"
        />
      </View>

      <Text className="mb-2 text-sm font-semibold text-testo">Ultime registrazioni</Text>
      <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
        {[
          ...sonno.slice(0, 10).map((s) => ({
            id: s.id,
            data: s.data,
            testo: `Sonno ${formatNumero(s.ore, 1)} h · ${etichettaScala(s.qualita).toLowerCase()}`,
            elimina: () => eliminaSonno(s.id),
          })),
          ...peso.slice(0, 10).map((p) => ({
            id: p.id,
            data: p.data,
            testo: `Peso ${formatNumero(p.pesoKg, 1)} kg`,
            elimina: () => eliminaPeso(p.id),
          })),
        ]
          .sort((a, b) => b.data.localeCompare(a.data))
          .map((r) => (
            <View
              key={r.id}
              className="min-h-tocco flex-row items-center border-b border-bordo pl-4"
            >
              <Text className="w-24 text-sm text-tenue">{formatData(r.data)}</Text>
              <Text className="flex-1 text-base text-testo">{r.testo}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Elimina ${r.testo}`}
                onPress={async () => {
                  const annulla = await r.elimina();
                  toast({
                    messaggio: 'Eliminato',
                    azione: { etichetta: 'Annulla', onPress: () => void annulla() },
                  });
                }}
                className="min-h-tocco min-w-tocco items-center justify-center"
              >
                <Text className="text-sm text-pericolo">Elimina</Text>
              </Pressable>
            </View>
          ))}
      </View>
    </View>
  );
}

export default function SchermataSalute() {
  const [vista, setVista] = useState<Vista>('allenamenti');
  return (
    <Schermata safeTop={false} titolo="Salute">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mb-4"
        contentContainerClassName="gap-2"
      >
        {(
          [
            { valore: 'allenamenti', etichetta: 'Allenamenti', icona: Dumbbell },
            { valore: 'test', etichetta: 'Test fisici', icona: Trophy },
            { valore: 'pasti', etichetta: 'Pasti', icona: Utensils },
            { valore: 'corpo', etichetta: 'Sonno e peso', icona: Moon },
          ] as const
        ).map((v) => (
          <Chip
            key={v.valore}
            etichetta={v.etichetta}
            attivo={vista === v.valore}
            onPress={() => setVista(v.valore)}
          />
        ))}
      </ScrollView>
      {vista === 'allenamenti' ? (
        <VistaAllenamenti />
      ) : vista === 'test' ? (
        <VistaTest />
      ) : vista === 'pasti' ? (
        <VistaPasti />
      ) : (
        <VistaCorpo />
      )}
    </Schermata>
  );
}
