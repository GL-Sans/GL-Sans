import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type DatiToast = {
  messaggio: string;
  tipo?: 'info' | 'successo' | 'errore';
  /** Azione facoltativa, ad esempio "Annulla". */
  azione?: { etichetta: string; onPress: () => void };
  durataMs?: number;
};

type ToastAttivo = DatiToast & { chiave: number };

const ToastContext = createContext<((t: DatiToast) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastAttivo | null>(null);
  const [opacita] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const nascondi = useCallback(() => {
    Animated.timing(opacita, { toValue: 0, duration: 180, useNativeDriver: true }).start(() =>
      setToast(null),
    );
  }, [opacita]);

  const mostra = useCallback(
    (t: DatiToast) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ ...t, chiave: Date.now() });
      Animated.timing(opacita, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      timer.current = setTimeout(nascondi, t.durataMs ?? (t.azione ? 5000 : 3000));
    },
    [opacita, nascondi],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const coloreBordo =
    toast?.tipo === 'errore'
      ? 'border-pericolo'
      : toast?.tipo === 'successo'
        ? 'border-successo'
        : 'border-bordo';

  return (
    <ToastContext.Provider value={mostra}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={{
            opacity: opacita,
            position: 'absolute',
            left: 16,
            right: 16,
            bottom: insets.bottom + 96,
          }}
        >
          <View
            accessibilityLiveRegion="polite"
            className={`flex-row items-center rounded-2xl border bg-rialzo px-4 py-2 ${coloreBordo}`}
            style={{ elevation: 8 }}
          >
            <Text className="flex-1 py-2 text-base text-testo">{toast.messaggio}</Text>
            {toast.azione ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  toast.azione?.onPress();
                  nascondi();
                }}
                className="min-h-tocco items-center justify-center pl-4"
              >
                <Text className="text-base font-bold text-primario">{toast.azione.etichetta}</Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): (t: DatiToast) => void {
  const v = useContext(ToastContext);
  if (!v) throw new Error('useToast deve essere usato dentro ToastProvider');
  return useMemo(() => v, [v]);
}
