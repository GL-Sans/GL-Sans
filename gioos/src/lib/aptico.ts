import * as Haptics from 'expo-haptics';

/** Feedback aptico leggero (spunte, completamenti). */
export function vibrazioneLeggera(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export function vibrazioneSuccesso(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
