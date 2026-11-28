import {
  addDays,
  addMonths,
  addWeeks,
  endOfWeek,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, Settings2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { giorniGrigliaMese } from '@/components/ui/GrigliaMese';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { aGiornoISO, formatCon, INIZIO_SETTIMANA } from '@/lib/date';
import { useTema } from '@/theme/TemaProvider';

import { GuidaSincronizzazione } from './componenti/GuidaSincronizzazione';
import { PermessoCalendario } from './componenti/PermessoCalendario';
import { useElementiCalendario, usePermessoCalendario, type ElementoCalendario } from './stato';
import { GIORNI_AGENDA, VistaAgenda, VistaGiorno, VistaMese, VistaSettimana } from './viste';

type Vista = 'mese' | 'settimana' | 'giorno' | 'agenda';

const VISTE: { valore: Vista; etichetta: string }[] = [
  { valore: 'mese', etichetta: 'Mese' },
  { valore: 'settimana', etichetta: 'Sett.' },
  { valore: 'giorno', etichetta: 'Giorno' },
  { valore: 'agenda', etichetta: 'Agenda' },
];

const opzioniSettimana = { weekStartsOn: INIZIO_SETTIMANA } as const;

function intervallo(vista: Vista, rif: Date): { da: Date; a: Date } {
  switch (vista) {
    case 'mese': {
      const giorni = giorniGrigliaMese(rif);
      return {
        da: giorni[0] ?? startOfMonth(rif),
        a: addDays(giorni[giorni.length - 1] ?? rif, 1),
      };
    }
    case 'settimana':
      return {
        da: startOfWeek(rif, opzioniSettimana),
        a: addDays(endOfWeek(rif, opzioniSettimana), 1),
      };
    case 'giorno':
      return { da: startOfDay(rif), a: addDays(startOfDay(rif), 1) };
    case 'agenda':
      return { da: startOfDay(rif), a: addDays(startOfDay(rif), GIORNI_AGENDA) };
  }
}

function titolo(vista: Vista, rif: Date): string {
  switch (vista) {
    case 'mese':
      return formatCon(rif, 'MMMM yyyy');
    case 'settimana': {
      const da = startOfWeek(rif, opzioniSettimana);
      return `${formatCon(da, 'd MMM')} – ${formatCon(addDays(da, 6), 'd MMM yyyy')}`;
    }
    case 'giorno':
      return formatCon(rif, 'EEE d MMMM yyyy');
    case 'agenda':
      return `Dal ${formatCon(rif, 'd MMMM')}`;
  }
}

export function apriElemento(el: ElementoCalendario): void {
  if (el.tipo === 'scadenza') router.push(el.scadenza.rotta);
  else router.push({ pathname: '/calendario/evento', params: { chiave: el.chiave } });
}

export default function SchermataCalendario() {
  const { colori } = useTema();
  const [vista, setVista] = useState<Vista>('mese');
  const [rif, setRif] = useState(() => startOfDay(new Date()));
  const [account, setAccount] = useState<string | null>(null);
  const permesso = usePermessoCalendario();

  const { da, a } = useMemo(() => intervallo(vista, rif), [vista, rif]);
  // Margine di un giorno per eventi a cavallo dell'intervallo.
  const daMargine = useMemo(() => subDays(da, 1), [da]);
  const aMargine = useMemo(() => addDays(a, 1), [a]);
  const { elementi, visibili, pronto, caricamento, errore, ricarica } = useElementiCalendario(
    daMargine,
    aMargine,
    account,
  );

  const accounts = useMemo(() => [...new Set(visibili.map((c) => c.account))], [visibili]);

  const sposta = (verso: 1 | -1) => {
    setRif((r) => {
      switch (vista) {
        case 'mese':
          return verso === 1 ? addMonths(r, 1) : subMonths(r, 1);
        case 'settimana':
          return verso === 1 ? addWeeks(r, 1) : subWeeks(r, 1);
        case 'giorno':
          return addDays(r, verso);
        case 'agenda':
          return addDays(r, verso * 30);
      }
    });
  };

  const nuovoEvento = (giorno: Date, ora?: number) =>
    router.push({
      pathname: '/calendario/evento',
      params: { data: aGiornoISO(giorno), ...(ora !== undefined ? { ora: String(ora) } : {}) },
    });

  const intestazione = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Impostazioni calendari"
      onPress={() => router.push('/impostazioni/calendari')}
      className="min-h-tocco min-w-tocco items-center justify-center"
    >
      <Settings2 size={22} color={colori.tenue} />
    </Pressable>
  );

  if (!permesso.caricato) {
    return (
      <Schermata titolo="Calendario">
        <ActivityIndicator color={colori.primario} />
      </Schermata>
    );
  }

  if (!permesso.concesso) {
    return (
      <Schermata titolo="Calendario">
        <PermessoCalendario
          puoChiedere={permesso.puoChiedere}
          onRichiedi={() => void permesso.richiedi()}
        />
      </Schermata>
    );
  }

  return (
    <Schermata
      titolo="Calendario"
      destra={intestazione}
      onAggiorna={ricarica}
      aggiornando={caricamento && pronto}
    >
      <Tabs voci={VISTE} valore={vista} onCambia={setVista} className="mb-3" />

      <View className="mb-3 flex-row items-center">
        <Pressable
          accessibilityLabel="Precedente"
          onPress={() => sposta(-1)}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronLeft size={24} color={colori.testo} />
        </Pressable>
        <Text className="flex-1 text-center text-lg font-semibold capitalize text-testo">
          {titolo(vista, rif)}
        </Text>
        <Pressable
          accessibilityLabel="Successivo"
          onPress={() => sposta(1)}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronRight size={24} color={colori.testo} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setRif(startOfDay(new Date()))}
          className="min-h-tocco items-center justify-center rounded-lg px-3"
        >
          <Text className="font-semibold text-primario">Oggi</Text>
        </Pressable>
      </View>

      {accounts.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-3"
          contentContainerClassName="gap-2"
        >
          {[null, ...accounts].map((acc) => {
            const attivo = acc === account;
            return (
              <Pressable
                key={acc ?? 'tutti'}
                accessibilityRole="button"
                accessibilityState={{ selected: attivo }}
                onPress={() => setAccount(acc)}
                className={`min-h-tocco justify-center rounded-full border px-4 ${attivo ? 'border-primario bg-primario' : 'border-bordo bg-superficie'}`}
              >
                <Text
                  className={`text-sm font-medium ${attivo ? 'text-su-primario' : 'text-testo'}`}
                  numberOfLines={1}
                >
                  {acc ?? 'Tutti'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {errore ? (
        <Text className="mb-3 text-sm text-pericolo">
          Errore nella lettura del calendario: {errore}
        </Text>
      ) : null}

      {pronto && visibili.length === 0 ? (
        <View className="mb-4">
          <GuidaSincronizzazione onImpostazioni={() => router.push('/impostazioni/calendari')} />
        </View>
      ) : null}

      {vista === 'mese' ? (
        <VistaMese
          elementi={elementi}
          onApri={apriElemento}
          mese={rif}
          selezionato={rif}
          onSeleziona={(g) => setRif(startOfDay(g))}
        />
      ) : vista === 'settimana' ? (
        <VistaSettimana
          elementi={elementi}
          onApri={apriElemento}
          riferimento={rif}
          onApriGiorno={(g) => {
            setRif(startOfDay(g));
            setVista('giorno');
          }}
        />
      ) : vista === 'giorno' ? (
        <VistaGiorno
          elementi={elementi}
          onApri={apriElemento}
          giorno={rif}
          onNuovoAllOra={(h) => nuovoEvento(rif, h)}
        />
      ) : (
        <VistaAgenda elementi={elementi} onApri={apriElemento} da={rif} />
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => nuovoEvento(rif)}
        className="mt-6 min-h-tocco items-center justify-center rounded-xl border border-dashed border-bordo"
      >
        <Text className="font-semibold text-primario">
          + Nuovo evento il {formatCon(rif, 'd MMMM')}
        </Text>
      </Pressable>
    </Schermata>
  );
}
