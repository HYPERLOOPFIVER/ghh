import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Platform,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { FontSize, Spacing } from '../constants/theme';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

// Lime green theme matching the reference
const LIME_GREEN = '#dab76eff';

const ONBOARDING_DATA = [
  {
    title: 'All your healthcare\nin one app!',
    subtitle: 'Welcome to Zeyphra Health. Premium, secure, and built exclusively around you.',
    icon: 'leaf-outline' as const,
  },
  {
    title: 'Book doctors\nskip the line.',
    subtitle: 'Connect with top specialists instantly. Real-time availability at your fingertips.',
    icon: 'calendar-clear-outline' as const,
  },
  {
    title: 'Your medical\ndossier organized.',
    subtitle: 'Your medical history, intelligently structured and beautifully presented.',
    icon: 'folder-open-outline' as const,
  },
  {
    title: 'Smart AI\nreminders.',
    subtitle: 'Never miss a beat. Elegant, automated reminders keep you on track.',
    icon: 'alarm-outline' as const,
  },
];

export default function Welcome() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  
  // Animation values
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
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

  // Auto-swipe functionality
  useEffect(() => {
    const timer = setInterval(() => {
      goToNextSlide();
    }, 4500);

    return () => clearInterval(timer);
  }, [currentIndex]);

  const goToNextSlide = () => {
    // Fade out
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: -20,
        duration: 300,
        useNativeDriver: true,
      })
    ]).start(() => {
      // Update index
      setCurrentIndex((prev) => (prev + 1) % ONBOARDING_DATA.length);
      
      // Reset position to bottom and fade back in
      slideAnim.setValue(20);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        })
      ]).start();
    });
  };

  const currentData = ONBOARDING_DATA[currentIndex];

  const handleFinish = async () => {
    await AsyncStorage.setItem('hasSeenWelcome', 'true');
    router.replace('/(auth)/login');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Massive soft gradient glow matching reference */}
      <Animated.View 
        style={[
          styles.glowContainer, 
          { 
            opacity: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) 
          }
        ]} 
      >
        <LinearGradient
          colors={['transparent', 'rgba(162, 70, 165, 0.28)', LIME_GREEN]}
          style={StyleSheet.absoluteFillObject}
          start={{ x: 0.5, y: 0.2 }}
          end={{ x: 0.5, y: 1.2 }}
        />
      </Animated.View>

      <SafeAreaView style={styles.safeArea}>
        
        {/* Brand Header */}
        <Animated.View style={styles.header}>
          <Text style={styles.brandTitle}>Zeyphra Health</Text>
        </Animated.View>

        {/* Main Content Area */}
        <View style={styles.content}>
          <Animated.View 
            style={{ 
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }}
          >
            {/* Elegant Icon */}
            <View style={styles.iconContainer}>
              {Platform.OS === 'ios' ? (
                <BlurView intensity={30} tint="light" style={styles.iconGlass}>
                  <Ionicons name={currentData.icon} size={32} color="#fff" />
                </BlurView>
              ) : (
                <View style={[styles.iconGlass, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
                  <Ionicons name={currentData.icon} size={32} color="#fff" />
                </View>
              )}
            </View>

            {/* Typography */}
            <Text style={styles.title}>{currentData.title}</Text>
            <Text style={styles.subtitle}>{currentData.subtitle}</Text>
          </Animated.View>
        </View>

        {/* Bottom Actions exactly matching reference */}
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.skipButton} onPress={handleFinish} activeOpacity={0.7}>
            {Platform.OS === 'ios' ? (
              <BlurView intensity={20} tint="light" style={styles.buttonGlass}>
                <Text style={styles.skipText}>Skip</Text>
              </BlurView>
            ) : (
              <View style={[styles.buttonGlass, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                <Text style={styles.skipText}>Skip</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.nextButton} onPress={currentIndex === ONBOARDING_DATA.length - 1 ? handleFinish : goToNextSlide} activeOpacity={0.8}>
            <Text style={styles.nextText}>
              {currentIndex === ONBOARDING_DATA.length - 1 ? 'Start ↗' : 'Next ↗'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Custom minimalist pagination */}
        <View style={styles.pagination}>
          {ONBOARDING_DATA.map((_, idx) => (
            <View 
              key={idx} 
              style={[
                styles.dot, 
                currentIndex === idx ? styles.dotActive : styles.dotInactive
              ]} 
            />
          ))}
        </View>
        
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F110B', // Very dark olive/black
  },
  glowContainer: {
    ...StyleSheet.absoluteFillObject,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: Spacing.xl,
  },
  header: {
    alignItems: 'center',
    paddingTop: Spacing.xl,
  },
  brandTitle: {
    fontSize: 36,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: -1,
    opacity: 0.9,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxxl,
    paddingTop: height * 0.1,
  },
  iconContainer: {
    marginBottom: Spacing.xl,
    alignSelf: 'flex-start',
  },
  iconGlass: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  title: {
    fontSize: 42,
    fontWeight: '800',
    color: '#fff',
    lineHeight: 48,
    marginBottom: Spacing.lg,
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.7)',
    lineHeight: 26,
    maxWidth: '90%',
  },
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xxxl,
    gap: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  skipButton: {
    flex: 1,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
  },
  buttonGlass: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  skipText: {
    fontSize: FontSize.lg,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.8)',
  },
  nextButton: {
    flex: 1.2,
    height: 64,
    borderRadius: 32,
    backgroundColor: LIME_GREEN,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextText: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: '#000',
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: Spacing.md,
  },
  dot: {
    height: 4,
    borderRadius: 2,
  },
  dotActive: {
    width: 24,
    backgroundColor: LIME_GREEN,
  },
  dotInactive: {
    width: 8,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
});
