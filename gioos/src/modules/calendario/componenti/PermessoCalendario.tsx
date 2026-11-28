import { CalendarDays } from 'lucide-react-native';
import { Linking, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useTema } from '@/theme/TemaProvider';

type Props = { puoChiedere: boolean; onRichiedi: () => void };

/** Spiega perché serve il permesso del calendario e lo chiede (o apre le impostazioni). */
export function PermessoCalendario({ puoChiedere, onRichiedi }: Props) {
  const { colori } = useTema();
  return (
    <Card>
      <View className="items-center py-4">
        <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-rialzo">
          <CalendarDays size={30} color={colori.primario} />
        </View>
        <Text className="text-center text-lg font-semibold text-testo">Accesso al calendario</Text>
        <Text className="mt-2 text-center text-sm leading-5 text-tenue">
          GioOS legge e scrive i calendari già sincronizzati sul telefono (account Google, Samsung e
          calendari locali) per mostrarli tutti insieme e creare eventi. Nessun dato lascia il
          telefono: la sincronizzazione con Google e Samsung la fa Android.
        </Text>
        {puoChiedere ? (
          <Button titolo="Consenti accesso" onPress={onRichiedi} className="mt-5 self-stretch" />
        ) : (
          <>
            <Text className="mt-4 text-center text-sm text-avviso">
              Il permesso è stato negato. Attivalo da Impostazioni di Android → App → GioOS →
              Autorizzazioni → Calendario.
            </Text>
            <Button
              titolo="Apri impostazioni di sistema"
              onPress={() => void Linking.openSettings()}
              className="mt-4 self-stretch"
            />
          </>
        )}
      </View>
    </Card>
  );
}
