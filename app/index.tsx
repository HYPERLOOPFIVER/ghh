// app/index.tsx
import { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import SplashScreen from '../components/SplashScreen';

export default function Index() {
  const { user, loading, userRole } = useAuth();
  const router = useRouter();
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    // Wait for splash + auth + role to all be ready
    if (loading || showSplash) return;

    if (!user) {
      router.replace('/welcome' as any);
      return;
    }

    // userRole is guaranteed to be set here because AuthContext only sets
    // loading=false AFTER fetchRoleInfo completes.
    const role = (userRole || '').toLowerCase();

    if (role === 'doctor' || role === 'manager') {
      router.replace('/(doctor)/dashboard' as any);
    } else if (role === 'hospital') {
      router.replace('/(hospital)/dashboard' as any);
    } else if (role === 'admin') {
      router.replace('/(admin)/dashboard' as any);
    } else if (role === 'lab') {
      router.replace('/(lab)/dashboard' as any);
    } else if (role === 'compounder') {
      router.replace('/(compounder)/dashboard' as any);
    } else {
      router.replace('/(user)/home' as any);
    }
  }, [user, loading, userRole, showSplash]);

  const handleSplashFinish = () => setShowSplash(false);

  if (showSplash) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#D4AF37" />
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
});
