import { Check, Folder, FolderOpen } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { useTema } from '@/theme/TemaProvider';

import { alberoPiatto, discendenti } from '../albero';
import type { Cartella } from '../dati';

type Props = {
  visibile: boolean;
  cartelle: Cartella[];
  attuale: string | null;
  /** Se si sposta una cartella, esclude lei e le sue sottocartelle. */
  escludi?: string;
  onChiudi: () => void;
  onScegli: (destinazione: string | null) => void;
};

/** Scelta della cartella di destinazione. */
export function SheetSposta({ visibile, cartelle, attuale, escludi, onChiudi, onScegli }: Props) {
  const { colori } = useTema();
  const vietate = escludi
    ? new Set([escludi, ...discendenti(cartelle, escludi)])
    : new Set<string>();
  const voci = alberoPiatto(cartelle).filter((v) => !vietate.has(v.cartella.id));

  const riga = (id: string | null, nome: string, profondita: number) => (
    <Pressable
      key={id ?? 'radice'}
      accessibilityRole="button"
      onPress={() => onScegli(id)}
      className="min-h-tocco flex-row items-center border-b border-bordo active:opacity-70"
      style={{ paddingLeft: 4 + profondita * 20 }}
    >
      {id === null ? (
        <FolderOpen size={20} color={colori.primario} />
      ) : (
        <Folder size={20} color={colori.avviso} />
      )}
      <Text className="ml-3 flex-1 text-base text-testo">{nome}</Text>
      {attuale === id ? <Check size={20} color={colori.primario} /> : null}
    </Pressable>
  );

  return (
    <BottomSheet visibile={visibile} onChiudi={onChiudi} titolo="Sposta in…">
      <View>
        {riga(null, 'Documenti (principale)', 0)}
        {voci.map((v) => riga(v.cartella.id, v.cartella.nome, v.profondita + 1))}
      </View>
    </BottomSheet>
  );
}
