import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  CalendarDays,
  Database,
  FlaskConical,
  HardDriveDownload,
  LayoutDashboard,
  Info,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { z } from 'zod';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { GruppoRighe, Riga } from '@/components/ui/Riga';
import { Schermata, Sezione } from '@/components/ui/Schermata';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { conteggiTabelle, DESCRIZIONE_TABELLE, elencoCestino, useDatiDb } from '@/db/cestino';
import { azzeraDatabase, caricaDatiDemo } from '@/db/demo';
import {
  salvaImpostazione,
  useImpostazione,
  type ChiaveImpostazione,
  type PreferenzaTema,
} from '@/db/impostazioni';
import { SCHEMA_VERSION } from '@/db/migrations/migrations';
import type { NomeTabella } from '@/db/schema';
import { formatNumero, parseNumero } from '@/lib/valuta';
import { useTema } from '@/theme/TemaProvider';

import { SezioneNotifiche } from './SezioneNotifiche';
import { SezioneSicurezza } from './SezioneSicurezza';

type ChiaveNumerica = Extract<
  ChiaveImpostazione,
  'follettoImponibilePct' | 'follettoRitenutaPct' | 'obiettivoAllenamentiSettimanali'
>;

/** Campo numerico salvato quando si esce dal campo, con validazione zod. */
function CampoNumerico({
  chiave,
  etichetta,
  aiuto,
  suffisso,
  schema,
}: {
  chiave: ChiaveNumerica;
  etichetta: string;
  aiuto: string;
  suffisso?: string;
  schema: z.ZodNumber;
}) {
  const valore = useImpostazione(chiave);
  const toast = useToast();
  const [testo, setTesto] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | undefined>();

  const salva = async () => {
    if (testo === null) return;
    const numero = parseNumero(testo);
    const esito = schema.safeParse(numero);
    if (!esito.success) {
      setErrore(esito.error.issues[0]?.message ?? 'Valore non valido');
      return;
    }
    setErrore(undefined);
    await salvaImpostazione(chiave, esito.data);
    setTesto(null);
    toast({ messaggio: 'Impostazione salvata', tipo: 'successo' });
  };

  return (
    <Input
      etichetta={etichetta}
      aiuto={aiuto}
      errore={errore}
      suffisso={suffisso}
      keyboardType="decimal-pad"
      value={testo ?? formatNumero(valore, Number.isInteger(valore) ? 0 : 2)}
      onChangeText={setTesto}
      onBlur={salva}
      onSubmitEditing={salva}
      returnKeyType="done"
    />
  );
}

const percentuale = z
  .number({ error: 'Inserisci un numero' })
  .min(0, 'Minimo 0%')
  .max(100, 'Massimo 100%');

const allenamenti = z
  .number({ error: 'Inserisci un numero' })
  .int('Deve essere un numero intero')
  .min(1, 'Almeno 1')
  .max(14, 'Massimo 14');

const TEMI: { valore: PreferenzaTema; etichetta: string }[] = [
  { valore: 'scuro', etichetta: 'Scuro' },
  { valore: 'chiaro', etichetta: 'Chiaro' },
  { valore: 'sistema', etichetta: 'Sistema' },
];

