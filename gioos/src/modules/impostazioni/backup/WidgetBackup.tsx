import { router } from 'expo-router';
import { HardDriveDownload } from 'lucide-react-native';
import { Text } from 'react-native';

import { useImpostazione } from '@/db/impostazioni';
import { giorniDalBackup } from '@/lib/backup';
import { CardWidget } from '@/modules/dashboard/widget/CardWidget';
import { useTema } from '@/theme/TemaProvider';

/** "Ultimo backup N giorni fa": arancione dopo 7 giorni, rosso dopo 14. */
export function WidgetBackup() {
  const { colori } = useTema();
  const ultimo = useImpostazione('ultimoBackup');
  const cartella = useImpostazione('cartellaBackup');
  const g = giorniDalBackup(ultimo);
  const colore = g === null || g > 14 ? colori.pericolo : g > 7 ? colori.avviso : colori.successo;
  return (
    <CardWidget
      titolo="Backup"
      icona={HardDriveDownload}
      colore={colore}
      azione={{ etichetta: 'Gestisci', onPress: () => router.push('/impostazioni/backup') }}
    >
      <Text className="text-base font-semibold" style={{ color: colore }}>
        {g === null
          ? 'Nessun backup ancora'
          : g === 0
            ? 'Ultimo backup oggi'
            : `Ultimo backup ${g} ${g === 1 ? 'giorno' : 'giorni'} fa`}
      </Text>
      <Text className="text-sm text-tenue">
        {cartella ? 'Backup automatico settimanale attivo' : 'Backup automatico non configurato'}
      </Text>
    </CardWidget>
  );
}
