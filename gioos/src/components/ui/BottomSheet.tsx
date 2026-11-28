import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTema } from '@/theme/TemaProvider';

type Props = {
  visibile: boolean;
  onChiudi: () => void;
  titolo?: string;
  children: ReactNode;
};

/** Pannello che sale dal basso, usato per form e scelte rapide. */
export function BottomSheet({ visibile, onChiudi, titolo, children }: Props) {
  const { colori, scuro } = useTema();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visibile}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onChiudi}
    >
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <Pressable
          accessibilityLabel="Chiudi"
          onPress={onChiudi}
          className="flex-1"
          style={{ backgroundColor: scuro ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.35)' }}
        />
        <View
          className="max-h-[88%] rounded-t-3xl border-t border-bordo bg-superficie"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <View className="items-center pt-2">
            <View className="h-1 w-10 rounded-full bg-bordo" />
          </View>
          <View className="flex-row items-center justify-between px-5 pb-1 pt-2">
            <Text className="flex-1 text-lg font-bold text-testo">{titolo ?? ''}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chiudi"
              onPress={onChiudi}
              className="min-h-tocco min-w-tocco items-center justify-center"
            >
              <X size={22} color={colori.tenue} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="px-5 pb-2">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
