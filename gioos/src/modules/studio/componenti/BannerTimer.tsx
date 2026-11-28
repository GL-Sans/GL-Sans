import { router } from 'expo-router';
import { Timer } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { INFO_AREE } from '@/lib/aree';
import { attivo, formatDurata } from '@/lib/timer';

import { useTimerStudio } from '../timer';

/** Banner con il timer di studio in corso o in pausa. */
export function BannerTimer() {
  const { timer, correndo, trascorso } = useTimerStudio();
  if (!attivo(timer)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/studio/sessione')}
      className="mb-4 flex-row items-center rounded-2xl p-4"
      style={{ backgroundColor: `${INFO_AREE.studio.colore}26` }}
    >
      <Timer size={22} color={INFO_AREE.studio.colore} />
      <View className="ml-3 flex-1">
        <Text className="text-sm text-tenue">
          {correndo ? 'Timer in corso' : 'Timer in pausa'}
          {timer.materia ? ` · ${timer.materia}` : ''}
        </Text>
        <Text className="text-2xl font-bold text-testo">{formatDurata(trascorso)}</Text>
      </View>
      <Text className="font-semibold" style={{ color: INFO_AREE.studio.colore }}>
        Apri
      </Text>
    </Pressable>
  );
}
