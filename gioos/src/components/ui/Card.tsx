import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  className?: string;
  accessibilityLabel?: string;
};

export function Card({ children, onPress, className = '', accessibilityLabel }: Props) {
  const base = `rounded-2xl border border-bordo bg-superficie p-4 ${className}`;
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        className={`${base} active:opacity-80`}
      >
        {children}
      </Pressable>
    );
  }
  return <View className={base}>{children}</View>;
}
