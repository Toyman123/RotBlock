import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { CourierPrime_700Bold } from '@expo-google-fonts/courier-prime/700Bold';
import { HostGrotesk_400Regular } from '@expo-google-fonts/host-grotesk/400Regular';
import { HostGrotesk_500Medium } from '@expo-google-fonts/host-grotesk/500Medium';
import { HostGrotesk_600SemiBold } from '@expo-google-fonts/host-grotesk/600SemiBold';
import { IMFellDWPica_400Regular } from '@expo-google-fonts/im-fell-dw-pica/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider } from '../lib/store';
import { useGround } from '../lib/theme';

export default function RootLayout() {
  const g = useGround();
  const [fontsLoaded] = useFonts({
    IMFellDWPica_400Regular, CourierPrime_400Regular, CourierPrime_700Bold,
    HostGrotesk_400Regular, HostGrotesk_500Medium, HostGrotesk_600SemiBold,
  });

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: g.bg }} />;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style={g.dark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: g.bg }, animation: 'slide_from_right' }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="browse/[id]" options={{ animation: 'fade_from_bottom' }} />
          <Stack.Screen name="lock" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="rules/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
