import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert, Animated, Easing, Modal, Platform as RNPlatform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, CountUp, Grain, Page, Paper, Press, Rise, Toggle, Wordmark, buzz, native } from '../components/ui';
import { PLATFORM_LIST, type AppId, type Platform } from '../lib/platforms';
import { useBlocker } from '../lib/blocker';
import { IS_WEB, isStandalone, launchApp } from '../lib/launch';
import { LOCK_SUPPORTED, useLock } from '../lib/lock';
import { activeRuleCount, sum, useStore } from '../lib/store';

import { MINUTES_PER_BLOCK, colors as c, fonts as f, radius, useGround } from '../lib/theme';

/**
 * Home-screen web-app mode on iPhone: the blocker runs in Safari, not here, so
 * its status and counts can't be read. Show what RotBlock itself knows instead.
 */
const useLimited = () => {
  const blocker = useBlocker();
  return IS_WEB && !blocker.active && isStandalone();
};

type Tab = 'home' | 'stats' | 'settings';

/** What you might be opening each app for → where to land. */
const INTENTS: Record<AppId, { label: string; path: string }[]> = {
  youtube: [
    { label: 'Search for something', path: '/results?search_query=' },
    { label: 'Subscriptions', path: '/feed/subscriptions' },
    { label: 'Just browsing', path: '/' },
  ],
  instagram: [
    { label: 'Messages', path: '/direct/inbox/' },
    { label: 'Notifications', path: '/accounts/activity/' },
    { label: 'Just browsing', path: '/' },
  ],
  linkedin: [
    { label: 'Messages', path: '/messaging/' },
    { label: 'Jobs', path: '/jobs/' },
    { label: 'Just browsing', path: '/feed/' },
  ],
};

const mins = (blocks: number) => Math.round(blocks * MINUTES_PER_BLOCK);

/**
 * Block counts to show. On iPhone the Safari blocker does the blocking, so its
 * counts (read off the page) are the real ones; the native app counts its own.
 */
function useBlockStats() {
  const { stats } = useStore();
  const blocker = useBlocker();
  if (IS_WEB) {
    const b = blocker.stats;
    const zero = { youtube: 0, instagram: 0, linkedin: 0 };
    if (!b) return { total: 0, today: 0, byApp: zero, todayByApp: zero };
    return { total: b.total, today: b.today, byApp: b.byApp, todayByApp: b.todayByApp };
  }
  return { total: stats.total, today: stats.today, byApp: stats.byApp, todayByApp: stats.todayByApp };
}

export default function Main() {
  const insets = useSafeAreaInsets();
  const { prefs, configFor, recordOpen } = useStore();
  const [tab, setTab] = useState<Tab>('home');
  const [opening, setOpening] = useState<Platform | null>(null);

  const open = (p: Platform) => {
    if (prefs.askIntent) { setOpening(p); return; }
    recordOpen(p.id);
    launchApp(p.id, undefined, configFor(p.id));
  };

  return (
    <Page>
      <ScrollView
        key={tab}
        contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 110 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.wrap, s.top]}>
          <Wordmark />
        </View>
        {tab === 'home' && <HomeTab onOpen={open} />}
        {tab === 'stats' && <View style={s.wrap}><StatsTab /></View>}
        {tab === 'settings' && <View style={s.wrap}><SettingsTab /></View>}
      </ScrollView>

      <TabBar tab={tab} onChange={setTab} bottom={insets.bottom} />
      <PauseSheet key={opening?.id ?? 'none'} platform={opening} onClose={() => setOpening(null)} />
    </Page>
  );
}

/* ═════════════════════════════ HOME ═════════════════════════════ */

