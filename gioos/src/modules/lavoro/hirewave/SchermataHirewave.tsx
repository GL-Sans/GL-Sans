import { router } from 'expo-router';
import {
  Briefcase,
  ChartLine,
  Contact,
  Hourglass,
  ListTodo,
  Mail,
  Plus,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { SpuntaVoce } from '@/components/ui/EditorChecklist';
import { EmptyState } from '@/components/ui/EmptyState';
import { GraficoLinee } from '@/components/ui/Grafico';
import { PulsantiContatto } from '@/components/ui/PulsantiContatto';
import { Schermata } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import type { TipoHirewave } from '@/db/schema';
import { INFO_AREE } from '@/lib/aree';
import { formatCon, formatData } from '@/lib/date';
import {
  classificaScadenza,
  contoAllaRovescia,
  descriviScadenza,
  giorniAllaScadenza,
} from '@/lib/scadenze';
import { formatNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import { impostaFatto, serieKpi, TIPI, useVociHirewave, type VoceHirewave } from './dati';

const COLORE = INFO_AREE.hirewave.colore;

function apri(v: VoceHirewave) {
  router.push({ pathname: '/hirewave/modifica', params: { id: v.id } });
}

export default function SchermataHirewave() {
  const { colori } = useTema();
  const voci = useVociHirewave();
  const [tipo, setTipo] = useState<TipoHirewave>('todo');
  const [mostraFatti, setMostraFatti] = useState(false);
  const serie = useMemo(() => serieKpi(voci), [voci]);
  const nomiKpi = [...serie.keys()];
  const [kpi, setKpi] = useState<string | null>(null);
  const kpiScelto = kpi && serie.has(kpi) ? kpi : (nomiKpi[0] ?? null);
  const delTipo = voci.filter((v) => v.tipo === tipo);

  const nuovo = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Nuovo: ${TIPI[tipo].singolare}`}
      onPress={() =>
        router.push({
          pathname: '/hirewave/modifica',
          params: { tipo, ...(tipo === 'kpi' && kpiScelto ? { titolo: kpiScelto } : {}) },
        })
      }
      className="min-h-tocco min-w-tocco items-center justify-center rounded-full"
      style={{ backgroundColor: COLORE }}
    >
      <Plus size={24} color="#FFFFFF" />
    </Pressable>
  );

  const vuoto = (icona: typeof Briefcase, testo: string) => (
    <EmptyState
      icona={icona}
      titolo={testo}
      azione={{
        etichetta: 'Aggiungi',
        onPress: () => router.push({ pathname: '/hirewave/modifica', params: { tipo } }),
      }}
    />
  );

  let contenuto;
  if (tipo === 'todo') {
    const aperti = delTipo.filter((v) => !v.fatto);
    const fatti = delTipo.filter((v) => v.fatto);
    const lista = mostraFatti ? [...aperti, ...fatti] : aperti;
    contenuto =
      delTipo.length === 0 ? (
        vuoto(ListTodo, 'Nessun to-do')
      ) : (
        <View className="gap-2">
          {lista.map((v) => (
            <Pressable
              key={v.id}
              accessibilityRole="button"
              onPress={() => apri(v)}
              className="flex-row items-center rounded-xl border border-bordo bg-superficie pr-3"
            >
              <SpuntaVoce
                fatto={v.fatto}
                etichetta={v.titolo}
                colore={colori.successo}
                onPress={() => void impostaFatto(v.id, !v.fatto)}
              />
              <View className="flex-1 py-2.5">
                <Text className={`text-base ${v.fatto ? 'text-tenue line-through' : 'text-testo'}`}>
                  {v.titolo}
                </Text>
                {v.data ? (
                  <Text
                    className={`text-xs ${!v.fatto && classificaScadenza(v.data) === 'scaduta' ? 'text-pericolo' : 'text-tenue'}`}
                  >
                    {descriviScadenza(v.data)}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
          {fatti.length > 0 ? (
            <Pressable
              onPress={() => setMostraFatti((m) => !m)}
              className="min-h-tocco items-center justify-center"
            >
              <Text className="text-sm font-semibold text-primario">
                {mostraFatti ? 'Nascondi completati' : `Mostra completati (${fatti.length})`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      );
  } else if (tipo === 'scadenza') {
    const ordinate = [...delTipo].sort((a, b) => (a.data ?? '').localeCompare(b.data ?? ''));
    contenuto =
      ordinate.length === 0 ? (
        vuoto(Hourglass, 'Nessuna scadenza')
      ) : (
        <View className="gap-2">
          {ordinate.map((v) => {
            const g = giorniAllaScadenza(v.data);
            return (
              <Pressable
                key={v.id}
                accessibilityRole="button"
                onPress={() => apri(v)}
                className={`flex-row items-center rounded-xl border border-bordo bg-superficie p-3 ${g !== null && g < 0 ? 'opacity-60' : ''}`}
              >
                <View className="flex-1">
                  <Text className="text-base text-testo">{v.titolo}</Text>
                  <Text className="text-xs text-tenue">
                    {v.data ? formatData(v.data.slice(0, 10)) : 'Senza data'}
                  </Text>
                </View>
                {g !== null ? (
                  <Text
                    className="text-sm font-semibold"
                    style={{ color: g < 0 ? colori.tenue : g <= 3 ? colori.avviso : COLORE }}
                  >
                    {contoAllaRovescia(g)}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      );
  } else if (tipo === 'contatto') {
    contenuto =
      delTipo.length === 0 ? (
        vuoto(Contact, 'Nessun contatto')
      ) : (
        <View className="gap-2">
          {[...delTipo]
            .sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'))
            .map((v) => {
              const email = v.contatto.includes('@');
              return (
                <Pressable
                  key={v.id}
                  accessibilityRole="button"
                  onPress={() => apri(v)}
                  className="flex-row items-center rounded-xl border border-bordo bg-superficie p-3"
                >
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-testo">{v.titolo}</Text>
                    {v.note ? (
                      <Text className="text-sm text-tenue" numberOfLines={2}>
                        {v.note}
                      </Text>
                    ) : null}
                    {v.contatto ? <Text className="text-xs text-tenue">{v.contatto}</Text> : null}
                  </View>
                  {email ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Scrivi a ${v.contatto}`}
                      onPress={() => void Linking.openURL(`mailto:${v.contatto}`)}
                      className="min-h-tocco min-w-tocco items-center justify-center rounded-xl border border-bordo bg-rialzo"
                    >
                      <Mail size={18} color={COLORE} />
                    </Pressable>
                  ) : (
                    <PulsantiContatto telefono={v.contatto} compatti />
                  )}
                </Pressable>
              );
            })}
        </View>
      );
  } else {
    const punti = kpiScelto ? (serie.get(kpiScelto) ?? []) : [];
    const ultimo = punti[punti.length - 1];
    const penultimo = punti[punti.length - 2];
    contenuto =
      nomiKpi.length === 0 ? (
        vuoto(ChartLine, 'Nessun KPI registrato')
      ) : (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mb-3"
            contentContainerClassName="gap-2"
          >
            {nomiKpi.map((n) => (
              <Chip key={n} etichetta={n} attivo={n === kpiScelto} onPress={() => setKpi(n)} />
            ))}
          </ScrollView>
          {ultimo ? (
            <View className="mb-3 flex-row items-end gap-3">
              <Text className="text-3xl font-bold text-testo">
                {formatNumero(ultimo.valore, Number.isInteger(ultimo.valore) ? 0 : 2)}
              </Text>
              {penultimo ? (
                <Text
                  className="pb-1 text-sm font-semibold"
                  style={{
                    color: ultimo.valore >= penultimo.valore ? colori.successo : colori.pericolo,
                  }}
                >
                  {ultimo.valore >= penultimo.valore ? '▲' : '▼'}{' '}
                  {formatNumero(Math.abs(ultimo.valore - penultimo.valore), 2)}
                </Text>
              ) : null}
              <Text className="pb-1 text-sm text-tenue">
                al {formatData(ultimo.data.slice(0, 10))}
              </Text>
            </View>
          ) : null}
          <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
            <GraficoLinee
              punti={punti.map((p) => ({
                valore: p.valore,
                etichetta: formatCon(p.data.slice(0, 10), 'd/M'),
              }))}
              colore={COLORE}
              decimali={1}
            />
          </View>
          <Text className="mb-2 text-sm font-semibold text-testo">Valori registrati</Text>
          <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
            {delTipo
              .filter((v) => v.titolo.trim() === kpiScelto)
              .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))
              .map((v) => (
                <Pressable
                  key={v.id}
                  accessibilityRole="button"
                  onPress={() => apri(v)}
                  className="min-h-tocco flex-row items-center border-b border-bordo px-4"
                >
                  <Text className="flex-1 text-base text-testo">
                    {v.data ? formatData(v.data.slice(0, 10)) : '—'}
                  </Text>
                  <Text className="text-base font-semibold text-testo">
                    {v.valore !== null
                      ? formatNumero(v.valore, Number.isInteger(v.valore) ? 0 : 2)
                      : '—'}
                  </Text>
                </Pressable>
              ))}
          </View>
        </View>
      );
  }

  return (
    <Schermata safeTop={false} titolo="HireWave" destra={nuovo}>
      <Tabs
        voci={(Object.keys(TIPI) as TipoHirewave[]).map((t) => ({
          valore: t,
          etichetta: TIPI[t].etichetta,
        }))}
        valore={tipo}
        onCambia={setTipo}
        className="mb-4"
      />
      {contenuto}
    </Schermata>
  );
}
