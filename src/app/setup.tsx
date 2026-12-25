import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Page, Paper, Press, Rise } from '../components/ui';
import { useBlocker } from '../lib/blocker';
import { isStandalone, openInSafari } from '../lib/launch';
import { useStore } from '../lib/store';
import { colors as c, fonts as f, radius, useGround } from '../lib/theme';

const APP_STORE = 'https://apps.apple.com/app/userscripts/id1463298887';

const origin = () => (typeof window !== 'undefined' ? window.location.origin : '');
/** Served as a download (see public/vercel.json) so Safari saves it instead of showing code. */
const downloadUrl = () => `${origin()}/download/rotblock.user.js`;
/** Plain copy, for the Safari-menu install method. */
const viewUrl = () => `${origin()}/rotblock.user.js`;


type Step = { title: string; lines: string[]; action?: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void } };

const STEPS: Step[] = [
  {
    title: 'Get Userscripts (free)',
    lines: ['It’s the app that lets Stillwane block things in Safari. Open it once after installing.'],
    action: { label: 'Open App Store', icon: 'download-outline', onPress: () => Linking.openURL(APP_STORE) },
  },
  {
    title: 'Switch it on in Safari',
    lines: [
      'Open Settings → Apps → Safari → Extensions → Userscripts.',
      'Turn it on, and set All Websites to Allow.',
    ],
  },
  {
    title: 'Install the blocker',
    lines: [
      'Tap below. Safari shows a page of code — that’s normal.',
      'Tap the puzzle piece (bottom-left) → Userscripts → Install.',
      'Or type stillwane.vercel.app/install in Safari.',
      'Had RotBlock before? Delete its old script in the Userscripts app, so two blockers don’t run at once.',
    ],
    action: { label: 'Open blocker', icon: 'arrow-forward', onPress: () => openInSafari(viewUrl()) },
  },
  {
    title: 'Delete the real apps',
    lines: ['Remove YouTube, Instagram and LinkedIn so links can’t jump into them. Open them from Stillwane instead.'],
  },
];

export default function Setup() {
  const insets = useSafeAreaInsets();
  const g = useGround();
  const { setPref } = useStore();
  const [showAlt, setShowAlt] = useState(false);
  const blocker = useBlocker();

  const done = () => {
    setPref('setupDone', true);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Page>
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 40 }}>
      <View style={s.wrap}>
        <View style={s.top}>
          <Text style={[s.title, { color: g.ink }]}>Set up blocking</Text>
          <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} label="Close" depth={0.9} hitSlop={6} outerStyle={{ marginRight: -10 }} style={s.close}>
            <Ionicons name="close" size={24} color={g.ink} />
          </Press>
        </View>

        <Text style={[s.sub, { color: g.sub }]}>Four quick steps, one time. Do them in order.</Text>

        <View style={[s.status, { borderColor: g.edge }, blocker.active && { borderColor: g.ink, backgroundColor: g.ink }]}>
          <Ionicons name={blocker.active ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={blocker.active ? g.bg : g.sub} />
          <Text style={[s.statusText, { color: blocker.active ? g.bg : g.ink }]}>
            {blocker.outdated ? 'Blocker works, but there’s a newer version. Do step 3 again to update it.' : blocker.active ? `Blocker active (v${blocker.version}) — you’re set` : isStandalone() ? 'To check the blocker, open stillwane.vercel.app in Safari' : 'Blocker not detected yet'}
          </Text>
        </View>

        <Rise delay={60}>
        <Paper style={s.card}>
        {STEPS.map((step, i) => (
          <View key={step.title} style={[s.step, i > 0 && s.divider]}>
            <Text style={s.num}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.stepTitle}>{step.title}</Text>
              {step.lines.map((line) => (
                <Text key={line} style={s.stepBody}>{line}</Text>
              ))}
              {step.action && (
                <Button text={step.action.label} icon={step.action.icon} onPress={step.action.onPress} haptic="medium" style={s.btn} />
              )}
            </View>
          </View>
        ))}
        </Paper>
        </Rise>

        <Rise delay={140}>
          <Button text="I'm done" onPress={done} ground haptic="medium" style={{ marginTop: 22 }} />
          <Text style={[s.note, { color: g.sub }]}>Check it worked: open YouTube from Stillwane. If the home feed is replaced by “What did you come here for?”, you’re set.</Text>
          <Text style={[s.note, { color: g.sub }]}>Keep getting signed out? Make sure Safari isn’t on a Private tab (dark address bar), and sign in once in Safari itself — not in a pop-up with a “Done” button. Safari remembers it after that.</Text>

          <Press onPress={() => setShowAlt((v) => !v)} label="No Install button?" depth={0.98} style={s.altToggle}>
            <Text style={[s.altToggleText, { color: g.ink }]}>No Install button?</Text>
            <Ionicons name={showAlt ? 'chevron-up' : 'chevron-down'} size={16} color={g.ink} />
          </Press>
          {showAlt && (
            <Paper style={s.alt}>
              <Text style={s.stepBody}>1. In the Userscripts app, tap “Set Userscripts Directory” and pick iCloud Drive → Downloads.</Text>
              <Text style={s.stepBody}>2. Tap the button below, then tap Download.</Text>
              <Button text="Download blocker" line onPress={() => openInSafari(downloadUrl())} style={s.btn} />
            </Paper>
          )}
        </Rise>
      </View>
    </ScrollView>
    </Page>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: f.display, fontSize: 38, lineHeight: 46, flexShrink: 1 },
  sub: { fontFamily: f.regular, fontSize: 16, lineHeight: 23, marginTop: 4, marginBottom: 16 },
  card: { paddingHorizontal: 18 },
  step: { flexDirection: 'row', gap: 14, paddingVertical: 18 },
  divider: { borderTopWidth: 1, borderTopColor: c.line },
  num: { width: 20, fontFamily: f.typedBold, fontSize: 21, lineHeight: 26, color: c.ink },
  stepTitle: { fontFamily: f.semibold, fontSize: 18, lineHeight: 24, color: c.ink, marginBottom: 4 },
  stepBody: { fontFamily: f.regular, fontSize: 16, lineHeight: 23, color: c.sub },
  btn: { alignSelf: 'flex-start', marginTop: 14 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius, borderWidth: 1.5, marginBottom: 18 },
  statusText: { fontFamily: f.medium, fontSize: 15, lineHeight: 21, flex: 1 },
  note: { fontFamily: f.regular, fontSize: 14, lineHeight: 20, marginTop: 14 },
  altToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 12, minHeight: 44 },
  altToggleText: { fontFamily: f.semibold, fontSize: 15 },
  alt: { marginTop: 4, padding: 18, gap: 6 },
});
