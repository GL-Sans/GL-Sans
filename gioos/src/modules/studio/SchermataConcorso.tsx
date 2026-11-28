import { router, useLocalSearchParams } from 'expo-router';
import { CalendarCheck, MapPin, Pencil, Plus, SearchX, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata } from '@/components/ui/Schermata';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import type { FaseConcorso } from '@/db/schema';
import { INFO_AREE } from '@/lib/aree';
import { formatOra } from '@/lib/date';
import {
  componiScadenza,
  contoAllaRovescia,
  descriviScadenza,
  giorniAllaScadenza,
  parseScadenza,
} from '@/lib/scadenze';
import { ordinaFasi } from '@/lib/studio';
import { uuid } from '@/lib/uuid';
import { useTema } from '@/theme/TemaProvider';

import { eliminaConcorso, eliminaFase, salvaFase, STATI_CONCORSO, useConcorso } from './dati';

type Bozza = {
  id: string;
  nome: string;
  data: Date | null;
  ora: string | null;
  luogo: string;
  esito: string;
  nelCalendario: boolean;
  nuova: boolean;
};

function bozzaDa(f: FaseConcorso | null): Bozza {
  const info = parseScadenza(f?.data);
  return {
    id: f?.id ?? uuid(),
    nome: f?.nome ?? '',
    data: info?.data ?? null,
    ora: info?.conOrario ? formatOra(info.data) : null,
    luogo: f?.luogo ?? '',
    esito: f?.esito ?? '',
    nelCalendario: f ? Boolean(f.deviceEventId) : true,
    nuova: f === null,
  };
}

