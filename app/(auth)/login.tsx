import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, FontSize, FontWeight, Shadow } from '../../constants/theme';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../app/firebase';
import { BlurView } from 'expo-blur';

const { width, height } = Dimensions.get('window');
const GOLD = '#dab76eff';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  const glowAnim = useRef(new Animated.Value(0)).current;

  // Pulsating glow background
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 4000,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);

    try {
      const res = await login(email.trim().toLowerCase(), password);
      const uid = res.user.uid;

      const userDoc = await getDoc(doc(db, 'users', uid));

      if (!userDoc.exists()) {
        throw new Error('User data not found');
      }

      const role = (userDoc.data().role || '').toLowerCase();
      const userData = userDoc.data();

      // ── Check for pending invite and link account ───────────────────────────
      const { getDocs, query, collection, where, updateDoc, doc: firestoreDoc, setDoc } = await import('firebase/firestore');
      const inviteSnap = await getDocs(
        query(collection(db, 'shops'), where('staff', 'array-contains', { email: email.trim().toLowerCase() }))
      );
      // If found as staff/manager in a shop, ensure their user doc has linkedDoctorId
      if (inviteSnap.empty === false) {
        const shopData = inviteSnap.docs[0].data() as any;
        const matchedMember = (shopData.staff || []).find((m: any) => m.email === email.trim().toLowerCase());
        if (matchedMember && !userData.linkedDoctorId) {
          await updateDoc(firestoreDoc(db, 'users', uid), {
            role: matchedMember.role,
            linkedDoctorId: shopData.doctorId,
            shopId: shopData.shopId,
          });
        }
      }

      // ── Route by role ──────────────────────────────────────────────────────
      if (role === 'doctor') {
        router.replace('/(doctor)/dashboard');
      } else if (role === 'manager') {
        router.replace('/(doctor)/dashboard');
      } else if (role === 'staff') {
        router.replace('/(shop)/dashboard');
      } else if (role === 'patient') {
        router.replace('/(user)/home');
      } else if (role === 'hospital') {
        router.replace('/(hospital)/home' as any);
      } else if (role === 'lab') {
        router.replace('/(lab)/dashboard' as any);
      } else if (role === 'compounder') {
        router.replace('/(compounder)/dashboard' as any);
      } else {
        // Check if they match an invite (first login before role is set)
        if (!inviteSnap.empty) {
          const shopData = inviteSnap.docs[0].data() as any;
          const matched = (shopData.staff || []).find((m: any) => m.email === email.trim().toLowerCase());
          if (matched?.role === 'manager') router.replace('/(doctor)/dashboard');
          else if (matched?.role === 'staff') router.replace('/(shop)/dashboard');
          else router.replace('/(user)/home');
        } else {
          router.replace('/(user)/home');
        }
      }

    } catch (error: any) {
      let message = 'Something went wrong';

      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential') {
        message = 'User not found. Please check your email.';
      } else if (error.code === 'auth/wrong-password') {
        message = 'Incorrect password';
      } else if (error.code === 'auth/invalid-email') {
        message = 'Invalid email format';
      } else if (error.message) {
        message = error.message;
      }

      Alert.alert('Login Failed', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.mainContainer}>
      
      {/* Animated Gradient Background Aura */}
      <Animated.View 
        style={[
          styles.glowContainer, 
          { 
            opacity: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.8] }) 
          }
        ]} 
      >
        <LinearGradient
          colors={['transparent', 'rgba(162, 70, 165, 0.15)', 'rgba(218, 183, 110, 0.35)']}
          style={StyleSheet.absoluteFillObject}
          start={{ x: 0.1, y: 0.1 }}
          end={{ x: 0.9, y: 0.9 }}
        />
      </Animated.View>
      
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            
            <View style={styles.header}>
              <Text style={styles.title}>Zeyphra Health</Text>
              <Text style={styles.subtitle}>Welcome back to your healthcare hub</Text>
            </View>

            <BlurView intensity={40} tint="dark" style={styles.glassCard}>
              <Text style={styles.formTitle}>Sign In</Text>

              <View style={styles.inputContainer}>
                <Ionicons name="mail-outline" size={20} color={GOLD} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Email address"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor={Colors.textTertiary}
                />
              </View>

              <View style={styles.inputContainer}>
                <Ionicons name="lock-closed-outline" size={20} color={GOLD} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholderTextColor={Colors.textTertiary}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={Colors.textTertiary}
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.loginButtonContainer}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={[GOLD, '#c29d51']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.loginButton, loading && styles.buttonDisabled]}
                >
                  {loading ? (
                    <ActivityIndicator color={Colors.background} />
                  ) : (
                    <Text style={styles.loginButtonText}>Enter Portal ↗</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity
                style={styles.signupButton}
                onPress={() => router.push('/(auth)/signup')}
                activeOpacity={0.8}
              >
                <Text style={styles.signupButtonText}>Create New Account</Text>
              </TouchableOpacity>
            </BlurView>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1, backgroundColor: '#0B0B0C' }, // Deep space black base
  glowContainer: { ...StyleSheet.absoluteFillObject },
  container: { flex: 1 },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: Spacing.xl },
  glassCard: { 
    borderRadius: BorderRadius.xxl, 
    padding: Spacing.xl, 
    borderWidth: 1, 
    borderColor: 'rgba(218, 183, 110, 0.25)', // Subtle gold border
    overflow: 'hidden',
    backgroundColor: 'rgba(15, 17, 11, 0.4)' 
  },
  header: { alignItems: 'center', marginBottom: Spacing.xxxl },
  title: { fontSize: 36, fontWeight: '900', color: '#fff', letterSpacing: -1 },
  subtitle: { fontSize: FontSize.md, color: 'rgba(255,255,255,0.6)', marginTop: Spacing.xs },
  formTitle: { fontSize: 24, fontWeight: '800', color: Colors.text, marginBottom: Spacing.xl },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.lg, marginBottom: Spacing.lg,
    height: 60, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  inputIcon: { marginRight: Spacing.md },
  input: { flex: 1, fontSize: FontSize.md, color: Colors.text },
  loginButtonContainer: {
    marginTop: Spacing.md,
    ...Shadow.md,
    shadowColor: GOLD,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  loginButton: {
    borderRadius: BorderRadius.lg,
    height: 60, justifyContent: 'center', alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.7 },
  loginButtonText: { color: '#0B0B0C', fontSize: FontSize.lg, fontWeight: '900', letterSpacing: 0.5 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: Spacing.xxl },
  dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  dividerText: { marginHorizontal: Spacing.lg, color: 'rgba(255,255,255,0.4)', fontSize: FontSize.sm },
  signupButton: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'transparent',
    borderRadius: BorderRadius.lg, height: 60,
    justifyContent: 'center', alignItems: 'center',
  },
  signupButtonText: { color: '#fff', fontSize: FontSize.md, fontWeight: '700' },
});