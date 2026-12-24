import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Page, Paper, PhotoBand, Press, Rise, Toggle } from '../../components/ui';
import { PLATFORMS, type AppId } from '../../lib/platforms';
import { useStore } from '../../lib/store';
import { MINUTES_PER_BLOCK, colors as c, fonts as f, useGround } from '../../lib/theme';


export default function Rules() {
  const { id } = useLocalSearchParams<{ id: AppId }>();
  const p = PLATFORMS[id];
  const insets = useSafeAreaInsets();
  const g = useGround();
  const { apps, setRule, setEnabled, stats } = useStore();
  if (!p) return null;
  const a = apps[p.id];

  return (
    <Page>
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 40 }}>
      <View style={s.wrap}>
        <View style={s.top}>
          <View style={s.name}>
            <Ionicons name={p.icon} size={30} color={g.ink} />
            <Text style={[s.title, { color: g.ink }]}>{p.name}</Text>
          </View>
          <Press onPress={() => router.back()} label="Close" depth={0.9} hitSlop={6} outerStyle={{ marginRight: -10 }} style={s.close}>
            <Ionicons name="close" size={24} color={g.ink} />
          </Press>
        </View>
        <Text style={[s.sub, { color: g.sub }]}>
          {stats.byApp[p.id]} blocked · ~{Math.round(stats.byApp[p.id] * MINUTES_PER_BLOCK)} min saved
        </Text>
      </View>

      <PhotoBand focusY={0.16} style={s.band}>
        <Rise delay={60} style={s.wrap}>
          <Paper tilt={-0.8} style={[s.card, s.row]}>
          <View style={{ flex: 1, paddingRight: 14 }}>
            <Text style={s.rowTitle}>{a.enabled ? 'Shield on' : 'Shield paused'}</Text>
            <Text style={s.rowSub}>{a.enabled ? 'Your filters are active.' : `${p.name} opens unfiltered.`}</Text>
          </View>
          <Toggle value={a.enabled} onChange={(v) => setEnabled(p.id, v)} />
          </Paper>
        </Rise>
      </PhotoBand>

      <View style={s.wrap}>
        <Rise delay={100}>
          <Text style={[s.groupLabel, { color: g.ink }]}>What gets blocked</Text>
        </Rise>
        <Rise delay={140}>
          <Paper tilt={0.5} style={s.card}>
          <View style={!a.enabled && { opacity: 0.45 }} pointerEvents={a.enabled ? 'auto' : 'none'}>
            {p.rules.map((r, i) => (
              <View key={r.key} style={[s.row, i > 0 && s.divider]}>
                <View style={{ flex: 1, paddingRight: 14 }}>
                  <Text style={s.rowTitle}>{r.label}</Text>
                  <Text style={s.rowSub}>{r.description}</Text>
                </View>
                <Toggle value={!!a.rules[r.key]} onChange={(v) => setRule(p.id, r.key, v)} />
              </View>
            ))}
          </View>
          </Paper>
        </Rise>

        <Rise delay={200}>
          <Text style={[s.note, { color: g.sub }]}>Changes apply instantly, even if {p.name} is already open.</Text>
          <Button text="Done" onPress={() => router.back()} ground haptic="medium" style={{ marginTop: 20 }} />
        </Rise>
      </View>
    </ScrollView>
    </Page>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: f.display, fontSize: 40, lineHeight: 48 },
  sub: { fontFamily: f.typed, fontSize: 15, lineHeight: 21, marginTop: 4 },
  band: { marginTop: 20, paddingVertical: 28 },
  card: { paddingHorizontal: 18, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: c.line },
  rowTitle: { fontFamily: f.semibold, fontSize: 17, color: c.ink },
  rowSub: { fontFamily: f.regular, fontSize: 15, lineHeight: 20, color: c.sub, marginTop: 2 },
  groupLabel: { fontFamily: f.display, fontSize: 26, lineHeight: 32, marginTop: 26, marginBottom: 12 },
  note: { fontFamily: f.regular, fontSize: 14, lineHeight: 20, marginTop: 20 },
});
