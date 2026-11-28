import '../global.css';

import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BloccoProvider } from '@/components/Blocco';
import { ConfermaProvider } from '@/components/ui/ConfirmDialog';
import { ToastProvider } from '@/components/ui/Toast';
import { db } from '@/db/client';
import { ascoltaToccoNotifiche, configuraNotifiche } from '@/lib/notifiche';
import { useAlRitornoInPrimoPiano } from '@/modules/calendario/stato';
import { backupAutomaticoSeServe } from '@/modules/impostazioni/backup/servizio';
import { riprogrammaNotifiche } from '@/modules/notifiche-app';
import migrations from '@/db/migrations/migrations';
import { TemaProvider, useTema } from '@/theme/TemaProvider';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Applica le migrazioni del database prima di mostrare l'app. */
function Migrazioni({ children }: { children: ReactNode }) {
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (error) SplashScreen.hideAsync().catch(() => undefined);
  }, [error]);

  if (error) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: '#0B0F17' }}
        contentContainerStyle={{ padding: 24, paddingTop: 80 }}
      >
        <Text style={{ color: '#EF4444', fontSize: 20, fontWeight: '700' }}>
          Errore nell&apos;aggiornamento del database
        </Text>
        <Text style={{ color: '#E8ECF3', marginTop: 12, fontSize: 15 }}>{error.message}</Text>
      </ScrollView>
    );
  }
  if (!success) return null;
  return <>{children}</>;
}

function Navigazione() {
  const { colori, scuro, pronto } = useTema();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colori.sfondo).catch(() => undefined);
  }, [colori.sfondo]);

  useEffect(() => {
    if (pronto) SplashScreen.hideAsync().catch(() => undefined);
  }, [pronto]);

  // Notifiche: canale, riprogrammazione (copre riavvio del telefono e aggiornamenti) e tocco.
  useEffect(() => {
    void configuraNotifiche().then(riprogrammaNotifiche);
    void backupAutomaticoSeServe();
    return ascoltaToccoNotifiche((url) => router.push(url));
  }, []);
  useAlRitornoInPrimoPiano(() => void riprogrammaNotifiche());

  const temaNavigazione = useMemo<Theme>(() => {
    const base = scuro ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: scuro,
      colors: {
        ...base.colors,
        primary: colori.primario,
        background: colori.sfondo,
        card: colori.sfondo,
        text: colori.testo,
        border: colori.bordo,
        notification: colori.pericolo,
      },
    };
  }, [scuro, colori]);

  if (!pronto) return <View style={{ flex: 1, backgroundColor: colori.sfondo }} />;

  return (
    <ThemeProvider value={temaNavigazione}>
      <StatusBar style={scuro ? 'light' : 'dark'} />
      <ToastProvider>
        <BloccoProvider>
          <ConfermaProvider>
            <Stack
              screenOptions={{
                headerShadowVisible: false,
                headerTitleStyle: { fontWeight: '700' },
                contentStyle: { backgroundColor: colori.sfondo },
                animation: 'slide_from_right',
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="impostazioni/index" options={{ title: 'Impostazioni' }} />
              <Stack.Screen name="impostazioni/cestino" options={{ title: 'Cestino' }} />
              <Stack.Screen name="impostazioni/calendari" options={{ title: 'Calendari' }} />
              <Stack.Screen
                name="calendario/evento"
                options={{ title: 'Evento', presentation: 'modal' }}
              />
            </Stack>
          </ConfermaProvider>
        </BloccoProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <Migrazioni>
        <TemaProvider>
          <Navigazione />
        </TemaProvider>
      </Migrazioni>
    </SafeAreaProvider>
  );
}
