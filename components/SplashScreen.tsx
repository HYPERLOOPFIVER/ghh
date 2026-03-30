import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  StatusBar,
  Easing,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

// ── Brand Palette ─────────────────────────────────────────────────────────────
const GOLD        = '#D4AF37';
const GOLD_DIM    = 'rgba(212,175,55,0.18)';
const GOLD_FAINT  = 'rgba(212,175,55,0.07)';
const BG          = '#080808';

interface Props { onFinish: () => void; }

// ── Zeyphra "Z" Logomark (pure vector, no image) ─────────────────────────────
function ZMark({ opacity, scale }: { opacity: Animated.Value; scale: Animated.Value }) {
  const S = 90; // mark size
  const T = 4;  // stroke thickness
  return (
    <Animated.View style={{ opacity, transform: [{ scale }], alignItems: 'center', justifyContent: 'center' }}>
      {/* Outer ring */}
      <View style={{
        width: S + 32, height: S + 32, borderRadius: (S + 32) / 2,
        borderWidth: 1, borderColor: 'rgba(212,175,55,0.25)',
        position: 'absolute',
      }} />
      {/* Inner ring */}
      <View style={{
        width: S + 12, height: S + 12, borderRadius: (S + 12) / 2,
        borderWidth: 1, borderColor: 'rgba(212,175,55,0.12)',
        position: 'absolute',
      }} />

      {/* Z letterform — top bar */}
      <View style={{
        position: 'absolute', top: 22, left: 18,
        width: S - 36, height: T + 1, borderRadius: 2,
        backgroundColor: GOLD,
      }} />
      {/* Z diagonal */}
      <View style={{
        position: 'absolute',
        width: S - 22, height: T,
        borderRadius: 2, backgroundColor: GOLD,
        transform: [{ rotate: '-42deg' }],
      }} />
      {/* Z bottom bar */}
      <View style={{
        position: 'absolute', bottom: 22, left: 18,
        width: S - 36, height: T + 1, borderRadius: 2,
        backgroundColor: GOLD,
      }} />

      {/* Dot accent — top right of Z */}
      <View style={{
        position: 'absolute', top: 18, right: 14,
        width: 6, height: 6, borderRadius: 3,
        backgroundColor: GOLD, opacity: 0.8,
      }} />
    </Animated.View>
  );
}

