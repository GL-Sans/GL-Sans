import { addMonths, subMonths } from 'date-fns';
import { router } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  PiggyBank,
  Plus,
  Settings2,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { GraficoBarre, Statistica } from '@/components/ui/Grafico';
import { Input } from '@/components/ui/Input';
import { Schermata } from '@/components/ui/Schermata';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useImpostazione } from '@/db/impostazioni';
import { aGiornoISO, formatCon, formatData } from '@/lib/date';
import { chiaveMese, delMese, riepilogoMese, serieMensile, statoBudget } from '@/lib/finanze';
import { contoAllaRovescia, giorniAllaScadenza, parseScadenza } from '@/lib/scadenze';
import { formatEuro, formatNumero, parseEuro } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import {
  copiaBudget,
  eliminaBudget,
  eliminaRisparmio,
  esportaCsv,
  salvaBudget,
  salvaRisparmio,
  useBudget,
  useMovimenti,
  useRisparmi,
  type Risparmio,
} from './dati';

type Vista = 'movimenti' | 'budget' | 'risparmi' | 'grafico';

export default function SchermataFinanze() {
  const { colori } = useTema();
  const toast = useToast();
  const movimenti = useMovimenti();
  const budget = useBudget();
  const risparmi = useRisparmi();
  const categorieUscita = useImpostazione('categorieUscita');
  const [vista, setVista] = useState<Vista>('movimenti');
  const [rif, setRif] = useState(new Date());
  const mese = chiaveMese(rif);
  const r = riepilogoMese(movimenti, mese);
  const delMeseCorrente = delMese(movimenti, mese);
  const budgetMese = statoBudget(budget, movimenti, mese);
  const [sheetBudget, setSheetBudget] = useState<{
    id: string | null;
    categoria: string;
    limite: string;
  } | null>(null);
  const [sheetRisparmio, setSheetRisparmio] = useState<{
    id: string | null;
    nome: string;
    obiettivo: string;
    accumulato: string;
    scadenza: Date | null;
  } | null>(null);
  const [versamento, setVersamento] = useState<{ r: Risparmio; importo: string } | null>(null);

  const azioni = (
    <View className="flex-row">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Esporta CSV"
        onPress={() =>
          void esportaCsv(movimenti, `gioos-movimenti-${aGiornoISO(new Date())}.csv`).catch(
            (e: unknown) =>
              toast({ messaggio: `Esportazione non riuscita: ${String(e)}`, tipo: 'errore' }),
          )
        }
        className="min-h-tocco min-w-tocco items-center justify-center"
      >
        <Download size={22} color={colori.tenue} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Categorie e conti"
        onPress={() => router.push('/finanze/categorie')}
        className="min-h-tocco min-w-tocco items-center justify-center"
      >
        <Settings2 size={22} color={colori.tenue} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nuovo movimento"
        onPress={() => router.push('/finanze/movimento')}
        className="min-h-tocco min-w-tocco items-center justify-center rounded-full bg-primario"
      >
        <Plus size={24} color={colori.suPrimario} />
      </Pressable>
    </View>
  );

  const giorni = [...new Set(delMeseCorrente.map((m) => m.data))];

  return (
    <Schermata safeTop={false} titolo="Finanze" destra={azioni}>
      <View className="mb-3 flex-row items-center">
        <Pressable
          accessibilityLabel="Mese precedente"
          onPress={() => setRif((d) => subMonths(d, 1))}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronLeft size={22} color={colori.testo} />
        </Pressable>
        <Text className="flex-1 text-center text-lg font-semibold capitalize text-testo">
          {formatCon(rif, 'MMMM yyyy')}
        </Text>
        <Pressable
          accessibilityLabel="Mese successivo"
          onPress={() => setRif((d) => addMonths(d, 1))}
          className="min-h-tocco min-w-tocco items-center justify-center"
        >
          <ChevronRight size={22} color={colori.testo} />
        </Pressable>
      </View>
      <View className="mb-4 flex-row flex-wrap gap-3">
        <Statistica etichetta="Entrate" valore={formatEuro(r.entrate)} colore={colori.successo} />
        <Statistica etichetta="Uscite" valore={formatEuro(r.uscite)} colore={colori.pericolo} />
        <Statistica
          etichetta="Saldo"
          valore={formatEuro(r.saldo)}
          colore={r.saldo >= 0 ? colori.successo : colori.pericolo}
          dettaglio={
            budgetMese.some((b) => b.sforato)
              ? `${budgetMese.filter((b) => b.sforato).length} budget sforati`
              : undefined
          }
        />
      </View>
      <Tabs
        voci={[
          { valore: 'movimenti', etichetta: 'Movimenti' },
          { valore: 'budget', etichetta: 'Budget' },
          { valore: 'risparmi', etichetta: 'Risparmi' },
          { valore: 'grafico', etichetta: 'Grafico' },
        ]}
        valore={vista}
        onCambia={setVista}
        className="mb-4"
      />

      {vista === 'movimenti' ? (
        delMeseCorrente.length === 0 ? (
          <EmptyState
            icona={Wallet}
            titolo="Nessun movimento nel mese"
            azione={{
              etichetta: 'Nuovo movimento',
              onPress: () => router.push('/finanze/movimento'),
            }}
          />
        ) : (
          <View className="gap-4">
            {giorni.map((g) => (
              <View key={g}>
                <Text className="mb-1.5 text-xs font-bold uppercase tracking-wide text-tenue">
                  {formatCon(g, 'EEEE d MMMM')}
                </Text>
                <View className="overflow-hidden rounded-2xl border border-bordo bg-superficie">
                  {delMeseCorrente
                    .filter((m) => m.data === g)
                    .map((m) => (
                      <Pressable
                        key={m.id}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({ pathname: '/finanze/movimento', params: { id: m.id } })
                        }
                        className="min-h-tocco flex-row items-center border-b border-bordo px-4 py-2"
                      >
                        <View className="flex-1">
                          <Text className="text-base text-testo">{m.categoria}</Text>
                          <Text className="text-xs text-tenue" numberOfLines={1}>
                            {[m.conto, m.note].filter(Boolean).join(' · ')}
                          </Text>
                        </View>
                        <Text
                          className="text-base font-semibold"
                          style={{ color: m.tipo === 'entrata' ? colori.successo : colori.testo }}
                        >
                          {m.tipo === 'entrata' ? '+' : '−'}
                          {formatEuro(m.importo)}
                        </Text>
                      </Pressable>
                    ))}
                </View>
              </View>
            ))}
          </View>
        )
      ) : vista === 'budget' ? (
        <View>
          <View className="mb-3 flex-row gap-3">
            <Button
              titolo="Aggiungi budget"
              icona={Plus}
              className="flex-1"
              onPress={() =>
                setSheetBudget({ id: null, categoria: categorieUscita[0] ?? '', limite: '' })
              }
            />
            <Button
              titolo="Copia mese prima"
              variante="secondario"
              onPress={async () => {
                const n = await copiaBudget(chiaveMese(subMonths(rif, 1)), mese);
                toast({ messaggio: n ? `${n} budget copiati` : 'Niente da copiare' });
              }}
            />
          </View>
          {budgetMese.length === 0 ? (
            <Text className="text-sm text-tenue">Nessun budget per questo mese.</Text>
          ) : null}
          <View className="gap-2">
            {budgetMese.map((b) => (
              <Pressable
                key={b.id}
                accessibilityRole="button"
                onPress={() =>
                  setSheetBudget({
                    id: b.id,
                    categoria: b.categoria,
                    limite: formatNumero(b.limite, 2),
                  })
                }
                className="rounded-xl border border-bordo bg-superficie p-3"
              >
                <View className="mb-1 flex-row">
                  <Text className="flex-1 text-base text-testo">{b.categoria}</Text>
                  <Text
                    className="text-sm font-semibold"
                    style={{ color: b.sforato ? colori.pericolo : colori.testo }}
                  >
                    {formatEuro(b.speso)} / {formatEuro(b.limite)}
                  </Text>
                </View>
                <View className="h-2 overflow-hidden rounded-full bg-rialzo">
                  <View
                    className="h-2 rounded-full"
                    style={{
                      width: `${Math.min(100, b.quota * 100)}%`,
                      backgroundColor: b.sforato
                        ? colori.pericolo
                        : b.quota > 0.8
                          ? colori.avviso
                          : colori.successo,
                    }}
                  />
                </View>
                <Text className="mt-1 text-xs text-tenue">
                  {b.sforato
                    ? `Sforato di ${formatEuro(-b.residuo)}`
                    : `Restano ${formatEuro(b.residuo)}`}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : vista === 'risparmi' ? (
        <View>
          <Button
            titolo="Nuovo obiettivo di risparmio"
            icona={PiggyBank}
            className="mb-3"
            onPress={() =>
              setSheetRisparmio({
                id: null,
                nome: '',
                obiettivo: '',
                accumulato: '0',
                scadenza: null,
              })
            }
          />
          {risparmi.length === 0 ? (
            <Text className="text-sm text-tenue">Nessun obiettivo di risparmio.</Text>
          ) : null}
          <View className="gap-3">
            {risparmi.map((s) => {
              const pct = s.obiettivo > 0 ? Math.min(1, s.accumulato / s.obiettivo) : 0;
              const g = giorniAllaScadenza(s.scadenza);
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="button"
                  onPress={() =>
                    setSheetRisparmio({
                      id: s.id,
                      nome: s.nome,
                      obiettivo: formatNumero(s.obiettivo, 2),
                      accumulato: formatNumero(s.accumulato, 2),
                      scadenza: parseScadenza(s.scadenza)?.data ?? null,
                    })
                  }
                  className="rounded-2xl border border-bordo bg-superficie p-4"
                >
                  <View className="flex-row items-center">
                    <Text className="flex-1 text-base font-semibold text-testo">{s.nome}</Text>
                    <Text className="text-sm font-semibold text-testo">
                      {formatNumero(pct * 100, 0)}%
                    </Text>
                  </View>
                  <View className="my-2 h-2.5 overflow-hidden rounded-full bg-rialzo">
                    <View
                      className="h-2.5 rounded-full"
                      style={{ width: `${pct * 100}%`, backgroundColor: colori.successo }}
                    />
                  </View>
                  <Text className="text-sm text-tenue">
                    {formatEuro(s.accumulato)} di {formatEuro(s.obiettivo)}
                    {s.scadenza && g !== null
                      ? ` · ${formatData(s.scadenza)} (${contoAllaRovescia(g)})`
                      : ''}
                  </Text>
                  <Button
                    titolo="+ Versamento"
                    variante="fantasma"
                    piccolo
                    className="mt-1 self-start"
                    onPress={() => setVersamento({ r: s, importo: '' })}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View>
          <View className="mb-4 rounded-2xl border border-bordo bg-superficie p-3">
            <Text className="mb-2 text-sm font-semibold text-testo">
              Saldo mensile (ultimi 6 mesi)
            </Text>
            <GraficoBarre
              barre={serieMensile(movimenti, 6, rif).map((m) => ({
                valore: Math.abs(m.saldo),
                etichetta: m.etichetta,
                colore: m.saldo >= 0 ? colori.successo : colori.pericolo,
              }))}
            />
            <Text className="text-xs text-tenue">Verde: saldo positivo · rosso: negativo</Text>
          </View>
          <Text className="mb-2 text-sm font-semibold capitalize text-testo">
            Uscite per categoria · {formatCon(rif, 'MMMM')}
          </Text>
          <View className="rounded-2xl border border-bordo bg-superficie p-4">
            {r.usciteCategorie.length === 0 ? (
              <Text className="text-sm text-tenue">Nessuna uscita</Text>
            ) : null}
            {r.usciteCategorie.map((c) => (
              <View key={c.categoria} className="mb-3">
                <View className="mb-1 flex-row">
                  <Text className="flex-1 text-sm text-testo">{c.categoria}</Text>
                  <Text className="text-sm font-semibold text-testo">{formatEuro(c.totale)}</Text>
                </View>
                <View className="h-2 overflow-hidden rounded-full bg-rialzo">
                  <View
                    className="h-2 rounded-full bg-pericolo"
                    style={{ width: `${(c.totale / Math.max(r.uscite, 1)) * 100}%` }}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <BottomSheet
        visibile={sheetBudget !== null}
        onChiudi={() => setSheetBudget(null)}
        titolo={`Budget · ${formatCon(rif, 'MMMM yyyy')}`}
      >
        {sheetBudget ? (
          <>
            {sheetBudget.id ? (
              <Text className="mb-3 text-base font-semibold text-testo">
                {sheetBudget.categoria}
              </Text>
            ) : (
              <Select
                etichetta="Categoria"
                valore={sheetBudget.categoria || null}
                opzioni={categorieUscita.map((c) => ({ valore: c, etichetta: c }))}
                onCambia={(categoria) => setSheetBudget({ ...sheetBudget, categoria })}
              />
            )}
            <Input
              etichetta="Limite mensile"
              keyboardType="decimal-pad"
              suffisso="€"
              value={sheetBudget.limite}
              onChangeText={(limite) => setSheetBudget({ ...sheetBudget, limite })}
            />
            <Button
              titolo="Salva"
              className="mb-3"
              onPress={async () => {
                const l = parseEuro(sheetBudget.limite);
                if (!sheetBudget.categoria || l === null || l <= 0) {
                  toast({ messaggio: 'Scegli la categoria e un limite valido', tipo: 'errore' });
                  return;
                }
                await salvaBudget(mese, sheetBudget.categoria, l);
                setSheetBudget(null);
              }}
            />
            {sheetBudget.id ? (
              <Button
                titolo="Elimina budget"
                variante="fantasma"
                onPress={async () => {
                  const id = sheetBudget.id;
                  if (!id) return;
                  const annulla = await eliminaBudget(id);
                  setSheetBudget(null);
                  toast({
                    messaggio: 'Budget eliminato',
                    azione: { etichetta: 'Annulla', onPress: () => void annulla() },
                  });
                }}
              />
            ) : null}
          </>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visibile={sheetRisparmio !== null}
        onChiudi={() => setSheetRisparmio(null)}
        titolo="Obiettivo di risparmio"
      >
        {sheetRisparmio ? (
          <>
            <Input
              etichetta="Nome"
              placeholder="Es. Fondo emergenze"
              value={sheetRisparmio.nome}
              onChangeText={(nome) => setSheetRisparmio({ ...sheetRisparmio, nome })}
            />
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Input
                  etichetta="Obiettivo"
                  keyboardType="decimal-pad"
                  suffisso="€"
                  value={sheetRisparmio.obiettivo}
                  onChangeText={(obiettivo) => setSheetRisparmio({ ...sheetRisparmio, obiettivo })}
                />
              </View>
              <View className="flex-1">
                <Input
                  etichetta="Accumulato"
                  keyboardType="decimal-pad"
                  suffisso="€"
                  value={sheetRisparmio.accumulato}
                  onChangeText={(accumulato) =>
                    setSheetRisparmio({ ...sheetRisparmio, accumulato })
                  }
                />
              </View>
            </View>
            <DatePicker
              etichetta="Entro il (facoltativo)"
              valore={sheetRisparmio.scadenza}
              onCambia={(scadenza) => setSheetRisparmio({ ...sheetRisparmio, scadenza })}
              facoltativo
              segnaposto="Nessuna scadenza"
            />
            <Button
              titolo="Salva"
              className="mb-3"
              onPress={async () => {
                const o = parseEuro(sheetRisparmio.obiettivo);
                const a = parseEuro(sheetRisparmio.accumulato) ?? 0;
                if (!sheetRisparmio.nome.trim() || o === null || o <= 0) {
                  toast({ messaggio: 'Inserisci nome e obiettivo', tipo: 'errore' });
                  return;
                }
                await salvaRisparmio(sheetRisparmio.id, {
                  nome: sheetRisparmio.nome,
                  obiettivo: o,
                  accumulato: a,
                  scadenza: sheetRisparmio.scadenza ? aGiornoISO(sheetRisparmio.scadenza) : null,
                });
                setSheetRisparmio(null);
              }}
            />
            {sheetRisparmio.id ? (
              <Button
                titolo="Elimina"
                variante="fantasma"
                onPress={async () => {
                  const id = sheetRisparmio.id;
                  if (!id) return;
                  const annulla = await eliminaRisparmio(id);
                  setSheetRisparmio(null);
                  toast({
                    messaggio: 'Obiettivo eliminato',
                    azione: { etichetta: 'Annulla', onPress: () => void annulla() },
                  });
                }}
              />
            ) : null}
          </>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visibile={versamento !== null}
        onChiudi={() => setVersamento(null)}
        titolo={versamento ? `Versamento · ${versamento.r.nome}` : ''}
      >
        {versamento ? (
          <>
            <TextInput
              value={versamento.importo}
              onChangeText={(importo) => setVersamento({ ...versamento, importo })}
              keyboardType="decimal-pad"
              autoFocus
              placeholder="Importo (negativo per un prelievo)"
              placeholderTextColor={colori.tenue}
              className="mb-4 min-h-tocco rounded-xl border border-bordo bg-rialzo px-3 text-base text-testo"
            />
            <Button
              titolo="Aggiungi"
              className="mb-2"
              onPress={async () => {
                const v = parseEuro(versamento.importo);
                if (v === null) return;
                const s = versamento.r;
                await salvaRisparmio(s.id, {
                  nome: s.nome,
                  obiettivo: s.obiettivo,
                  accumulato: Math.max(0, Math.round((s.accumulato + v) * 100) / 100),
                  scadenza: s.scadenza,
                });
                setVersamento(null);
              }}
            />
          </>
        ) : null}
      </BottomSheet>
    </Schermata>
  );
}
