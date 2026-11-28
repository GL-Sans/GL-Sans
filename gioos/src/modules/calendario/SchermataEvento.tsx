import { addDays, addHours, startOfHour } from 'date-fns';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  CalendarDays,
  Clock,
  Lock,
  MapPin,
  Pencil,
  Repeat,
  StickyNote,
  Trash2,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, Text, View } from 'react-native';
import { z } from 'zod';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import { useImpostazione } from '@/db/impostazioni';
import {
  creaEvento,
  eliminaEvento,
  leggiDettaglioSerie,
  modificaEvento,
  type Ambito,
  type DatiEvento,
  type EventoUnito,
  type Ricorrenza,
} from '@/lib/calendario-device';
import { formatCon, formatData, formatOra } from '@/lib/date';
import { zodResolver } from '@/lib/form';
import { useTema } from '@/theme/TemaProvider';

import {
  eventoInCache,
  notificaCambioCalendario,
  useCalendariDevice,
  usePermessoCalendario,
} from './stato';

const RICORRENZE: { valore: Ricorrenza; etichetta: string }[] = [
  { valore: 'nessuna', etichetta: 'Non si ripete' },
  { valore: 'giornaliera', etichetta: 'Ogni giorno' },
  { valore: 'settimanale', etichetta: 'Ogni settimana' },
  { valore: 'mensile', etichetta: 'Ogni mese' },
  { valore: 'annuale', etichetta: 'Ogni anno' },
];

const PROMEMORIA: { minuti: number; etichetta: string }[] = [
  { minuti: 0, etichetta: "All'ora dell'evento" },
  { minuti: 5, etichetta: '5 min prima' },
  { minuti: 15, etichetta: '15 min prima' },
  { minuti: 30, etichetta: '30 min prima' },
  { minuti: 60, etichetta: '1 ora prima' },
  { minuti: 1440, etichetta: '1 giorno prima' },
];

function etichettaPromemoria(m: number): string {
  return PROMEMORIA.find((p) => p.minuti === m)?.etichetta ?? `${m} min prima`;
}

const schema = z
  .object({
    titolo: z.string().trim().min(1, 'Inserisci un titolo'),
    tuttoIlGiorno: z.boolean(),
    dataInizio: z.date({ error: 'Scegli la data di inizio' }),
    oraInizio: z.string(),
    dataFine: z.date({ error: 'Scegli la data di fine' }),
    oraFine: z.string(),
    luogo: z.string(),
    note: z.string(),
    ricorrenza: z.enum(['nessuna', 'giornaliera', 'settimanale', 'mensile', 'annuale']),
    fineRicorrenza: z.date().nullable(),
    promemoria: z.array(z.number()),
    calendarId: z.string({ error: 'Scegli un calendario' }).min(1, 'Scegli un calendario'),
  })
  .refine(
    (v) =>
      combina(v.dataFine, v.tuttoIlGiorno ? null : v.oraFine) >=
      combina(v.dataInizio, v.tuttoIlGiorno ? null : v.oraInizio),
    {
      message: "La fine deve essere dopo l'inizio",
      path: ['dataFine'],
    },
  );

type ValoriForm = z.infer<typeof schema>;

function combina(data: Date, ora: string | null): Date {
  const d = new Date(data);
  if (ora === null) {
    d.setHours(0, 0, 0, 0);
    return d;
  }
  const [h, m] = ora.split(':').map(Number);
  d.setHours(h ?? 0, m ?? 0, 0, 0);
  return d;
}

const hhmm = (d: Date) => formatOra(d);

function inDatiEvento(v: ValoriForm): DatiEvento {
  const inizio = combina(v.dataInizio, v.tuttoIlGiorno ? null : v.oraInizio);
  const fine = v.tuttoIlGiorno
    ? addDays(combina(v.dataFine, null), 1)
    : combina(v.dataFine, v.oraFine);
  return {
    titolo: v.titolo,
    inizio,
    fine,
    tuttoIlGiorno: v.tuttoIlGiorno,
    luogo: v.luogo,
    note: v.note,
    ricorrenza: v.ricorrenza,
    fineRicorrenza: v.ricorrenza === 'nessuna' ? null : v.fineRicorrenza,
    promemoria: v.promemoria,
  };
}

