import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions,
  type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, photos, radius, useGround } from '../lib/theme';

export const native = Platform.OS !== 'web';

export const buzz = (kind: 'light' | 'medium' | 'heavy' | 'select' = 'light') => {
  if (!native) return;
  if (kind === 'select') { Haptics.selectionAsync().catch(() => {}); return; }
  const style = { light: Haptics.ImpactFeedbackStyle.Light, medium: Haptics.ImpactFeedbackStyle.Medium, heavy: Haptics.ImpactFeedbackStyle.Heavy }[kind];
  Haptics.impactAsync(style).catch(() => {});
};

/* ───────────────────────── Press: tactile wrapper ───────────────────────── */

type PressProps = {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  depth?: number;
  haptic?: 'light' | 'medium' | 'none';
  label?: string;
  hitSlop?: number;
  /** Style for the outer touch target (e.g. flex: 1 in a row). */
  outerStyle?: StyleProp<ViewStyle>;
};

/**
 * Sinks slightly on press and ticks the haptic engine.
 * Every tappable thing in Stillwane goes through this.
 */
export function Press({ children, onPress, style, depth = 0.97, haptic = 'light', label, hitSlop, outerStyle }: PressProps) {
  const press = useState(() => new Animated.Value(0))[0];
  const spring = (v: Animated.Value, toValue: number, snappy = false) =>
    Animated.spring(v, { toValue, useNativeDriver: false, speed: snappy ? 40 : 20, bounciness: 0 }).start();

  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, depth] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={hitSlop}
      style={outerStyle}
      onPress={onPress}
      onPressIn={() => { spring(press, 1, true); if (haptic !== 'none') buzz(haptic); }}
      onPressOut={() => spring(press, 0)}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/* ───────────────────────── Paper and photos ───────────────────────── */

/** Faint paper grain. Goes first inside a page or card, behind its content. */
export function Grain() {
  return (
    <View pointerEvents="none" style={[s.fill, { overflow: 'hidden', opacity: 0.05 }]}>
      <Image source={photos.grain} resizeMode="repeat" style={s.fill} accessible={false} />
    </View>
  );
}

/** The page itself: aged paper by day, dark brown in dark mode. */
export function Page({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const g = useGround();
  return (
    <View style={[{ flex: 1, backgroundColor: g.bg }, style]}>
      <Grain />
      {children}
    </View>
  );
}

/** A sheet of paper lying on the page. `tilt` is in degrees; keep it under 2. */
export function Paper({ children, tilt = 0, style }: { children: ReactNode; tilt?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.paper, tilt !== 0 && { transform: [{ rotate: `${tilt}deg` }] }, style]}>
      <Grain />
      {children}
    </View>
  );
}

/** Edge-to-edge photo behind `children`. `focusY` (0 to 1) is the part of the photo kept in the middle. */
export function PhotoBand({ children, focusY, style }: { children: ReactNode; focusY: number; style?: StyleProp<ViewStyle> }) {
  const { width } = useWindowDimensions();
  const [h, setH] = useState(0);
  const imgH = width / photos.sunset.ratio;
  const top = Math.min(0, Math.max(h - imgH, h / 2 - focusY * imgH));
  return (
    <View style={[{ overflow: 'hidden' }, style]} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
      <Image source={photos.sunset.source} accessible={false} style={{ position: 'absolute', left: 0, top, width, height: imgH }} />
      {children}
    </View>
  );
}

/** `ground`: the button sits on the page, not on a card, so it follows dark mode. */
export function Button({ text, onPress, line = false, ground = false, icon, haptic, style }: {
  text: string; onPress: () => void; line?: boolean; ground?: boolean;
  icon?: keyof typeof Ionicons.glyphMap; haptic?: PressProps['haptic']; style?: StyleProp<ViewStyle>;
}) {
  const g = useGround();
  const ink = ground ? g.ink : colors.ink;
  const fg = line ? ink : ground ? g.bg : colors.onInk;
  return (
    <Press onPress={onPress} label={text} haptic={haptic} style={[s.btn, line ? { borderColor: colors.edge } : { backgroundColor: ink, borderColor: ink }, style]}>
      <Text style={[s.btnText, { color: fg }]}>{text}</Text>
      {icon && <Ionicons name={icon} size={18} color={fg} />}
    </Press>
  );
}

/* ───────────────────────── Motion ───────────────────────── */

/** Fade + rise on mount. */
export function Rise({ children, delay = 0, style, distance = 10 }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle>; distance?: number }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 600, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Number that counts up whenever it changes. */
export function CountUp({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    const t0 = Date.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / 1000);
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <Text style={[style, { fontVariant: ['tabular-nums'] }]}>{shown}</Text>;
}

/* ───────────────────────── Toggle ───────────────────────── */

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const v = useState(() => new Animated.Value(value ? 1 : 0))[0];
  const p = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.spring(v, { toValue: value ? 1 : 0, useNativeDriver: false, speed: 18, bounciness: 0 }).start();
  }, [value, v]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      hitSlop={8}
      style={s.toggle}
      onPressIn={() => Animated.spring(p, { toValue: 1, useNativeDriver: false, speed: 40 }).start()}
      onPressOut={() => Animated.spring(p, { toValue: 0, useNativeDriver: false, speed: 20 }).start()}
      onPress={() => { buzz('select'); onChange(!value); }}
    >
      <Animated.View style={[s.track, { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [colors.trackOff, colors.ink] }) }]}>
        <Animated.View
          style={[
            s.knob,
            {
              backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [colors.knobOff, colors.amber] }),
              width: p.interpolate({ inputRange: [0, 1], outputRange: [28, 32] }),
              // knob stretches on press; keep its right edge inside the track
              left: Animated.add(3, Animated.multiply(v, p.interpolate({ inputRange: [0, 1], outputRange: [26, 22] }))),
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

/* ───────────────────────── Brand ───────────────────────── */

export function Wordmark({ size = 24 }: { size?: number }) {
  const g = useGround();
  return <Text style={{ fontFamily: fonts.display, fontSize: size, letterSpacing: size * 0.03, color: g.ink }}>STILLWANE</Text>;
}

const s = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  paper: { backgroundColor: colors.card, borderRadius: radius, boxShadow: '0 1px 2px rgba(20,10,4,0.28), 0 14px 24px -14px rgba(20,10,4,0.55)' },
  btn: { minHeight: 48, paddingHorizontal: 20, borderRadius: radius, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { fontFamily: fonts.semibold, fontSize: 16 },
  toggle: { paddingVertical: 5 }, // 44px tall target
  track: { width: 60, height: 34, borderRadius: 17, justifyContent: 'center' },
  knob: { position: 'absolute', height: 28, borderRadius: 14, boxShadow: '0 2px 5px rgba(43,26,16,0.4)' },
});