function HomeTab({ onOpen }: { onOpen: (p: Platform) => void }) {
  const { apps, prefs, setPref, stats } = useStore();
  const limited = useLimited();
  const bs = useBlockStats();
  const blocker = useBlocker();
  const g = useGround();
  const live = PLATFORM_LIST.filter((p) => apps[p.id].enabled).length;

  return (
    <>
      <View style={s.wrap}>
      {limited ? (
        <Rise delay={60} style={s.hero}>
          <Text style={[s.h2, { color: g.ink }]}>Opened through RotBlock today</Text>
          <View style={s.bigRow}>
            <CountUp value={sum(stats.opensToday)} style={[s.big, { color: g.ink }]} />
            <Text style={[s.bigUnit, { color: g.ink }]}>{sum(stats.opensToday) === 1 ? 'time' : 'times'}</Text>
          </View>
          <Text style={[s.heroSub, { color: g.sub }]}>Blocking happens in Safari. Time saved shows when RotBlock is opened in Safari.</Text>
        </Rise>
      ) : (
      <Rise delay={60} style={s.hero}>
        <Text style={[s.h2, { color: g.ink }]}>Time saved today</Text>
        <View style={s.bigRow}>
          <CountUp value={mins(bs.today)} style={[s.big, { color: g.ink }]} />
          <Text style={[s.bigUnit, { color: g.ink }]}>min</Text>
        </View>
        <Text style={[s.heroSub, { color: g.sub }]}>
          {bs.today} {bs.today === 1 ? 'thing' : 'things'} blocked today · {bs.total} all time
        </Text>
      </Rise>
      )}

      {IS_WEB && !blocker.active && !prefs.setupDone && (
        <Rise delay={100}>
          <Paper style={s.setupCard}>
            <Text style={s.setupTitle}>Finish setting up</Text>
            <Text style={s.setupBody}>Blocking needs a one-time Safari step. Takes about 5 minutes.</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button text="Set up" onPress={() => router.push('/setup')} haptic="medium" />
              <Button text="Hide" line onPress={() => setPref('setupDone', true)} />
            </View>
          </Paper>
        </Rise>
      )}
      {IS_WEB && blocker.outdated && (
        <Rise delay={100}>
          <Paper style={s.setupCard}>
            <Text style={s.setupTitle}>Update the blocker</Text>
            <Text style={s.setupBody}>Yours still blocks feeds, but some LinkedIn ads will show until you update. Installing it again gets you the latest fixes.</Text>
            <View style={{ flexDirection: 'row', marginTop: 14 }}>
              <Button text="Update" onPress={() => router.push('/setup')} haptic="medium" />
            </View>
          </Paper>
        </Rise>
      )}
      </View>

      <Rise delay={120} style={[s.wrap, { marginTop: 26 }]}>
        <Paper tilt={-0.6}>
          <View style={s.sectionHead}>
            <Text style={s.section}>Apps</Text>
            <Text style={s.liveText}>{live} of 3 shielded</Text>
          </View>
          {PLATFORM_LIST.map((p) => (
            <AppRow key={p.id} platform={p} onOpen={() => onOpen(p)} />
          ))}
        </Paper>
      </Rise>

      {LOCK_SUPPORTED && (
        <Rise delay={160} style={[s.wrap, { marginTop: 22 }]}>
          <LockCard />
        </Rise>
      )}
    </>
  );
}

/** Adult-site lock: opens the setup / 24-hour unlock screen. */
function LockCard() {
  const lock = useLock();
  const status = lock.pending ? 'Finish setting it up'
    : !lock.token ? 'Off. Once on, it takes 24 hours to undo.'
      : lock.ticket ? 'Locked, unlock requested' : 'Locked';
  return (
    <Paper tilt={0.5}>
      <View style={s.sectionHead}>
        <Text style={s.section}>Whole phone</Text>
      </View>
      <View style={s.divider}>
        <Press depth={0.99} onPress={() => router.push('/lock')} label={`Block adult sites. ${status}`} style={s.row}>
          <Ionicons name={lock.token ? 'lock-closed' : 'lock-open-outline'} size={26} color={c.ink} />
          <View style={{ flex: 1 }}>
            <Text style={s.rowName}>Block adult sites</Text>
            <Text style={s.rowSub}>{status}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={c.sub} />
        </Press>
      </View>
    </Paper>
  );
}

