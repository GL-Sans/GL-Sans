import { router, Stack } from 'expo-router';
import {
  FolderOpen,
  HardDriveDownload,
  Lock,
  RotateCcw,
  Share2,
  Upload,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { useConferma } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Interruttore } from '@/components/ui/Interruttore';
import { Schermata, Sezione } from '@/components/ui/Schermata';
import { useToast } from '@/components/ui/Toast';
import { conteggiBackup } from '@/db/backup';
import { DESCRIZIONE_TABELLE } from '@/db/cestino';
import { salvaImpostazione, useImpostazione } from '@/db/impostazioni';
import type { NomeTabella } from '@/db/schema';
import { giorniDalBackup, type FileBackup } from '@/lib/backup';
import { PasswordErrata } from '@/lib/crypto';
import { formatDataOra } from '@/lib/date';
import { useTema } from '@/theme/TemaProvider';

import {
  esportaECondividi,
  eseguiImport,
  haPasswordAutomatica,
  impostaPasswordAutomatica,
  preparaImport,
  richiedePassword,
  salvaNellaCartella,
  scegliCartellaBackup,
  scegliFileBackup,
  type FileLetto,
} from './servizio';

function nomeCartella(uri: string): string {
  const decod = decodeURIComponent(uri);
  const parte = decod.split(':').pop() ?? decod;
  return parte || uri;
}

type RichiestaPassword = { scopo: 'esporta' | 'automatica' | 'importa'; conferma: boolean };

