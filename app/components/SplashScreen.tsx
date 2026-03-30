import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');
const SPLASH_DURATION = 3200;

interface SplashScreenProps {
  onFinish: () => void;
}

export default function SplashScreen({ onFinish }: SplashScreenProps) {
  // Animation values
  const bgFade       = useRef(new Animated.Value(0)).current;
  const lineFade     = useRef(new Animated.Value(0)).current;
  const lineScale    = useRef(new Animated.Value(0)).current;
  const logoFade     = useRef(new Animated.Value(0)).current;
  const logoY        = useRef(new Animated.Value(24)).current;
  const tagFade      = useRef(new Animated.Value(0)).current;
  const tagY         = useRef(new Animated.Value(16)).current;
  const subtitleFade = useRef(new Animated.Value(0)).current;
  const dotsFade     = useRef(new Animated.Value(0)).current;
  const dot1Scale    = useRef(new Animated.Value(0.3)).current;
  const dot2Scale    = useRef(new Animated.Value(0.3)).current;
  const dot3Scale    = useRef(new Animated.Value(0.3)).current;
  const exitFade     = useRef(new Animated.Value(1)).current;
  const crossFade1   = useRef(new Animated.Value(0)).current;
  const crossFade2   = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Phase 1: BG appears
    Animated.timing(bgFade, {
      toValue: 1, duration: 400, useNativeDriver: true,
    }).start();

    // Phase 2: Accent line
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(lineFade, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.spring(lineScale, { toValue: 1, tension: 80, friction: 8, useNativeDriver: true }),
      ]).start();
    }, 300);

    // Phase 3: Cross marks
    setTimeout(() => {
      Animated.timing(crossFade1, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }, 500);
    setTimeout(() => {
      Animated.timing(crossFade2, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }, 650);

    // Phase 4: Logo text
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(logoFade, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.spring(logoY, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      ]).start();
    }, 700);

    // Phase 5: Tagline
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(tagFade, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.spring(tagY, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      ]).start();
    }, 1000);

    // Phase 6: Subtitle
    setTimeout(() => {
      Animated.timing(subtitleFade, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }, 1300);

    // Phase 7: Dots
    setTimeout(() => {
      Animated.timing(dotsFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(dot1Scale, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot2Scale, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot3Scale, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.delay(400),
          Animated.parallel([
            Animated.timing(dot1Scale, { toValue: 0.3, duration: 200, useNativeDriver: true }),
            Animated.timing(dot2Scale, { toValue: 0.3, duration: 200, useNativeDriver: true }),
            Animated.timing(dot3Scale, { toValue: 0.3, duration: 200, useNativeDriver: true }),
          ]),
          Animated.delay(200),
        ])
      ).start();
    }, 1600);

    // Exit
    const timer = setTimeout(() => {
      Animated.timing(exitFade, {
        toValue: 0, duration: 600, useNativeDriver: true,
      }).start(() => onFinish());
    }, SPLASH_DURATION);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View style={[styles.root, { opacity: exitFade }]}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <LinearGradient
        colors={['#000000', '#0a0a0a', '#111111']}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle grid overlay */}
      <View style={styles.gridOverlay} pointerEvents="none">
        {Array.from({ length: 8 }).map((_, i) => (
          <View key={i} style={[styles.gridLine, { left: (width / 8) * i }]} />
        ))}
      </View>

      {/* Top accent line */}
      <Animated.View style={[styles.topAccent, { opacity: lineFade, scaleX: lineScale }]} />

      {/* Decorative cross marks */}
      <Animated.View style={[styles.crossMark, styles.crossTL, { opacity: crossFade1 }]}>
        <View style={styles.crossH} /><View style={styles.crossV} />
      </Animated.View>
      <Animated.View style={[styles.crossMark, styles.crossBR, { opacity: crossFade2 }]}>
        <View style={styles.crossH} /><View style={styles.crossV} />
      </Animated.View>
      <Animated.View style={[styles.crossMark, styles.crossTR, { opacity: crossFade1 }]}>
        <View style={styles.crossH} /><View style={styles.crossV} />
      </Animated.View>

      {/* Center content */}
      <View style={styles.center}>

        {/* Gold bracket left */}
        <Animated.View style={[styles.bracket, styles.bracketLeft, { opacity: lineFade }]} />

        {/* Main logo */}
        <Animated.View style={{ opacity: logoFade, transform: [{ translateY: logoY }] }}>
          <Text style={styles.logoText}>ZEYPHRA</Text>
        </Animated.View>

        {/* Gold divider */}
        <Animated.View style={[styles.divider, { opacity: tagFade, scaleX: lineScale }]} />

        {/* Health tag */}
        <Animated.View style={{ opacity: tagFade, transform: [{ translateY: tagY }] }}>
          <Text style={styles.healthText}>HEALTH</Text>
        </Animated.View>

        {/* Gold bracket right */}
        <Animated.View style={[styles.bracket, styles.bracketRight, { opacity: lineFade }]} />

        {/* Subtitle */}
        <Animated.Text style={[styles.subtitle, { opacity: subtitleFade }]}>
          Your Health, Our Priority
        </Animated.Text>

      </View>

      {/* Loading dots */}
      <Animated.View style={[styles.dotsRow, { opacity: dotsFade }]}>
        <Animated.View style={[styles.dot, { transform: [{ scale: dot1Scale }] }]} />
        <Animated.View style={[styles.dot, { transform: [{ scale: dot2Scale }] }]} />
        <Animated.View style={[styles.dot, { transform: [{ scale: dot3Scale }] }]} />
      </Animated.View>

      {/* Bottom bar */}
      <Animated.View style={[styles.bottomBar, { opacity: lineFade, scaleX: lineScale }]} />

      {/* Footer */}
      <Animated.Text style={[styles.footer, { opacity: subtitleFade }]}>
        From Zeyphra Technologies Pvt Ltd
      </Animated.Text>
    </Animated.View>
  );
}

