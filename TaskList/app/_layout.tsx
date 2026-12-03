import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/useColorScheme';
import { AuthProvider } from '@/src/contexts/AuthContext';
import { configurarNotificacoes } from '@/src/services/notifications';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const [mostrarAbertura, setMostrarAbertura] = useState(true);
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
      const timeout = setTimeout(() => setMostrarAbertura(false), 900);

      return () => clearTimeout(timeout);
    }
  }, [loaded]);

  useEffect(() => {
    configurarNotificacoes();

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const taskId = response.notification.request.content.data?.taskId;

      if (typeof taskId === 'number') {
        router.push(`/tarefas/${taskId}` as never);
      }
    });

    return () => subscription.remove();
  }, [router]);

  if (!loaded) {
    return null;
  }

  if (mostrarAbertura) {
    return (
      <View style={styles.brandSplash}>
        <Text style={styles.brandName}>TaskList</Text>
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <Stack>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="cadastro" options={{ title: 'Cadastro' }} />
          <Stack.Screen name="resetar-senha" options={{ title: 'Resetar senha' }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="tarefas/nova" options={{ title: 'Nova tarefa' }} />
          <Stack.Screen name="tarefas/[id]" options={{ title: 'Editar tarefa' }} />
          <Stack.Screen name="categorias/nova" options={{ title: 'Nova categoria' }} />
          <Stack.Screen name="categorias/[id]" options={{ title: 'Editar categoria' }} />
          <Stack.Screen name="+not-found" />
        </Stack>
        <StatusBar style="auto" />
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  brandSplash: {
    alignItems: 'center',
    backgroundColor: '#2563eb',
    flex: 1,
    justifyContent: 'center',
  },
  brandName: {
    color: '#fff',
    fontSize: 36,
    fontWeight: '800',
  },
});
