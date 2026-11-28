import {
  File,
  FileArchive,
  FileMusic,
  FileImage,
  FileSpreadsheet,
  FileText,
  FilePlay,
  Presentation,
  type LucideIcon,
} from 'lucide-react-native';
import { Image, View } from 'react-native';

import { fileArchivio } from '@/lib/archivio';
import { tipoFile, type TipoFile } from '@/lib/formati';

const ICONE: Record<TipoFile, { icona: LucideIcon; colore: string }> = {
  immagine: { icona: FileImage, colore: '#10B981' },
  pdf: { icona: FileText, colore: '#EF4444' },
  testo: { icona: FileText, colore: '#64748B' },
  documento: { icona: FileText, colore: '#3B82F6' },
  foglio: { icona: FileSpreadsheet, colore: '#22C55E' },
  presentazione: { icona: Presentation, colore: '#F97316' },
  audio: { icona: FileMusic, colore: '#A855F7' },
  video: { icona: FilePlay, colore: '#EC4899' },
  archivio: { icona: FileArchive, colore: '#EAB308' },
  altro: { icona: File, colore: '#64748B' },
};

/** Miniatura per le immagini, icona colorata per gli altri tipi. */
export function IconaFile({
  mime,
  nome,
  percorso,
  dimensione = 44,
}: {
  mime: string;
  nome: string;
  percorso: string;
  dimensione?: number;
}) {
  const tipo = tipoFile(mime, nome);
  if (tipo === 'immagine') {
    return (
      <Image
        source={{ uri: fileArchivio(percorso).uri }}
        style={{ width: dimensione, height: dimensione, borderRadius: 10 }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
    );
  }
  const { icona: Icona, colore } = ICONE[tipo];
  return (
    <View
      className="items-center justify-center rounded-xl"
      style={{ width: dimensione, height: dimensione, backgroundColor: `${colore}22` }}
    >
      <Icona size={dimensione * 0.5} color={colore} />
    </View>
  );
}
