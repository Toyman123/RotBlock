import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentType, type Ref } from 'react';
import { Animated, BackHandler, Platform as RNPlatform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RNWebView, { type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { Page, Press } from '../../components/ui';
import { buildInjection, buildUpdate } from '../../lib/engine';
import { PLATFORMS, type AppId } from '../../lib/platforms';
import { activeRuleCount, useStore } from '../../lib/store';
import { colors as c, fonts as f, radius, useGround } from '../../lib/theme';

type WebViewHandle = { goBack: () => void; injectJavaScript: (js: string) => void; reload: () => void };
// The package types it as a plain FunctionComponent, but it forwards a ref with these methods.
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

// Present as a normal mobile browser. The default WebView UA contains "wv",
// which some sites (notably Google sign-in) refuse.
const UA = RNPlatform.select({
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
});


export default function Browse() {
  const { id, path } = useLocalSearchParams<{ id: AppId; path?: string }>();
  const p = PLATFORMS[id];
  const insets = useSafeAreaInsets();
  const g = useGround();
  const { apps, configFor, recordBlock } = useStore();
  const web = useRef<WebViewHandle>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const [loading, setLoading] = useState(true);
  const toast = useState(() => new Animated.Value(0))[0];
  const [toastText, setToastText] = useState('');

  const cfg = p ? configFor(p.id) : null;
  // The first injection is frozen; later rule changes are pushed live.
  const [initialScript] = useState(() => (cfg ? buildInjection(cfg) : ''));

  const cfgKey = cfg ? JSON.stringify(cfg) : '';
  useEffect(() => {
    if (cfg) web.current?.injectJavaScript(buildUpdate(cfg));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfgKey]);

  useEffect(() => {
    if (RNPlatform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack) { web.current?.goBack(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack]);

  if (!p || !cfg) return null;
  const a = apps[p.id];

  const flash = (text: string) => {
    setToastText(text);
    toast.setValue(0);
    Animated.sequence([
      Animated.spring(toast, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 8 }),
      Animated.delay(1400),
      Animated.timing(toast, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start();
  };

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.type === 'blocked') {
        recordBlock(p.id);
        flash(`${m.rule} blocked`);
      }
    } catch {}
  };

  return (
    <Page style={{ paddingTop: insets.top }}>
      {/* Toolbar */}
      <View style={[s.bar, { borderBottomColor: g.line }]}>
        <Press onPress={() => (canGoBack ? web.current?.goBack() : router.back())} label="Back" depth={0.9} hitSlop={6} style={s.btn}>
          <Ionicons name="chevron-back" size={24} color={g.ink} />
        </Press>
        <View style={s.title}>
          <Ionicons name={p.icon} size={18} color={g.ink} />
          <Text style={[s.titleText, { color: g.ink }]}>{p.name}</Text>
        </View>
        <Press onPress={() => router.push(`/rules/${p.id}`)} label="Filters" depth={0.92} style={[s.shield, { borderColor: g.ink }, a.enabled ? { backgroundColor: g.ink } : { borderColor: g.edge }]}>
          <Ionicons name={a.enabled ? 'shield-checkmark' : 'shield-outline'} size={15} color={a.enabled ? g.bg : g.ink} />
          <Text style={[s.shieldText, { color: a.enabled ? g.bg : g.ink }]}>{a.enabled ? `${activeRuleCount(a)} on` : 'Off'}</Text>
        </Press>
        <Press onPress={() => router.back()} label="Back to Stillwane" depth={0.9} hitSlop={6} style={s.btn}>
          <Ionicons name="close" size={24} color={g.ink} />
        </Press>
      </View>

      <Animated.View style={[s.progress, { backgroundColor: g.ink }, { opacity: loading ? 1 : 0, transform: [{ scaleX: progress }] }]} />

      {RNPlatform.OS === 'web' ? (
        <View style={s.webNote}>
          <Ionicons name="phone-portrait-outline" size={32} color={g.ink} />
          <Text style={[s.webNoteTitle, { color: g.ink }]}>Open Stillwane on your phone</Text>
          <Text style={[s.webNoteSub, { color: g.sub }]}>The filtered {p.name} browser runs inside the mobile app (Expo Go or a build). This web preview is for the UI only.</Text>
        </View>
      ) : (
        <WebView
          ref={web}
          source={{ uri: path ? p.url.replace(/\/$/, '') + path : p.url }}
          style={{ flex: 1, backgroundColor: g.bg }}
          userAgent={UA}
          injectedJavaScriptBeforeContentLoaded={initialScript}
          injectedJavaScript={initialScript}
          onMessage={onMessage}
          onNavigationStateChange={(n) => setCanGoBack(n.canGoBack)}
          onLoadStart={() => { setLoading(true); progress.setValue(0.1); }}
          onLoadProgress={({ nativeEvent }) => Animated.timing(progress, { toValue: nativeEvent.progress, duration: 150, useNativeDriver: true }).start()}
          onLoadEnd={() => setLoading(false)}
          // Keep links inside Stillwane — never hand off to the real (unfiltered) app.
          onShouldStartLoadWithRequest={(req) => /^(https?|about|blob|data):/.test(req.url)}
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          domStorageEnabled
          pullToRefreshEnabled
          decelerationRate="normal"
        />
      )}

      {/* Block toast */}
      <Animated.View
        pointerEvents="none"
        style={[
          s.toast,
          { bottom: insets.bottom + 24, opacity: toast, transform: [{ translateY: toast.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }, { scale: toast.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] },
        ]}
      >
        <Ionicons name="close-circle" size={16} color={c.amber} />
        <Text style={s.toastText}>{toastText}</Text>
      </Animated.View>
    </Page>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: 1 },
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleText: { fontFamily: f.display, fontSize: 22, lineHeight: 28 },
  shield: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: radius, borderWidth: 1.5 },
  shieldText: { fontFamily: f.semibold, fontSize: 14 },
  progress: { height: 2, transformOrigin: 'left' },
  webNote: { flex: 1, justifyContent: 'center', padding: 28, gap: 12, maxWidth: 520, width: '100%', alignSelf: 'center' },
  webNoteTitle: { fontFamily: f.display, fontSize: 34, lineHeight: 40 },
  webNoteSub: { fontFamily: f.regular, fontSize: 16, lineHeight: 24 },
  toast: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.ink, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius, borderWidth: 1, borderColor: c.sub },
  toastText: { color: c.onInk, fontFamily: f.medium, fontSize: 15 },
});