export default function SchermataImpostazioni() {
  const { preferenza, impostaPreferenza, colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const [mostraTabelle, setMostraTabelle] = useState(false);
  const [lavorando, setLavorando] = useState(false);

  const caricaConteggi = useCallback(() => conteggiTabelle(), []);
  const caricaCestino = useCallback(() => elencoCestino(), []);
  const { dati: conteggi } = useDatiDb<Record<NomeTabella, number> | null>(caricaConteggi, null);
  const { dati: cestino } = useDatiDb(caricaCestino, []);

  const totaleRecord = conteggi ? Object.values(conteggi).reduce((a, b) => a + b, 0) : 0;
  const versione = Constants.expoConfig?.version ?? '—';

  const eseguiDev = async (azione: () => Promise<void>, messaggio: string) => {
    setLavorando(true);
    try {
      await azione();
      toast({ messaggio, tipo: 'successo' });
    } catch (e) {
      toast({ messaggio: `Errore: ${e instanceof Error ? e.message : String(e)}`, tipo: 'errore' });
    } finally {
      setLavorando(false);
    }
  };

  return (
    <Schermata safeTop={false}>
      <Sezione titolo="Aspetto">
        <Tabs voci={TEMI} valore={preferenza} onCambia={(t) => impostaPreferenza(t)} />
        <Text className="mt-2 px-1 text-sm text-tenue">
          «Sistema» segue il tema scuro o chiaro impostato su Android.
        </Text>
      </Sezione>

      <Sezione titolo="Home">
        <GruppoRighe>
          <Riga
            titolo="Widget della Home"
            sottotitolo="Ordine e visibilità"
            icona={LayoutDashboard}
            onPress={() => router.push('/impostazioni/home')}
            ultima
          />
        </GruppoRighe>
      </Sezione>

      <SezioneNotifiche />

      <Sezione titolo="Calendario">
        <GruppoRighe>
          <Riga
            titolo="Calendari del telefono"
            sottotitolo="Visibilità, colori, calendario predefinito e duplicati"
            icona={CalendarDays}
            onPress={() => router.push('/impostazioni/calendari')}
            ultima
          />
        </GruppoRighe>
      </Sezione>

      <Sezione titolo="Lavoro · Folletto">
        <CampoNumerico
          chiave="follettoImponibilePct"
          etichetta="Percentuale imponibile"
          aiuto="Parte della provvigione lorda soggetta a ritenuta (predefinito 78%)."
          suffisso="%"
          schema={percentuale}
        />
        <CampoNumerico
          chiave="follettoRitenutaPct"
          etichetta="Aliquota ritenuta d'acconto"
          aiuto="Predefinito 23%. Netto = lordo − (lordo × imponibile × aliquota)."
          suffisso="%"
          schema={percentuale}
        />
      </Sezione>

      <Sezione titolo="Salute">
        <CampoNumerico
          chiave="obiettivoAllenamentiSettimanali"
          etichetta="Obiettivo allenamenti a settimana"
          aiuto="Usato dal widget Allenamento della Home."
          schema={allenamenti}
        />
      </Sezione>

      <SezioneSicurezza />

      <Sezione titolo="Dati">
        <GruppoRighe>
          <Riga
            titolo="Backup e ripristino"
            sottotitolo="Esporta, backup automatico, importa"
            icona={HardDriveDownload}
            coloreIcona={colori.successo}
            onPress={() => router.push('/impostazioni/backup')}
          />
          <Riga
            titolo="Cestino"
            sottotitolo="Ripristina o elimina definitivamente"
            icona={Trash2}
            coloreIcona={colori.pericolo}
            destra={
              cestino.length > 0 ? (
                <Badge testo={String(cestino.length)} colore={colori.pericolo} />
              ) : undefined
            }
            onPress={() => router.push('/impostazioni/cestino')}
          />
          <Riga
            titolo="Record salvati"
            sottotitolo={
              mostraTabelle
                ? 'Tocca per nascondere il dettaglio'
                : 'Tocca per il dettaglio per tabella'
            }
            icona={Database}
            destra={
              <Text className="text-base font-semibold text-testo">
                {formatNumero(totaleRecord, 0)}
              </Text>
            }
            onPress={() => setMostraTabelle((v) => !v)}
            ultima={!mostraTabelle}
          />
          {mostraTabelle && conteggi ? (
            <View className="px-4 py-2">
              {(Object.keys(conteggi) as NomeTabella[]).map((t) => (
                <View key={t} className="flex-row justify-between py-1">
                  <Text className="text-sm text-tenue">{DESCRIZIONE_TABELLE[t].nome}</Text>
                  <Text className="text-sm text-testo">{formatNumero(conteggi[t], 0)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </GruppoRighe>
      </Sezione>

      <Sezione titolo="Informazioni">
        <GruppoRighe>
          <Riga
            titolo="Versione app"
            icona={Info}
            destra={<Text className="text-base text-tenue">{versione}</Text>}
          />
          <Riga
            titolo="Versione database"
            icona={Database}
            destra={<Text className="text-base text-tenue">{SCHEMA_VERSION}</Text>}
          />
          <Riga
            titolo="Privacy"
            sottotitolo="Tutto resta sul telefono: nessun server, nessun account, nessuna telemetria."
            icona={ShieldCheck}
            coloreIcona={colori.successo}
            ultima
          />
        </GruppoRighe>
      </Sezione>

      {__DEV__ ? (
        <Sezione titolo="Sviluppo">
          <View className="gap-3 rounded-2xl border border-dashed border-avviso p-4">
            <View className="flex-row items-center gap-2">
              <FlaskConical size={18} color={colori.avviso} />
              <Text className="text-sm text-tenue">Visibile solo nella build di sviluppo.</Text>
            </View>
            <Button
              titolo="Carica dati demo"
              variante="secondario"
              caricamento={lavorando}
              onPress={() => eseguiDev(caricaDatiDemo, 'Dati demo caricati')}
            />
            <Button
              titolo="Azzera database"
              variante="pericolo"
              disabilitato={lavorando}
              onPress={async () => {
                const ok = await conferma({
                  titolo: 'Azzerare il database?',
                  messaggio:
                    'Tutti i dati dell’app verranno cancellati, cestino compreso. Non si può annullare.',
                  conferma: 'Azzera',
                  pericoloso: true,
                });
                if (ok) await eseguiDev(azzeraDatabase, 'Database azzerato');
              }}
            />
          </View>
        </Sezione>
      ) : null}
    </Schermata>
  );
}