const GOLD = '#C9A84C';
const GOLD_DIM = 'rgba(201,168,76,0.15)';
const GOLD_MID = 'rgba(201,168,76,0.4)';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
  },
  gridLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 0.5,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: GOLD,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: GOLD_MID,
  },
  crossMark: {
    position: 'absolute',
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  crossTL: { top: 60, left: 32 },
  crossTR: { top: 60, right: 32 },
  crossBR: { bottom: 90, right: 32 },
  crossH: {
    position: 'absolute',
    width: 16,
    height: 1,
    backgroundColor: GOLD_MID,
  },
  crossV: {
    position: 'absolute',
    width: 1,
    height: 16,
    backgroundColor: GOLD_MID,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  bracket: {
    width: 20,
    height: 60,
    borderColor: GOLD,
    borderWidth: 1.5,
  },
  bracketLeft: {
    alignSelf: 'flex-start',
    marginLeft: 8,
    marginBottom: 20,
    borderRightWidth: 0,
  },
  bracketRight: {
    alignSelf: 'flex-end',
    marginRight: 8,
    marginTop: 20,
    borderLeftWidth: 0,
  },
  logoText: {
    fontSize: 52,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 14,
    textAlign: 'center',
    fontFamily: 'System',
  },
  divider: {
    width: 80,
    height: 1,
    backgroundColor: GOLD,
    marginVertical: 14,
  },
  healthText: {
    fontSize: 18,
    fontWeight: '300',
    color: GOLD,
    letterSpacing: 10,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 32,
    fontSize: 13,
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: 2.5,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  dotsRow: {
    position: 'absolute',
    bottom: 110,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: GOLD,
  },
  footer: {
    position: 'absolute',
    bottom: 54,
    fontSize: 11,
    color: 'rgba(255,255,255,0.2)',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
});