export default function SplashScreen({ onFinish }: Props) {
  // ── Animation values ──────────────────────────────────────────────────────
  const sceneFade     = useRef(new Animated.Value(0)).current;

  const markOpacity   = useRef(new Animated.Value(0)).current;
  const markScale     = useRef(new Animated.Value(0.78)).current;

  const glowOpacity   = useRef(new Animated.Value(0)).current;
  const glowPulse     = useRef(new Animated.Value(1)).current;

  const nameOpacity   = useRef(new Animated.Value(0)).current;
  const nameY         = useRef(new Animated.Value(18)).current;

  const tagOpacity    = useRef(new Animated.Value(0)).current;
  const tagY          = useRef(new Animated.Value(10)).current;

  const lineScale     = useRef(new Animated.Value(0)).current;

  const barOpacity    = useRef(new Animated.Value(0)).current;
  const barWidth      = useRef(new Animated.Value(0)).current;
  const shimmerX      = useRef(new Animated.Value(-200)).current;

  const exitOpacity   = useRef(new Animated.Value(1)).current;
  const exitScale     = useRef(new Animated.Value(1)).current;

  const [pct, setPct] = useState(0);

  // ── Shimmer loop ──────────────────────────────────────────────────────────
  const runShimmer = () => {
    shimmerX.setValue(-200);
    Animated.timing(shimmerX, {
      toValue: width * 0.6,
      duration: 1400,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished) setTimeout(runShimmer, 700); });
  };

  // ── Glow pulse loop ───────────────────────────────────────────────────────
  const runGlowPulse = () => {
    Animated.sequence([
      Animated.timing(glowPulse, { toValue: 1.15, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(glowPulse, { toValue: 1,    duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]).start(({ finished }) => { if (finished) runGlowPulse(); });
  };

  useEffect(() => {
    // Phase 0 — scene fade in
    Animated.timing(sceneFade, { toValue: 1, duration: 350, useNativeDriver: true }).start();

    // Phase 1 — glow appears + pulses (0ms)
    Animated.timing(glowOpacity, { toValue: 1, duration: 800, useNativeDriver: true })
      .start(() => runGlowPulse());

    // Phase 2 — mark appears (200ms)
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(markOpacity, { toValue: 1, duration: 650, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(markScale,   { toValue: 1, tension: 14, friction: 6, useNativeDriver: true }),
      ]).start();
    }, 200);

    // Phase 3 — brand name (600ms)
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(nameOpacity, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(nameY,       { toValue: 0, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    }, 600);

    // Phase 4 — tagline + line (950ms)
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(tagOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(tagY,       { toValue: 0, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(lineScale,  { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    }, 950);

    // Phase 5 — progress bar (1150ms)
    setTimeout(() => {
      Animated.timing(barOpacity, { toValue: 1, duration: 300, useNativeDriver: false }).start();
      Animated.timing(barWidth, {
        toValue: width * 0.5,
        duration: 2600,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: false,
      }).start();
      runShimmer();

      let p = 0;
      const id = setInterval(() => {
        p += Math.floor(Math.random() * 9) + 2;
        if (p >= 100) { p = 100; clearInterval(id); }
        setPct(p);
      }, 130);
    }, 1150);

    // Phase 6 — exit (3700ms)
    const exit = setTimeout(() => {
      Animated.parallel([
        Animated.timing(exitOpacity, { toValue: 0, duration: 550, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(exitScale,   { toValue: 1.05, duration: 550, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start(() => onFinish());
    }, 3700);

    return () => clearTimeout(exit);
  }, []);

  return (
    <Animated.View style={[S.root, {
      opacity: Animated.multiply(sceneFade, exitOpacity),
      transform: [{ scale: exitScale }],
    }]}>
      <StatusBar barStyle="light-content" backgroundColor={BG} />

      {/* Pure black background */}
      <View style={StyleSheet.absoluteFillObject} />

      {/* Radial glow behind mark */}
      <Animated.View style={[S.glow, {
        opacity: glowOpacity.interpolate({ inputRange: [0,1], outputRange: [0, 0.7] }),
        transform: [{ scale: glowPulse }],
      }]}>
        <LinearGradient
          colors={['rgba(212,175,55,0.28)', 'rgba(212,175,55,0.08)', 'transparent']}
          style={{ flex: 1, borderRadius: 200 }}
          start={{ x: 0.5, y: 0.5 }} end={{ x: 1, y: 1 }}
        />
      </Animated.View>

      {/* ── Centre ── */}
      <View style={S.center}>

        {/* Logo mark */}
        <ZMark opacity={markOpacity} scale={markScale} />

        {/* Brand name */}
        <Animated.View style={{ opacity: nameOpacity, transform: [{ translateY: nameY }], alignItems: 'center', marginTop: 36 }}>
          <Text style={S.brand}>
            <Text style={S.brandGold}>Z</Text>
            <Text style={S.brandThin}>EYPHRA</Text>
          </Text>
          {/* Thin underline accent */}
          <Animated.View style={[S.underline, { transform: [{ scaleX: lineScale }] }]} />
        </Animated.View>

        {/* Tagline */}
        <Animated.View style={{ opacity: tagOpacity, transform: [{ translateY: tagY }], alignItems: 'center', marginTop: 14 }}>
          <Text style={S.tagline}>INTELLIGENT HEALTHCARE</Text>
        </Animated.View>

      </View>

      {/* ── Bottom ── */}
      <View style={S.bottom}>
        {/* Progress track */}
        <Animated.View style={[S.track, { opacity: barOpacity }]}>
          <Animated.View style={[S.fill, { width: barWidth }]}>
            <LinearGradient
              colors={['#B8960C', GOLD, '#E8D080']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFillObject}
            />
            {/* Shimmer */}
            <Animated.View style={[S.shimmer, { transform: [{ translateX: shimmerX }] }]}>
              <LinearGradient
                colors={['transparent', 'rgba(255,255,255,0.5)', 'transparent']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={{ flex: 1 }}
              />
            </Animated.View>
          </Animated.View>
        </Animated.View>

        {/* Info row */}
        <Animated.View style={[S.infoRow, { opacity: barOpacity }]}>
          <Text style={S.infoLabel}>Loading</Text>
          <Text style={S.infoPct}>{pct}%</Text>
        </Animated.View>

        {/* Footer */}
        <Text style={S.footer}>Zeyphra Health · v1.0</Text>
      </View>
    </Animated.View>
  );
}

const S = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
    overflow: 'hidden',
  },

  // Glow
  glow: {
    position: 'absolute',
    width: 380,
    height: 380,
    borderRadius: 190,
    alignSelf: 'center',
    top: height * 0.5 - 240,
    overflow: 'hidden',
  },

  // Centre layout
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Brand name
  brand: {
    letterSpacing: 10,
  },
  brandGold: {
    fontSize: 52,
    fontWeight: '900',
    color: GOLD,
  },
  brandThin: {
    fontSize: 52,
    fontWeight: '200',
    color: '#FFFFFF',
    letterSpacing: 10,
  },

  // Underline
  underline: {
    width: 40,
    height: 1,
    backgroundColor: GOLD,
    marginTop: 10,
    opacity: 0.6,
  },

  // Tagline
  tagline: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 4,
    fontWeight: '400',
  },

  // Bottom
  bottom: {
    paddingHorizontal: 40,
    paddingBottom: 52,
    alignItems: 'center',
  },

  // Progress
  track: {
    width: width * 0.5,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 12,
  },
  fill: {
    height: '100%',
    borderRadius: 2,
    overflow: 'hidden',
  },
  shimmer: {
    ...StyleSheet.absoluteFillObject,
    width: 120,
  },

  // Info row
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: width * 0.5,
    marginBottom: 28,
  },
  infoLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.25)',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  infoPct: {
    fontSize: 10,
    color: GOLD,
    fontWeight: '600',
    letterSpacing: 1,
  },

  // Footer
  footer: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.18)',
    letterSpacing: 1,
    fontWeight: '300',
  },
});