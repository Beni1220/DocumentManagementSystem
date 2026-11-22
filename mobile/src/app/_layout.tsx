import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ServerProvider } from '../server';
import { colors } from '../ui';

export default function Layout() {
  return (
    <ServerProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerTintColor: colors.text, headerShadowVisible: false, contentStyle: { backgroundColor: colors.page } }}>
        <Stack.Screen name="index" options={{ title: 'DMS' }} />
        <Stack.Screen name="settings" options={{ title: 'Serververbindung' }} />
        <Stack.Screen name="upload" options={{ title: 'PDF hochladen' }} />
        <Stack.Screen name="documents/[id]" options={{ title: 'Dokumentdetails' }} />
      </Stack>
    </ServerProvider>
  );
}