function AppRow({ platform: p, onOpen }: { platform: Platform; onOpen: () => void }) {
  const { apps } = useStore();
  const bs = useBlockStats();
  const a = apps[p.id];
  const wipe = useState(() => new Animated.Value(0))[0];
  const blocking = a.enabled ? p.rules.filter((r) => a.rules[r.key]).map((r) => r.short) : [];

  const open = () => {
    buzz('medium');
    // Web: open during the tap itself (a delayed window.open gets blocked as a pop-up).
    if (IS_WEB) onOpen();
    Animated.timing(wipe, { toValue: 1, duration: 300, easing: Easing.bezier(0.7, 0, 0.2, 1), useNativeDriver: native }).start(() => {
      if (!IS_WEB) onOpen();
      Animated.timing(wipe, { toValue: 0, duration: 400, delay: 300, useNativeDriver: native }).start();
    });
  };

  return (
    <View style={s.divider}>
      <Press depth={0.99} onPress={open} label={`Open ${p.name}`} haptic="none" style={s.row}>
        <Ionicons name={p.icon} size={26} color={c.ink} />
        <View style={{ flex: 1, paddingRight: 48 }}>
          <Text style={s.rowName}>{p.name}</Text>
          <Text style={s.rowSub} numberOfLines={2}>
            {a.enabled ? (
              <>Blocking <Text style={s.rowStrike}>{blocking.join(', ') || 'nothing'}</Text></>
            ) : (
              'Shield paused — opens unfiltered'
            )}
          </Text>
          <Text style={s.rowMeta}>
            {bs.byApp[p.id]} blocked · {activeRuleCount(a)} filters
          </Text>
        </View>
        <Animated.View pointerEvents="none" style={[s.rowWipe, { transform: [{ scaleX: wipe }] }]} />
      </Press>
      {/* sibling of the row, not nested, so it isn't a button inside a button */}
      <View style={s.rowGear}>
        <Press onPress={() => router.push(`/rules/${p.id}`)} label={`${p.name} filters`} depth={0.88} hitSlop={6} style={s.gear}>
          <Ionicons name="options-outline" size={22} color={c.ink} />
        </Press>
      </View>
    </View>
  );
}

/* ═════════════════════════════ STATS ═════════════════════════════ */

function StatsTab() {
  const stats = useBlockStats();
  const limited = useLimited();
  const g = useGround();
  const [range, setRange] = useState<'today' | 'all'>('today');
  const byApp = range === 'today' ? stats.todayByApp : stats.byApp;
  const total = range === 'today' ? stats.today : stats.total;
  const max = Math.max(1, ...PLATFORM_LIST.map((p) => byApp[p.id]));

  return (
    <>
      <Rise delay={40} style={{ marginTop: 16 }}>
        <Text style={[s.h1, { color: g.ink }]}>Stats</Text>
        <Segmented value={range} onChange={setRange} options={[{ value: 'today', label: 'Today' }, { value: 'all', label: 'All time' }]} />
        {limited && <Text style={[s.note, { color: g.sub }]}>These counts come from the blocker in Safari. Open rotblock.vercel.app in Safari to see them.</Text>}
      </Rise>

      <Rise delay={120} key={range} style={{ marginTop: 24 }}>
        <Text style={[s.h2, { color: g.ink }]}>Time saved</Text>
        <View style={s.bigRow}>
          <CountUp value={mins(total)} style={[s.big, { color: g.ink }]} />
          <Text style={[s.bigUnit, { color: g.ink }]}>min</Text>
        </View>
        <Text style={[s.heroSub, { color: g.sub }]}>{total} {total === 1 ? 'thing' : 'things'} blocked</Text>
      </Rise>

      <Rise delay={160} style={{ marginTop: 24 }}>
        <Paper style={s.card}>
        {PLATFORM_LIST.map((p, i) => (
          <View key={p.id} style={[s.statRow, i > 0 && s.divider]}>
            <View style={s.statHead}>
              <Ionicons name={p.icon} size={18} color={c.ink} />
              <Text style={s.statName}>{p.name}</Text>
              <Text style={s.statNum}>{byApp[p.id]}</Text>
              <Text style={s.statMin}>{mins(byApp[p.id])} min</Text>
            </View>
            <Bar ratio={byApp[p.id] / max} />
          </View>
        ))}
        </Paper>
      </Rise>

      {total === 0 && (
        <Rise delay={260}>
          <Text style={[s.note, { color: g.sub }]}>Nothing blocked {range === 'today' ? 'yet today' : 'yet'}. Open an app from Home and this fills up.</Text>
        </Rise>
      )}
      <Rise delay={300}>
        <Text style={[s.note, { color: g.sub }]}>Time saved is an estimate: about {MINUTES_PER_BLOCK} minutes of scrolling per thing blocked.</Text>
      </Rise>
    </>
  );
}

