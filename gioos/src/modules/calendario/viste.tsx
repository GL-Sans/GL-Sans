import { addDays, isSameDay, isToday, startOfDay, startOfWeek } from 'date-fns';
import { CalendarX } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { GrigliaMese } from '@/components/ui/GrigliaMese';
import { disponiInColonne, eventiDelGiorno } from '@/lib/calendario-device';
import { formatCon, INIZIO_SETTIMANA } from '@/lib/date';
import { useTema } from '@/theme/TemaProvider';

import { RigaElemento } from './componenti/RigaElemento';
import type { ElementoCalendario } from './stato';

type Comuni = {
  elementi: ElementoCalendario[];
  onApri: (el: ElementoCalendario) => void;
};

function ElencoGiorno({ elementi, giorno, onApri }: Comuni & { giorno: Date }) {
  const delGiorno = eventiDelGiorno(elementi, giorno);
  if (delGiorno.length === 0) {
    return <Text className="py-3 text-sm text-tenue">Nessun impegno</Text>;
  }
  return (
    <View className="gap-2">
      {delGiorno.map((el) => (
        <RigaElemento key={el.chiave} elemento={el} giorno={giorno} onPress={() => onApri(el)} />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Mese
// ---------------------------------------------------------------------------

export function VistaMese({
  elementi,
  onApri,
  mese,
  selezionato,
  onSeleziona,
}: Comuni & { mese: Date; selezionato: Date; onSeleziona: (d: Date) => void }) {
  return (
    <View>
      <View className="rounded-2xl border border-bordo bg-superficie p-2">
        <GrigliaMese
          mese={mese}
          selezionato={selezionato}
          onSeleziona={onSeleziona}
          marcatori={(g) => [...new Set(eventiDelGiorno(elementi, g).map((e) => e.colore))]}
          altezzaCella={50}
        />
      </View>
      <Text className="mb-2 mt-5 text-base font-semibold capitalize text-testo">
        {formatCon(selezionato, 'EEEE d MMMM')}
      </Text>
      <ElencoGiorno elementi={elementi} giorno={selezionato} onApri={onApri} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Settimana
// ---------------------------------------------------------------------------

export function VistaSettimana({
  elementi,
  onApri,
  riferimento,
  onApriGiorno,
}: Comuni & { riferimento: Date; onApriGiorno: (d: Date) => void }) {
  const inizio = startOfWeek(riferimento, { weekStartsOn: INIZIO_SETTIMANA });
  const giorni = Array.from({ length: 7 }, (_, i) => addDays(inizio, i));
  return (
    <View className="gap-4">
      {giorni.map((g) => (
        <View key={g.toISOString()}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Apri ${formatCon(g, 'EEEE d MMMM')}`}
            onPress={() => onApriGiorno(g)}
            className="min-h-tocco flex-row items-center"
          >
            <View
              className={`mr-3 h-10 w-10 items-center justify-center rounded-full ${isToday(g) ? 'bg-primario' : 'bg-rialzo'}`}
            >
              <Text
                className={`text-base font-bold ${isToday(g) ? 'text-su-primario' : 'text-testo'}`}
              >
                {g.getDate()}
              </Text>
            </View>
            <Text className="text-base font-semibold capitalize text-testo">
              {formatCon(g, 'EEEE')}
            </Text>
          </Pressable>
          <View className="ml-[52px]">
            <ElencoGiorno elementi={elementi} giorno={g} onApri={onApri} />
          </View>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Giorno (linea del tempo)
// ---------------------------------------------------------------------------

const ALTEZZA_ORA = 56;

export function VistaGiorno({
  elementi,
  onApri,
  giorno,
  onNuovoAllOra,
}: Comuni & { giorno: Date; onNuovoAllOra: (ora: number) => void }) {
  const { colori } = useTema();
  const delGiorno = eventiDelGiorno(elementi, giorno);
  const tuttoIlGiorno = delGiorno.filter((e) => e.tuttoIlGiorno);
  const inizioGiorno = startOfDay(giorno).getTime();
  const fineGiorno = addDays(startOfDay(giorno), 1).getTime();
  const conOrario = delGiorno
    .filter((e) => !e.tuttoIlGiorno)
    .map((e) => ({
      ...e,
      inizio: new Date(Math.max(e.inizio.getTime(), inizioGiorno)),
      fine: new Date(
        Math.min(Math.max(e.fine.getTime(), e.inizio.getTime() + 30 * 60000), fineGiorno),
      ),
    }));
  const primaOra = Math.min(7, ...conOrario.map((e) => e.inizio.getHours()));
  const ore = Array.from({ length: 24 - primaOra }, (_, i) => i + primaOra);
  const posizionati = disponiInColonne(conOrario);
  const adesso = new Date();
  const minutiAdesso = adesso.getHours() * 60 + adesso.getMinutes();

  return (
    <View>
      {tuttoIlGiorno.length > 0 ? (
        <View className="mb-3 gap-2">
          {tuttoIlGiorno.map((el) => (
            <RigaElemento
              key={el.chiave}
              elemento={el}
              giorno={giorno}
              onPress={() => onApri(el)}
            />
          ))}
        </View>
      ) : null}
      <View style={{ height: ore.length * ALTEZZA_ORA }}>
        {ore.map((h, i) => (
          <Pressable
            key={h}
            accessibilityLabel={`Nuovo evento alle ${h}`}
            onPress={() => onNuovoAllOra(h)}
            className="absolute left-0 right-0 flex-row border-t border-bordo"
            style={{ top: i * ALTEZZA_ORA, height: ALTEZZA_ORA }}
          >
            <Text className="w-12 pt-0.5 text-xs text-tenue">{String(h).padStart(2, '0')}:00</Text>
          </Pressable>
        ))}
        <View
          pointerEvents="box-none"
          className="absolute bottom-0 right-0 top-0"
          style={{ left: 48 }}
        >
          {posizionati.map(({ evento: el, colonna, colonne }) => {
            const top =
              ((el.inizio.getTime() - inizioGiorno) / 60000 - primaOra * 60) * (ALTEZZA_ORA / 60);
            const altezza = Math.max(
              ((el.fine.getTime() - el.inizio.getTime()) / 60000) * (ALTEZZA_ORA / 60),
              26,
            );
            const titolo =
              el.tipo === 'evento' ? el.evento.titolo || '(senza titolo)' : el.scadenza.titolo;
            return (
              <Pressable
                key={el.chiave}
                accessibilityRole="button"
                accessibilityLabel={titolo}
                onPress={() => onApri(el)}
                className="absolute overflow-hidden rounded-lg px-2 py-1"
                style={{
                  top,
                  height: altezza - 2,
                  left: `${(colonna / colonne) * 100}%`,
                  width: `${100 / colonne}%`,
                  backgroundColor: `${el.colore}33`,
                  borderLeftWidth: 3,
                  borderLeftColor: el.colore,
                }}
              >
                <Text
                  className="text-xs font-semibold text-testo"
                  numberOfLines={altezza > 40 ? 2 : 1}
                >
                  {titolo}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {isToday(giorno) && adesso.getHours() >= primaOra ? (
          <View
            pointerEvents="none"
            className="absolute left-12 right-0 h-0.5"
            style={{
              top: (minutiAdesso - primaOra * 60) * (ALTEZZA_ORA / 60),
              backgroundColor: colori.pericolo,
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------

export const GIORNI_AGENDA = 60;

export function VistaAgenda({ elementi, onApri, da }: Comuni & { da: Date }) {
  const giorni = Array.from({ length: GIORNI_AGENDA }, (_, i) => addDays(startOfDay(da), i)).filter(
    (g) => eventiDelGiorno(elementi, g).length > 0,
  );
  if (giorni.length === 0) {
    return (
      <EmptyState
        icona={CalendarX}
        titolo="Nessun impegno"
        descrizione={`Niente in programma nei prossimi ${GIORNI_AGENDA} giorni.`}
      />
    );
  }
  return (
    <View className="gap-5">
      {giorni.map((g) => (
        <View key={g.toISOString()}>
          <Text
            className={`mb-2 text-sm font-bold uppercase tracking-wide ${isSameDay(g, new Date()) ? 'text-primario' : 'text-tenue'}`}
          >
            {isToday(g) ? 'Oggi · ' : ''}
            {formatCon(g, 'EEEE d MMMM')}
          </Text>
          <ElencoGiorno elementi={elementi} giorno={g} onApri={onApri} />
        </View>
      ))}
    </View>
  );
}
