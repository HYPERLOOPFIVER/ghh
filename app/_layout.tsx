import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { AuthProvider } from '../context/AuthContext';
import { LanguageProvider } from '../context/LanguageContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform, KeyboardAvoidingView } from 'react-native';

// Registers setNotificationHandler + medicine-alarm channel on app start
import '../services/notification';

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    const tapSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as any;

      if (data?.type === 'medicine_reminder') {
        return;
      } else if (data?.isCallback || data?.bookingId) {
        router.push('/(user)/bookings');
      } else if (data?.type === 'prescription') {
        router.push('/(user)/summary');
      }
    });

    return () => tapSub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style="light" />
        <AuthProvider>
          <LanguageProvider>
            <KeyboardAvoidingView 
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              enabled={Platform.OS === 'ios'}
            >
                <Stack 
                  screenOptions={{ 
                    headerShown: false, 
                    animation: 'slide_from_right',
                    contentStyle: { backgroundColor: '#000' }
                  }} 
                >
                <Stack.Screen name="index" />
                <Stack.Screen name="welcome" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(user)" />
                <Stack.Screen name="(doctor)" />
                <Stack.Screen name="(hospital)" />
                <Stack.Screen name="(shop)" />
                <Stack.Screen name="(admin)" />
                <Stack.Screen name="(lab)" />
                <Stack.Screen name="(compounder)" />
              </Stack>
            </KeyboardAvoidingView>
          </LanguageProvider>
        </AuthProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