function Bar({ ratio }: { ratio: number }) {
  const v = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(v, { toValue: ratio, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [ratio, v]);
  return (
    <View style={s.barTrack}>
      <Animated.View style={[s.barFill, { width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  const g = useGround();
  const [w, setW] = useState(0);
  const idx = options.findIndex((o) => o.value === value);
  const x = useState(() => new Animated.Value(idx))[0];
  useEffect(() => {
    Animated.spring(x, { toValue: idx, useNativeDriver: false, speed: 18, bounciness: 0 }).start();
  }, [idx, x]);
  const segW = w ? (w - 3) / options.length : 0;
  return (
    <View style={[s.seg, { borderColor: g.edge }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {segW > 0 && <Animated.View style={[s.segThumb, { backgroundColor: g.ink, width: segW, transform: [{ translateX: Animated.multiply(x, segW) }] }]} />}
      {options.map((o) => (
        <Pressable key={o.value} style={s.segItem} onPress={() => { buzz('select'); onChange(o.value); }} accessibilityRole="button">
          <Text style={[s.segText, { color: o.value === value ? g.bg : g.ink }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/* ═════════════════════════════ SETTINGS ═════════════════════════════ */

function SettingsTab() {
  const { apps, setEnabled, prefs, setPref, resetStats } = useStore();
  const blocker = useBlocker();
  const g = useGround();

  const confirmReset = () => {
    const msg = 'This clears all your counts. Your filters stay as they are.';
    if (RNPlatform.OS === 'web') {
      if (window.confirm(`Reset stats?\n\n${msg}`)) resetStats();
      return;
    }
    Alert.alert('Reset stats?', msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => { buzz('heavy'); resetStats(); } },
    ]);
  };

  return (
    <>
      <Rise delay={40} style={{ marginTop: 16 }}>
        <Text style={[s.h1, { color: g.ink }]}>Settings</Text>
      </Rise>

      <Rise delay={100}>
        <Text style={[s.groupLabel, { color: g.ink }]}>Shields</Text>
        <Paper style={s.card}>
          {PLATFORM_LIST.map((p, i) => (
            <View key={p.id} style={[s.setRow, i > 0 && s.divider]}>
              <Press onPress={() => router.push(`/rules/${p.id}`)} label={`${p.name} filters`} depth={0.98} haptic="light" outerStyle={{ flex: 1 }} style={s.setMain}>
                <Ionicons name={p.icon} size={20} color={c.ink} />
                <View style={{ flex: 1 }}>
                  <Text style={s.setTitle}>{p.name}</Text>
                  <Text style={s.setSub}>{apps[p.id].enabled ? `${activeRuleCount(apps[p.id])} filters on` : 'Paused'}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.sub} />
              </Press>
              <Toggle value={apps[p.id].enabled} onChange={(v) => setEnabled(p.id, v)} />
            </View>
          ))}
        </Paper>
      </Rise>

      {IS_WEB && (
        <Rise delay={130}>
          <Text style={[s.groupLabel, { color: g.ink }]}>Safari blocker</Text>
          <Paper style={s.card}>
          <Press onPress={() => router.push('/setup')} label='Set up blocking' depth={0.98} style={s.setRow}>
            <Ionicons name={blocker.active ? 'shield-checkmark' : 'shield-outline'} size={20} color={c.ink} />
            <View style={{ flex: 1 }}>
              <Text style={s.setTitle}>{blocker.outdated ? 'Blocker: update ready' : blocker.active ? 'Blocker: active ✓' : isStandalone() ? 'Blocker runs in Safari' : 'Blocker: not detected'}</Text>
              <Text style={s.setSub}>{blocker.outdated ? 'Tap, then do step 3 again to get the latest fixes.' : blocker.active ? `Version ${blocker.version} · tap for setup steps` : isStandalone() ? 'Its status can’t be read from the home-screen app. To check it, open rotblock.vercel.app in Safari.' : 'Tap to set it up (one time, about 5 minutes)'}</Text>
            </View>
            <Ionicons name='chevron-forward' size={18} color={c.sub} />
          </Press>
          </Paper>
        </Rise>
      )}

      <Rise delay={160}>
        <Text style={[s.groupLabel, { color: g.ink }]}>Opening apps</Text>
        <Paper style={s.card}>
          <View style={s.setRow}>
            <View style={{ flex: 1, paddingRight: 14 }}>
              <Text style={s.setTitle}>Ask what I&apos;m here for</Text>
              <Text style={s.setSub}>Pick Messages, Search and so on before an app opens.</Text>
            </View>
            <Toggle value={prefs.askIntent} onChange={(v) => setPref('askIntent', v)} />
          </View>
        </Paper>
      </Rise>

      <Rise delay={220}>
        <Text style={[s.groupLabel, { color: g.ink }]}>Data</Text>
        <Paper style={s.card}>
        <Press onPress={confirmReset} label="Reset stats" depth={0.98} style={s.setRow}>
          <Text style={[s.setTitle, { flex: 1 }]}>Reset stats</Text>
          <Ionicons name="refresh" size={20} color={c.ink} />
        </Press>
        </Paper>
      </Rise>

      <Rise delay={280}>
        <Text style={[s.groupLabel, { color: g.ink }]}>How it works</Text>
        <Text style={[s.about, { color: g.sub }]}>
          {IS_WEB
            ? 'RotBlock opens YouTube, Instagram and LinkedIn in Safari, where the RotBlock blocker hides Shorts, Reels and feeds. Delete the real apps so links can\x27t jump into them.'
            : "RotBlock opens the web versions of YouTube, Instagram and LinkedIn and filters them as they load. It can't change the real apps installed on your phone — so move those off your home screen and open them from here instead."}
        </Text>
      </Rise>
    </>
  );
}

/* ═════════════════════════════ PAUSE SHEET ═════════════════════════════ */

function PauseSheet({ platform: p, onClose }: { platform: Platform | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { configFor, recordOpen, recordBackout } = useStore();
  const slide = useState(() => new Animated.Value(0))[0];
  const [intent, setIntent] = useState(0);

  useEffect(() => {
    if (!p) return;
    slide.setValue(0);
    Animated.spring(slide, { toValue: 1, useNativeDriver: native, speed: 16, bounciness: 0 }).start();
  }, [p, slide]);

  if (!p) return null;
  const intents = INTENTS[p.id];

  const go = () => {
    const path = intents[intent].path;
    recordOpen(p.id);
    onClose();
    launchApp(p.id, path, configFor(p.id));
  };

  const backOut = () => {
    recordBackout(p.id);
    buzz('light');
    onClose();
  };

  return (
    <Modal transparent visible animationType="none" onRequestClose={backOut}>
      <Animated.View style={[s.backdrop, { opacity: slide }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={backOut} accessibilityLabel="Never mind" />
      </Animated.View>
      <Animated.View
        style={[s.sheet, { paddingBottom: insets.bottom + 20, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [500, 0] }) }] }]}
      >
        <Grain />
        <Text style={s.label}>Opening {p.name}</Text>
        <Text style={s.sheetTitle}>What are you here for?</Text>

        <View style={{ marginTop: 14 }}>
          {intents.map((it, i) => (
            <Press key={it.label} onPress={() => setIntent(i)} depth={0.97} style={[s.intent, i > 0 && s.divider]}>
              <Text style={[s.intentText, intent === i && { color: c.ink }]}>{it.label}</Text>
              <View style={[s.radio, intent === i && s.radioOn]}>{intent === i && <View style={s.radioDot} />}</View>
            </Press>
          ))}
        </View>

        <Button text={`Open ${p.name}`} icon="arrow-forward" onPress={go} haptic="medium" style={{ marginTop: 14 }} />

        <Pressable onPress={backOut} style={s.nevermind} accessibilityRole="button">
          <Text style={s.nevermindText}>Never mind</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

/* ═════════════════════════════ TAB BAR ═════════════════════════════ */

const TABS: { id: Tab; icon: keyof typeof Ionicons.glyphMap; iconOn: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { id: 'home', icon: 'home-outline', iconOn: 'home', label: 'Home' },
  { id: 'stats', icon: 'stats-chart-outline', iconOn: 'stats-chart', label: 'Stats' },
  { id: 'settings', icon: 'settings-outline', iconOn: 'settings', label: 'Settings' },
];

function TabBar({ tab, onChange, bottom }: { tab: Tab; onChange: (t: Tab) => void; bottom: number }) {
  const g = useGround();
  const [w, setW] = useState(0);
  const idx = TABS.findIndex((t) => t.id === tab);
  const x = useState(() => new Animated.Value(idx))[0];
  useEffect(() => {
    Animated.spring(x, { toValue: idx, useNativeDriver: false, speed: 18, bounciness: 0 }).start();
  }, [idx, x]);
  const tabW = w / TABS.length;

  return (
    <View style={[s.tabs, { backgroundColor: g.bg, borderTopColor: g.line }, { paddingBottom: Math.max(bottom, 10) }]}>
      <View style={s.tabsInner} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Animated.View style={[s.tabIndicator, { backgroundColor: g.ink }, { left: Animated.add(Animated.multiply(x, tabW), tabW / 2 - 12) }]} />
        )}
        {TABS.map((t) => {
          const on = t.id === tab;
          return (
            <Press key={t.id} onPress={() => onChange(t.id)} label={t.label} depth={0.9} outerStyle={{ flex: 1 }} style={s.tab}>
              <Ionicons name={on ? t.iconOn : t.icon} size={21} color={on ? g.ink : g.sub} />
              <Text style={[s.tabText, { color: on ? g.ink : g.sub }]}>{t.label}</Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

/* ═════════════════════════════ STYLES ═════════════════════════════ */

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { height: 36, justifyContent: 'center' },
  hero: { marginTop: 18 },

  h1: { fontFamily: f.display, fontSize: 42, lineHeight: 50, marginBottom: 14 },
  h2: { fontFamily: f.display, fontSize: 34, lineHeight: 40 },
  label: { fontFamily: f.regular, fontSize: 16, color: c.sub },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 2 },
  big: { fontFamily: f.typedBold, fontSize: 76, lineHeight: 84, letterSpacing: -3 },
  bigUnit: { fontFamily: f.typed, fontSize: 28 },
  heroSub: { fontFamily: f.regular, fontSize: 16, lineHeight: 23 },

  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 10 },
  section: { fontFamily: f.display, fontSize: 28, lineHeight: 34, color: c.ink },
  liveText: { fontFamily: f.typed, fontSize: 15, color: c.sub },

  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 18, overflow: 'hidden' },
  rowName: { fontFamily: f.semibold, fontSize: 18, lineHeight: 23, color: c.ink },
  rowSub: { fontFamily: f.regular, fontSize: 15, lineHeight: 20, color: c.sub, marginTop: 1 },
  rowStrike: { textDecorationLine: 'line-through', color: c.ink, fontFamily: f.medium },
  rowMeta: { fontFamily: f.typed, fontSize: 14, lineHeight: 19, color: c.sub, marginTop: 3 },
  rowWipe: { ...fill, backgroundColor: c.ink, transformOrigin: 'left' },
  rowGear: { position: 'absolute', right: 10, top: 0, bottom: 0, justifyContent: 'center' },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  card: { paddingHorizontal: 18 },
  divider: { borderTopWidth: 1, borderTopColor: c.line },
  setupCard: { marginTop: 18, padding: 18 },
  setupTitle: { fontFamily: f.display, fontSize: 25, lineHeight: 31, color: c.ink },
  setupBody: { fontFamily: f.regular, fontSize: 15, lineHeight: 21, color: c.sub, marginTop: 2 },
  note: { fontFamily: f.regular, fontSize: 14, lineHeight: 20, marginTop: 16 },

  statRow: { paddingVertical: 16, gap: 10 },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statName: { flex: 1, fontFamily: f.semibold, fontSize: 17, color: c.ink },
  statNum: { fontFamily: f.typedBold, fontSize: 18, color: c.ink },
  statMin: { fontFamily: f.typed, fontSize: 15, color: c.sub, minWidth: 62, textAlign: 'right' },
  barTrack: { height: 7, borderBottomWidth: 1, borderBottomColor: c.edge },
  barFill: { height: 6, backgroundColor: c.ink },

  seg: { flexDirection: 'row', borderRadius: radius, borderWidth: 1.5, alignSelf: 'flex-start', minWidth: 230 },
  segThumb: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  segItem: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  segText: { fontFamily: f.semibold, fontSize: 15 },

  groupLabel: { fontFamily: f.display, fontSize: 24, lineHeight: 30, marginTop: 26, marginBottom: 8 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  setMain: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  setTitle: { fontFamily: f.semibold, fontSize: 17, color: c.ink },
  setSub: { fontFamily: f.regular, fontSize: 15, lineHeight: 20, color: c.sub, marginTop: 1 },
  about: { fontFamily: f.regular, fontSize: 16, lineHeight: 24 },

  backdrop: { ...fill, backgroundColor: 'rgba(28,19,13,0.6)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.card, borderTopLeftRadius: radius, borderTopRightRadius: radius, paddingHorizontal: 20, paddingTop: 22, maxWidth: 560, width: '100%', alignSelf: 'center' },
  sheetTitle: { fontFamily: f.display, fontSize: 32, lineHeight: 38, color: c.ink, marginTop: 2 },
  intent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 54 },
  intentText: { fontFamily: f.medium, fontSize: 17, color: c.sub },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: c.edge, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: c.ink, backgroundColor: c.ink },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.amber },
  nevermind: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, marginTop: 6 },
  nevermindText: { fontFamily: f.medium, fontSize: 16, color: c.sub },

  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 6, borderTopWidth: 1 },
  tabsInner: { flexDirection: 'row', width: '100%', maxWidth: 560, alignSelf: 'center' },
  tab: { alignItems: 'center', gap: 2, paddingVertical: 5 },
  tabText: { fontFamily: f.medium, fontSize: 13 },
  tabIndicator: { position: 'absolute', top: -7, width: 24, height: 2 },
});