export default function SchermataBackup() {
  const { colori } = useTema();
  const toast = useToast();
  const conferma = useConferma();
  const ultimo = useImpostazione('ultimoBackup');
  const cartella = useImpostazione('cartellaBackup');
  const errore = useImpostazione('erroreBackupAutomatico');
  const [cifrata, setCifrata] = useState<boolean | null>(null);
  const [lavoro, setLavoro] = useState<string | null>(null);
  const [richiesta, setRichiesta] = useState<RichiestaPassword | null>(null);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [errPw, setErrPw] = useState<string | null>(null);
  const [fileLetto, setFileLetto] = useState<FileLetto | null>(null);
  const [anteprima, setAnteprima] = useState<FileBackup | null>(null);

  useEffect(() => {
    void haPasswordAutomatica().then(setCifrata);
  }, []);

  const giorni = giorniDalBackup(ultimo);
  const coloreStato =
    giorni === null || giorni > 14 ? colori.pericolo : giorni > 7 ? colori.avviso : colori.successo;

  const esegui = async (etichetta: string, f: () => Promise<void>) => {
    setLavoro(etichetta);
    try {
      await f();
    } catch (e) {
      toast({
        messaggio:
          e instanceof PasswordErrata
            ? 'Password errata'
            : `${etichetta}: ${e instanceof Error ? e.message : String(e)}`,
        tipo: 'errore',
        durataMs: 6000,
      });
    } finally {
      setLavoro(null);
    }
  };

  const chiediPassword = (r: RichiestaPassword) => {
    setPw('');
    setPw2('');
    setErrPw(null);
    setRichiesta(r);
  };

  const confermaPassword = async () => {
    if (!richiesta) return;
    if (richiesta.conferma && pw.length < 6) return setErrPw('Almeno 6 caratteri');
    if (richiesta.conferma && pw !== pw2) return setErrPw('Le password non coincidono');
    if (!pw) return setErrPw('Inserisci la password');
    const r = richiesta;
    setRichiesta(null);
    if (r.scopo === 'esporta')
      await esegui('Esportazione', async () => void (await esportaECondividi(pw)));
    else if (r.scopo === 'automatica') {
      await impostaPasswordAutomatica(pw);
      setCifrata(true);
      toast({ messaggio: 'I backup automatici saranno cifrati', tipo: 'successo' });
    } else if (fileLetto)
      await esegui('Lettura del backup', async () =>
        setAnteprima(await preparaImport(fileLetto, pw)),
      );
  };

  const scegliFile = () =>
    esegui('Lettura del backup', async () => {
      const f = await scegliFileBackup();
      if (!f) return;
      setFileLetto(f);
      if (richiedePassword(f)) chiediPassword({ scopo: 'importa', conferma: false });
      else setAnteprima(await preparaImport(f, null));
    });

  const importa = async () => {
    if (!anteprima) return;
    const ok = await conferma({
      titolo: 'Sostituire tutti i dati?',
      messaggio:
        'I dati attuali verranno sostituiti da quelli del backup. Prima viene salvato automaticamente un backup di sicurezza dello stato attuale. Gli eventi del calendario del telefono non vengono toccati.',
      conferma: 'Sostituisci',
      pericoloso: true,
    });
    if (!ok) return;
    const b = anteprima;
    await esegui('Ripristino', async () => {
      await eseguiImport(b);
      setAnteprima(null);
      toast({ messaggio: 'Backup ripristinato', tipo: 'successo' });
      router.back();
    });
  };

  return (
    <Schermata safeTop={false}>
      <Stack.Screen options={{ title: 'Backup e ripristino' }} />
      <View className="mb-6 flex-row items-center rounded-2xl border border-bordo bg-superficie p-4">
        <HardDriveDownload size={26} color={coloreStato} />
        <View className="ml-3 flex-1">
          <Text className="text-base font-semibold" style={{ color: coloreStato }}>
            {giorni === null
              ? 'Nessun backup ancora'
              : giorni === 0
                ? 'Ultimo backup oggi'
                : `Ultimo backup ${giorni} ${giorni === 1 ? 'giorno' : 'giorni'} fa`}
          </Text>
          {ultimo ? (
            <Text className="text-sm text-tenue">{formatDataOra(ultimo)}</Text>
          ) : (
            <Text className="text-sm text-tenue">
              I dati sono solo su questo telefono: fai un backup.
            </Text>
          )}
        </View>
      </View>

      <Sezione titolo="Esporta">
        <Text className="mb-3 text-sm leading-5 text-tenue">
          Un unico file con tutti i dati (compresi cestino e documenti). Gli eventi del calendario
          non sono inclusi: sono già sui tuoi account Google e Samsung.
        </Text>
        <View className="gap-3">
          <Button
            titolo="Esporta e condividi (.json)"
            icona={Share2}
            caricamento={lavoro === 'Esportazione'}
            onPress={() =>
              void esegui('Esportazione', async () => void (await esportaECondividi(null)))
            }
          />
          <Button
            titolo="Esporta cifrato con password (.gioos)"
            icona={Lock}
            variante="secondario"
            disabilitato={lavoro !== null}
            onPress={() => chiediPassword({ scopo: 'esporta', conferma: true })}
          />
        </View>
      </Sezione>

      <Sezione titolo="Backup automatico">
        <View className="rounded-2xl border border-bordo bg-superficie p-4">
          <Text className="mb-3 text-sm leading-5 text-tenue">
            Scegli una volta una cartella del telefono (es. Download/GioOS): all&apos;apertura
            dell&apos;app, se sono passati 7 giorni, GioOS ci salva un backup e tiene gli ultimi 5.
          </Text>
          {cartella ? (
            <Text className="mb-3 text-base text-testo">Cartella: {nomeCartella(cartella)}</Text>
          ) : null}
          {errore ? (
            <Text className="mb-3 text-sm text-pericolo">
              Ultimo tentativo non riuscito: {errore}
            </Text>
          ) : null}
          <View className="gap-3">
            <Button
              titolo={cartella ? 'Cambia cartella' : 'Scegli cartella'}
              icona={FolderOpen}
              variante="secondario"
              onPress={() =>
                void esegui('Scelta cartella', async () => void (await scegliCartellaBackup()))
              }
            />
            {cartella ? (
              <>
                <Button
                  titolo="Fai un backup adesso"
                  caricamento={lavoro === 'Backup'}
                  onPress={() =>
                    void esegui('Backup', async () =>
                      toast({
                        messaggio: `Salvato ${await salvaNellaCartella()}`,
                        tipo: 'successo',
                      }),
                    )
                  }
                />
                <View className="flex-row items-center">
                  <Text className="flex-1 text-base text-testo">Cifra i backup automatici</Text>
                  <Interruttore
                    etichetta="Cifra i backup automatici"
                    valore={cifrata === true}
                    onCambia={async (v) => {
                      if (v) chiediPassword({ scopo: 'automatica', conferma: true });
                      else {
                        await impostaPasswordAutomatica(null);
                        setCifrata(false);
                      }
                    }}
                  />
                </View>
                <Button
                  titolo="Disattiva il backup automatico"
                  variante="fantasma"
                  onPress={() => void salvaImpostazione('cartellaBackup', null)}
                />
              </>
            ) : null}
          </View>
        </View>
      </Sezione>

      <Sezione titolo="Ripristina">
        <Text className="mb-3 text-sm leading-5 text-tenue">
          Importa un file .json o .gioos: vedrai un&apos;anteprima prima di sostituire i dati. I
          backup di versioni precedenti vengono aggiornati automaticamente.
        </Text>
        <Button
          titolo="Scegli un file di backup"
          icona={Upload}
          variante="secondario"
          caricamento={lavoro === 'Lettura del backup'}
          onPress={() => void scegliFile()}
        />
      </Sezione>

      <BottomSheet
        visibile={richiesta !== null}
        onChiudi={() => setRichiesta(null)}
        titolo={richiesta?.scopo === 'importa' ? 'Password del backup' : 'Scegli una password'}
      >
        {richiesta?.conferma ? (
          <Text className="mb-3 text-sm text-avviso">
            Conservala con cura: senza password il backup non si può aprire.
          </Text>
        ) : null}
        <Input
          etichetta="Password"
          value={pw}
          onChangeText={setPw}
          secureTextEntry
          autoFocus
          errore={richiesta?.conferma ? undefined : (errPw ?? undefined)}
        />
        {richiesta?.conferma ? (
          <Input
            etichetta="Ripeti la password"
            value={pw2}
            onChangeText={setPw2}
            secureTextEntry
            errore={errPw ?? undefined}
          />
        ) : null}
        <Button titolo="Continua" className="mb-2" onPress={() => void confermaPassword()} />
      </BottomSheet>

      <BottomSheet
        visibile={anteprima !== null}
        onChiudi={() => setAnteprima(null)}
        titolo="Anteprima del backup"
      >
        {anteprima ? (
          <>
            <Text className="mb-3 text-sm text-tenue">
              Creato il {formatDataOra(anteprima.creatoIl)} · {anteprima.documenti.length} documenti
            </Text>
            <View className="mb-4 overflow-hidden rounded-xl border border-bordo">
              {conteggiBackup(anteprima)
                .filter((c) => c.righe > 0)
                .map((c) => (
                  <View key={c.tabella} className="flex-row border-b border-bordo px-3 py-2">
                    <Text className="flex-1 text-sm text-testo">
                      {DESCRIZIONE_TABELLE[c.tabella as NomeTabella]?.nome ?? c.tabella}
                    </Text>
                    <Text className="text-sm font-semibold text-testo">
                      {c.righe}
                      {c.cancellate ? ` (${c.cancellate} nel cestino)` : ''}
                    </Text>
                  </View>
                ))}
            </View>
            <Button
              titolo="Sostituisci i dati con questo backup"
              icona={RotateCcw}
              variante="pericolo"
              caricamento={lavoro === 'Ripristino'}
              onPress={() => void importa()}
              className="mb-2"
            />
          </>
        ) : null}
      </BottomSheet>
    </Schermata>
  );
}
