import { MessageCircle, Phone } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { apriWhatsApp, chiama } from '@/lib/contatti';
import { useTema } from '@/theme/TemaProvider';

import { useToast } from './Toast';

/** Chiamata (tel:) e WhatsApp (wa.me) con un tocco. */
export function PulsantiContatto({
  telefono,
  compatti = false,
  testoWhatsApp,
}: {
  telefono: string;
  compatti?: boolean;
  testoWhatsApp?: string;
}) {
  const { colori } = useTema();
  const toast = useToast();
  if (!telefono.trim()) return null;
  const errore = () => toast({ messaggio: 'Impossibile aprire l’app', tipo: 'errore' });
  const voci = [
    {
      etichetta: 'Chiama',
      icona: Phone,
      colore: colori.primario,
      azione: () => chiama(telefono).catch(errore),
    },
    {
      etichetta: 'WhatsApp',
      icona: MessageCircle,
      colore: '#25D366',
      azione: () => apriWhatsApp(telefono, testoWhatsApp).catch(errore),
    },
  ];
  return (
    <View className="flex-row gap-2">
      {voci.map((v) => (
        <Pressable
          key={v.etichetta}
          accessibilityRole="button"
          accessibilityLabel={`${v.etichetta} ${telefono}`}
          onPress={() => void v.azione()}
          className={`min-h-tocco flex-row items-center justify-center rounded-xl border border-bordo bg-rialzo ${compatti ? 'min-w-tocco' : 'flex-1 px-3'}`}
        >
          <v.icona size={18} color={v.colore} />
          {compatti ? null : (
            <Text className="ml-2 text-sm font-semibold text-testo">{v.etichetta}</Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}