export default function SchermataConcorso() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { concorso: c, caricato } = useConcorso(id);
  const { colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const [bozza, setBozza] = useState<Bozza | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  if (caricato && (!c || c.deletedAt)) {
    return (
      <Schermata safeTop={false}>
        <EmptyState
          icona={SearchX}
          titolo="Concorso non trovato"
          azione={{ etichetta: 'Indietro', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }
  if (!c) return <Schermata safeTop={false}>{null}</Schermata>;
  const stato = STATI_CONCORSO[c.stato];

  const salva = async () => {
    if (!bozza) return;
    if (!bozza.nome.trim()) {
      setErrore('Dai un nome alla fase');
      return;
    }
    setSalvando(true);
    try {
      const avviso = await salvaFase(
        c.id,
        {
          id: bozza.id,
          nome: bozza.nome.trim(),
          data: bozza.data ? componiScadenza(bozza.data, bozza.ora) : undefined,
          luogo: bozza.luogo.trim() || undefined,
          esito: bozza.esito.trim() || undefined,
        },
        bozza.nelCalendario && bozza.data !== null,
      );
      setBozza(null);
      toast(
        avviso
          ? { messaggio: avviso, tipo: 'errore', durataMs: 6000 }
          : { messaggio: 'Fase salvata', tipo: 'successo' },
      );
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Schermata safeTop={false} titolo={c.nome}>
      <View className="-mt-2 mb-4 flex-row flex-wrap items-center gap-2">
        {c.ente ? <Text className="text-base text-tenue">{c.ente}</Text> : null}
        <Badge testo={stato.etichetta} colore={stato.colore} />
      </View>
      {c.note ? <Text className="mb-4 text-base leading-6 text-testo">{c.note}</Text> : null}

      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-base font-semibold text-testo">Fasi</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setErrore(null);
            setBozza(bozzaDa(null));
          }}
          className="min-h-tocco flex-row items-center px-2"
        >
          <Plus size={18} color={colori.primario} />
          <Text className="ml-1 font-semibold text-primario">Aggiungi fase</Text>
        </Pressable>
      </View>
      {c.fasi.length === 0 ? (
        <Text className="mb-4 text-sm text-tenue">
          Nessuna fase. Aggiungi preselettiva, scritto, orale con date e luoghi.
        </Text>
      ) : null}
      <View className="mb-6 gap-2">
        {ordinaFasi(c.fasi).map((f) => {
          const g = giorniAllaScadenza(f.data);
          return (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              onPress={() => {
                setErrore(null);
                setBozza(bozzaDa(f));
              }}
              className="rounded-xl border border-bordo bg-superficie p-3 active:opacity-70"
            >
              <View className="flex-row items-center">
                <Text className="flex-1 text-base font-semibold text-testo">{f.nome}</Text>
                {f.deviceEventId ? <CalendarCheck size={16} color={colori.tenue} /> : null}
                {g !== null && g >= 0 ? (
                  <Text
                    className="ml-2 font-semibold"
                    style={{ color: g <= 7 ? colori.avviso : INFO_AREE.studio.colore }}
                  >
                    {contoAllaRovescia(g)}
                  </Text>
                ) : null}
              </View>
              <Text className="text-sm text-tenue">
                {f.data ? descriviScadenza(f.data) : 'Data da definire'}
              </Text>
              {f.luogo ? (
                <View className="mt-0.5 flex-row items-center gap-1">
                  <MapPin size={12} color={colori.tenue} />
                  <Text className="text-sm text-tenue">{f.luogo}</Text>
                </View>
              ) : null}
              {f.esito ? (
                <Text className="mt-1 text-sm text-successo">Esito: {f.esito}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <View className="gap-3">
        <Button
          titolo="Modifica concorso"
          icona={Pencil}
          onPress={() =>
            router.push({ pathname: '/studio/concorso/modifica', params: { id: c.id } })
          }
        />
        <Button
          titolo="Elimina concorso"
          icona={Trash2}
          variante="secondario"
          onPress={async () => {
            const ok = await conferma({
              titolo: 'Eliminare il concorso?',
              messaggio: 'Gli eventi delle fasi già nel calendario del telefono restano dove sono.',
              conferma: 'Elimina',
              pericoloso: true,
            });
            if (!ok) return;
            const annulla = await eliminaConcorso(c.id);
            router.back();
            toast({
              messaggio: 'Concorso eliminato',
              azione: { etichetta: 'Annulla', onPress: () => void annulla() },
            });
          }}
        />
      </View>

      <BottomSheet
        visibile={bozza !== null}
        onChiudi={() => setBozza(null)}
        titolo={bozza?.nuova ? 'Nuova fase' : 'Fase'}
      >
        {bozza ? (
          <>
            <Input
              etichetta="Nome"
              placeholder="Es. Prova preselettiva"
              value={bozza.nome}
              onChangeText={(nome) => setBozza({ ...bozza, nome })}
              errore={errore ?? undefined}
            />
            <View className="flex-row gap-3">
              <View className="flex-1">
                <DatePicker
                  etichetta="Data"
                  valore={bozza.data}
                  onCambia={(data) => setBozza({ ...bozza, data })}
                  facoltativo
                  segnaposto="Da definire"
                />
              </View>
              {bozza.data ? (
                <View className="w-28">
                  <TimePicker
                    etichetta="Ora"
                    valore={bozza.ora}
                    onCambia={(ora) => setBozza({ ...bozza, ora })}
                    segnaposto="—"
                  />
                </View>
              ) : null}
            </View>
            <Input
              etichetta="Luogo"
              value={bozza.luogo}
              onChangeText={(luogo) => setBozza({ ...bozza, luogo })}
            />
            <Input
              etichetta="Esito"
              placeholder="Es. Ammesso, 27/30"
              value={bozza.esito}
              onChangeText={(esito) => setBozza({ ...bozza, esito })}
            />
            {bozza.data ? (
              <View className="mb-4 flex-row items-center">
                <Text className="flex-1 text-base text-testo">Aggiungi fase al calendario</Text>
                <Interruttore
                  etichetta="Aggiungi fase al calendario"
                  valore={bozza.nelCalendario}
                  onCambia={(nelCalendario) => setBozza({ ...bozza, nelCalendario })}
                />
              </View>
            ) : null}
            <Button
              titolo="Salva fase"
              caricamento={salvando}
              onPress={() => void salva()}
              className="mb-3"
            />
            {!bozza.nuova ? (
              <Button
                titolo="Elimina fase"
                variante="fantasma"
                onPress={async () => {
                  const ok = await conferma({
                    titolo: 'Eliminare la fase?',
                    messaggio: 'Se è nel calendario, viene eliminato anche l’evento.',
                    conferma: 'Elimina',
                    pericoloso: true,
                  });
                  if (!ok) return;
                  await eliminaFase(c.id, bozza.id);
                  setBozza(null);
                }}
              />
            ) : null}
          </>
        ) : null}
      </BottomSheet>
    </Schermata>
  );
}