/** Bottom sheet "solo questo / tutta la serie". */
function SceltaAmbito({
  visibile,
  azione,
  onScegli,
  onChiudi,
}: {
  visibile: boolean;
  azione: 'modifica' | 'elimina';
  onScegli: (a: Ambito) => void;
  onChiudi: () => void;
}) {
  return (
    <BottomSheet
      visibile={visibile}
      onChiudi={onChiudi}
      titolo={azione === 'modifica' ? 'Modifica evento ricorrente' : 'Elimina evento ricorrente'}
    >
      <View className="gap-3 pb-2">
        <Button
          titolo="Solo questo evento"
          variante="secondario"
          onPress={() => onScegli('solo')}
        />
        <Button
          titolo="Tutta la serie"
          variante={azione === 'elimina' ? 'pericolo' : 'primario'}
          onPress={() => onScegli('serie')}
        />
        <Button titolo="Annulla" variante="fantasma" onPress={onChiudi} />
      </View>
    </BottomSheet>
  );
}

export default function SchermataEvento() {
  const params = useLocalSearchParams<{ chiave?: string; data?: string; ora?: string }>();
  const { colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const permesso = usePermessoCalendario();
  const { calendari } = useCalendariDevice(permesso.concesso);
  const predefinito = useImpostazione('calendarioPredefinito');

  const evento: EventoUnito | undefined = params.chiave ? eventoInCache(params.chiave) : undefined;
  const calendario = evento ? calendari.find((c) => c.id === evento.calendarId) : undefined;
  const modificabile = calendario?.modificabile ?? false;
  const [modifica, setModifica] = useState(!params.chiave);
  const [salvataggio, setSalvataggio] = useState(false);
  const [ambitoPer, setAmbitoPer] = useState<'modifica' | 'elimina' | null>(null);
  const [serie, setSerie] = useState<{
    ricorrenza: Ricorrenza;
    fineRicorrenza: Date | null;
    promemoria: number[];
  } | null>(null);

  const scrivibili = useMemo(
    () => calendari.filter((c) => c.modificabile && c.visibile),
    [calendari],
  );

  useEffect(() => {
    if (!evento) return;
    leggiDettaglioSerie(evento.id)
      .then((d) =>
        setSerie({
          ricorrenza: d.ricorrenza,
          fineRicorrenza: d.fineRicorrenza,
          promemoria: d.promemoria,
        }),
      )
      .catch(() => setSerie({ ricorrenza: 'nessuna', fineRicorrenza: null, promemoria: [] }));
  }, [evento]);

  const valoriIniziali = useMemo<ValoriForm>(() => {
    if (evento) {
      const fineInclusiva = evento.tuttoIlGiorno ? addDays(evento.fine, -1) : evento.fine;
      return {
        titolo: evento.titolo,
        tuttoIlGiorno: evento.tuttoIlGiorno,
        dataInizio: evento.inizio,
        oraInizio: hhmm(evento.inizio),
        dataFine: fineInclusiva,
        oraFine: hhmm(evento.fine),
        luogo: evento.luogo,
        note: evento.note,
        ricorrenza: serie?.ricorrenza ?? 'nessuna',
        fineRicorrenza: serie?.fineRicorrenza ?? null,
        promemoria: serie?.promemoria ?? [],
        calendarId: evento.calendarId,
      };
    }
    let inizio = startOfHour(addHours(new Date(), 1));
    if (params.data) {
      const [y, m, d] = params.data.split('-').map(Number);
      const giorno = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
      giorno.setHours(params.ora !== undefined ? Number(params.ora) : inizio.getHours(), 0, 0, 0);
      inizio = giorno;
    }
    const fine = addHours(inizio, 1);
    const calendarioIniziale =
      (predefinito && scrivibili.some((c) => c.id === predefinito)
        ? predefinito
        : scrivibili[0]?.id) ?? '';
    return {
      titolo: '',
      tuttoIlGiorno: false,
      dataInizio: inizio,
      oraInizio: hhmm(inizio),
      dataFine: fine,
      oraFine: hhmm(fine),
      luogo: '',
      note: '',
      ricorrenza: 'nessuna',
      fineRicorrenza: null,
      promemoria: [15],
      calendarId: calendarioIniziale,
    };
  }, [evento, serie, params.data, params.ora, predefinito, scrivibili]);

  const { control, handleSubmit, reset, getValues, setValue, formState } = useForm<ValoriForm>({
    resolver: zodResolver(schema),
    defaultValues: valoriIniziali,
  });

  // Aggiorna il form quando arrivano i dati asincroni (serie, calendari) e non si sta ancora modificando.
  useEffect(() => {
    if (!formState.isDirty) reset(valoriIniziali);
  }, [valoriIniziali, reset, formState.isDirty]);

  const tuttoIlGiorno = useWatch({ control, name: 'tuttoIlGiorno' });
  const ricorrenza = useWatch({ control, name: 'ricorrenza' });

  const salva = async (valori: ValoriForm, ambito: Ambito) => {
    setSalvataggio(true);
    try {
      const dati = inDatiEvento(valori);
      if (evento) await modificaEvento(evento, dati, ambito);
      else await creaEvento(valori.calendarId, dati);
      notificaCambioCalendario();
      toast({ messaggio: evento ? 'Evento aggiornato' : 'Evento creato', tipo: 'successo' });
      router.back();
    } catch (e) {
      toast({
        messaggio: `Impossibile salvare: ${e instanceof Error ? e.message : String(e)}`,
        tipo: 'errore',
      });
    } finally {
      setSalvataggio(false);
    }
  };

  const onSalva = handleSubmit((valori) => {
    if (evento?.ricorrente) setAmbitoPer('modifica');
    else void salva(valori, 'serie');
  });

  const elimina = async (ambito: Ambito) => {
    if (!evento) return;
    try {
      await eliminaEvento(evento, ambito);
      notificaCambioCalendario();
      toast({ messaggio: 'Evento eliminato' });
      router.back();
    } catch (e) {
      toast({
        messaggio: `Impossibile eliminare: ${e instanceof Error ? e.message : String(e)}`,
        tipo: 'errore',
      });
    }
  };

  const onElimina = async () => {
    if (!evento) return;
    if (evento.ricorrente) {
      setAmbitoPer('elimina');
      return;
    }
    const ok = await conferma({
      titolo: 'Eliminare l’evento?',
      messaggio: `«${evento.titolo}» verrà eliminato dal calendario del telefono.`,
      conferma: 'Elimina',
      pericoloso: true,
    });
    if (ok) await elimina('serie');
  };

  const sceltaAmbito = (
    <SceltaAmbito
      visibile={ambitoPer !== null}
      azione={ambitoPer ?? 'modifica'}
      onChiudi={() => setAmbitoPer(null)}
      onScegli={(a) => {
        const per = ambitoPer;
        setAmbitoPer(null);
        if (per === 'elimina') void elimina(a);
        else void handleSubmit((v) => salva(v, a))();
      }}
    />
  );

  // ---------- Evento non più disponibile ----------
  if (params.chiave && !evento) {
    return (
      <Schermata safeTop={false}>
        <Stack.Screen options={{ title: 'Evento' }} />
        <EmptyState
          icona={CalendarDays}
          titolo="Evento non disponibile"
          descrizione="Riapri l'evento dal calendario."
          azione={{ etichetta: 'Torna al calendario', onPress: () => router.back() }}
        />
      </Schermata>
    );
  }

  // ---------- Dettaglio ----------
  if (evento && !modifica) {
    const altri = evento.calendari
      .slice(1)
      .map((id) => calendari.find((c) => c.id === id)?.titolo ?? id);
    const fineInclusiva = evento.tuttoIlGiorno ? addDays(evento.fine, -1) : evento.fine;
    const orario = evento.tuttoIlGiorno
      ? fineInclusiva.toDateString() === evento.inizio.toDateString()
        ? `${formatCon(evento.inizio, 'EEEE d MMMM yyyy')} · tutto il giorno`
        : `Dal ${formatData(evento.inizio)} al ${formatData(fineInclusiva)} · tutto il giorno`
      : evento.inizio.toDateString() === evento.fine.toDateString()
        ? `${formatCon(evento.inizio, 'EEEE d MMMM yyyy')} · ${formatOra(evento.inizio)} – ${formatOra(evento.fine)}`
        : `Dal ${formatData(evento.inizio)} ${formatOra(evento.inizio)} al ${formatData(evento.fine)} ${formatOra(evento.fine)}`;
    return (
      <Schermata safeTop={false}>
        <Stack.Screen options={{ title: 'Evento' }} />
        <View className="mb-4 flex-row items-start gap-3">
          <View
            className="mt-2 h-4 w-4 rounded-full"
            style={{ backgroundColor: calendario?.colore ?? colori.primario }}
          />
          <Text className="flex-1 text-2xl font-bold text-testo">
            {evento.titolo || '(senza titolo)'}
          </Text>
        </View>
        <Card className="mb-4 gap-3">
          <Info icona={Clock} testo={orario} />
          {evento.ricorrente && serie ? (
            <Info
              icona={Repeat}
              testo={`${RICORRENZE.find((r) => r.valore === serie.ricorrenza)?.etichetta ?? 'Si ripete'}${serie.fineRicorrenza ? ` fino al ${formatData(serie.fineRicorrenza)}` : ''}`}
            />
          ) : null}
          {evento.luogo ? <Info icona={MapPin} testo={evento.luogo} /> : null}
          <Info
            icona={CalendarDays}
            testo={`${calendario?.titolo ?? 'Calendario'} · ${calendario?.account ?? ''}${altri.length ? `\nanche in: ${altri.join(', ')}` : ''}`}
          />
          {serie && serie.promemoria.length > 0 ? (
            <Info
              icona={Clock}
              testo={`Promemoria: ${serie.promemoria.map(etichettaPromemoria).join(', ')}`}
            />
          ) : null}
          {evento.note ? <Info icona={StickyNote} testo={evento.note} /> : null}
        </Card>
        {modificabile ? (
          <View className="gap-3">
            <Button titolo="Modifica" icona={Pencil} onPress={() => setModifica(true)} />
            <Button
              titolo="Elimina"
              icona={Trash2}
              variante="secondario"
              onPress={() => void onElimina()}
            />
            {altri.length ? (
              <Text className="text-center text-sm text-tenue">
                Le modifiche si applicano a «{calendario?.titolo}»; le copie negli altri calendari
                si aggiornano con la loro sincronizzazione.
              </Text>
            ) : null}
          </View>
        ) : (
          <View className="flex-row items-center justify-center gap-2 py-2">
            <Lock size={16} color={colori.tenue} />
            <Text className="text-sm text-tenue">
              Calendario in sola lettura: l&apos;evento non è modificabile
            </Text>
          </View>
        )}
        {sceltaAmbito}
      </Schermata>
    );
  }

  // ---------- Form ----------
  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: evento ? 'Modifica evento' : 'Nuovo evento' }} />
      {!evento && scrivibili.length === 0 ? (
        <Card className="mb-4">
          <Text className="text-sm text-avviso">
            Nessun calendario modificabile visibile. Attiva un calendario dell&apos;account Google o
            Samsung in Impostazioni → Calendari.
          </Text>
        </Card>
      ) : null}
      <Controller
        control={control}
        name="titolo"
        render={({ field, fieldState }) => (
          <Input
            etichetta="Titolo"
            placeholder="Es. Cena con Marco"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errore={fieldState.error?.message}
            autoFocus={!evento}
          />
        )}
      />
      <View className="mb-4 min-h-tocco flex-row items-center justify-between">
        <Text className="text-base text-testo">Tutto il giorno</Text>
        <Controller
          control={control}
          name="tuttoIlGiorno"
          render={({ field }) => (
            <Interruttore
              etichetta="Tutto il giorno"
              valore={field.value}
              onCambia={field.onChange}
            />
          )}
        />
      </View>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Controller
            control={control}
            name="dataInizio"
            render={({ field }) => (
              <DatePicker
                etichetta="Inizio"
                valore={field.value}
                onCambia={(d) => {
                  if (!d) return;
                  field.onChange(d);
                  const fine = getValues('dataFine');
                  if (fine < d) setValue('dataFine', d);
                }}
              />
            )}
          />
        </View>
        {!tuttoIlGiorno ? (
          <View className="w-28">
            <Controller
              control={control}
              name="oraInizio"
              render={({ field }) => (
                <TimePicker etichetta="Ora" valore={field.value} onCambia={field.onChange} />
              )}
            />
          </View>
        ) : null}
      </View>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Controller
            control={control}
            name="dataFine"
            render={({ field, fieldState }) => (
              <DatePicker
                etichetta="Fine"
                valore={field.value}
                onCambia={(d) => d && field.onChange(d)}
                errore={fieldState.error?.message}
              />
            )}
          />
        </View>
        {!tuttoIlGiorno ? (
          <View className="w-28">
            <Controller
              control={control}
              name="oraFine"
              render={({ field }) => (
                <TimePicker etichetta="Ora" valore={field.value} onCambia={field.onChange} />
              )}
            />
          </View>
        ) : null}
      </View>
      <Controller
        control={control}
        name="luogo"
        render={({ field }) => (
          <Input
            etichetta="Luogo"
            placeholder="Facoltativo"
            value={field.value}
            onChangeText={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="ricorrenza"
        render={({ field }) => (
          <Select
            etichetta="Ricorrenza"
            valore={field.value}
            opzioni={RICORRENZE}
            onCambia={field.onChange}
          />
        )}
      />
      {ricorrenza !== 'nessuna' ? (
        <Controller
          control={control}
          name="fineRicorrenza"
          render={({ field }) => (
            <DatePicker
              etichetta="Ripeti fino al"
              valore={field.value}
              onCambia={field.onChange}
              facoltativo
              segnaposto="Per sempre"
            />
          )}
        />
      ) : null}
      <Text className="mb-1.5 text-sm font-medium text-tenue">Promemoria</Text>
      <Controller
        control={control}
        name="promemoria"
        render={({ field }) => (
          <View className="mb-4 flex-row flex-wrap gap-2">
            {PROMEMORIA.map((p) => {
              const attivo = field.value.includes(p.minuti);
              return (
                <Pressable
                  key={p.minuti}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: attivo }}
                  onPress={() =>
                    field.onChange(
                      attivo
                        ? field.value.filter((m) => m !== p.minuti)
                        : [...field.value, p.minuti].sort((a, b) => a - b),
                    )
                  }
                  className={`min-h-tocco justify-center rounded-full border px-3 ${attivo ? 'border-primario bg-primario' : 'border-bordo bg-rialzo'}`}
                >
                  <Text
                    className={`text-sm ${attivo ? 'font-semibold text-su-primario' : 'text-testo'}`}
                  >
                    {p.etichetta}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      />
      {evento ? (
        <Text className="mb-4 text-sm text-tenue">
          Calendario: {calendario?.titolo ?? '—'} ({calendario?.account ?? ''}). Il calendario non
          si cambia dopo la creazione.
        </Text>
      ) : (
        <Controller
          control={control}
          name="calendarId"
          render={({ field, fieldState }) => (
            <View>
              <Select
                etichetta="Calendario"
                valore={field.value || null}
                opzioni={scrivibili.map((c) => ({
                  valore: c.id,
                  etichetta: `${c.titolo} · ${c.account}`,
                  colore: c.colore,
                }))}
                onCambia={field.onChange}
              />
              {fieldState.error ? (
                <Text className="-mt-3 mb-4 text-sm text-pericolo">{fieldState.error.message}</Text>
              ) : null}
            </View>
          )}
        />
      )}
      <Controller
        control={control}
        name="note"
        render={({ field }) => (
          <Input
            etichetta="Note"
            placeholder="Facoltative"
            value={field.value}
            onChangeText={field.onChange}
            multiline
            numberOfLines={4}
            style={{ minHeight: 96, textAlignVertical: 'top' }}
          />
        )}
      />
      <View className="mt-2 gap-3">
        <Button
          titolo={evento ? 'Salva modifiche' : 'Crea evento'}
          caricamento={salvataggio}
          onPress={() => void onSalva()}
        />
        <Button
          titolo="Annulla"
          variante="secondario"
          onPress={() => (evento ? setModifica(false) : router.back())}
        />
      </View>
      {sceltaAmbito}
    </Schermata>
  );
}

function Info({ icona: Icona, testo }: { icona: typeof Clock; testo: string }) {
  const { colori } = useTema();
  return (
    <View className="flex-row gap-3">
      <Icona size={18} color={colori.tenue} />
      <Text className="flex-1 text-base leading-6 text-testo">{testo}</Text>
    </View>
  );
}
