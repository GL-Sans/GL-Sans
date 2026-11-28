import { Tabs } from 'expo-router/js-tabs';

import { BarraTab } from '@/components/BarraTab';

export default function LayoutTab() {
  return (
    <Tabs tabBar={(props) => <BarraTab {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="calendario" options={{ title: 'Calendario' }} />
      <Tabs.Screen name="schede" options={{ title: 'Schede' }} />
      <Tabs.Screen name="altro" options={{ title: 'Altro' }} />
    </Tabs>
  );
}
