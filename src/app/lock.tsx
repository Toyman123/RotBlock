import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, Share, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button as PaperButton, Page, Paper, Press, Rise } from '../components/ui';
import { IS_WEB, openInSafari } from '../lib/launch';
import {
  SITE, backupLink, cancelRequest, cancelSetup, clearLock, finishSetup, requestCode, restore, reveal, startSetup, tokenFrom, useLock,
  type LockState, type RevealReply,
} from '../lib/lock';
import { colors as c, fonts as f, radius, useGround } from '../lib/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
/** Read once, before the router can tidy the address. */
const linkToken = () => (IS_WEB && typeof window !== 'undefined' ? tokenFrom(window.location.hash) : null);

export default function LockScreen() {
  const insets = useSafeAreaInsets();
  const g = useGround();
  const lock = useLock();
  const [fromLink] = useState(linkToken);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (job: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await job(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    setBusy(false);
  };

  useEffect(() => {
    if (!fromLink) return;
    restore(fromLink).catch((e: Error) => setError(e.message));
  }, [fromLink]);

  return (
    <Page>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 40 }}>
      <View style={s.wrap}>
        <View style={s.top}>
          <Press onPress={close} label="Close" depth={0.9} hitSlop={6} style={s.close}>
            <Ionicons name="close" size={24} color={g.ink} />
          </Press>
        </View>
        {!!error && <Text accessibilityRole="alert" style={[s.error, { color: g.ink, borderColor: g.ink }]}>{error}</Text>}
        {lock.ready && (
          lock.pending ? <Setup pending={lock.pending} relock={!!lock.token} run={run} />
            : lock.token ? <Locked token={lock.token} ticket={lock.ticket} run={run} busy={busy} />
              : <Intro run={run} busy={busy} />
        )}
      </View>
    </ScrollView>
    </Page>
  );
}

type Run = (job: () => Promise<unknown>) => void;

/* ───────────────────────── Not set up ───────────────────────── */

function Intro({ run, busy }: { run: Run; busy: boolean }) {
  const [link, setLink] = useState('');
  const [showLink, setShowLink] = useState(false);
  return (
    <Rise>
      <Ground style={s.title}>Block adult sites</Ground>
      <Ground soft style={s.sub}>
        Turns on your iPhone’s own adult-site filter, then locks it with a passcode only RotBlock keeps. To switch it off, you ask for the passcode and wait 24 hours.
      </Ground>
      <Paper style={s.card}>
        <Fact icon="globe-outline" text="Covers websites in Safari and other browsers on this iPhone." />
        <Fact icon="alert-circle-outline" text="It can’t see inside apps like X, Reddit or Telegram. Delete those if they’re a problem." />
        <Fact icon="time-outline" text="Changing your phone’s clock won’t skip the wait." />
      </Paper>
      <Button label={busy ? 'One moment…' : 'Set it up'} onPress={() => run(startSetup)} />
      <Ground soft style={s.note}>iPhone and iPad only. Takes about 5 minutes. If you already have a Screen Time passcode, you’ll need it.</Ground>
      <Quiet label="I have a backup link" onPress={() => setShowLink((v) => !v)} />
      {showLink && (
        <View style={{ gap: 10 }}>
          <TextInput
            value={link} onChangeText={setLink} placeholder="Paste your backup link" placeholderTextColor={c.sub}
            accessibilityLabel="Backup link" autoCapitalize="none" autoCorrect={false} style={s.input}
          />
          <Button ghost label="Restore lock" onPress={() => run(async () => {
            const t = tokenFrom(link);
            if (!t) throw new Error('That doesn’t look like a RotBlock backup link.');
            await restore(t);
          })} />
        </View>
      )}
    </Rise>
  );
}

function Fact({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={s.fact}>
      <Ionicons name={icon} size={19} color={c.ink} />
      <Text style={[s.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

/* ───────────────────────── Setup ───────────────────────── */

function Setup({ pending, relock, run }: { pending: NonNullable<LockState['pending']>; relock: boolean; run: Run }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [works, setWorks] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const link = backupLink(pending.token);

  const saveLink = () => run(async () => {
    const message = `RotBlock backup link. Keep this: ${link}`;
    if (!IS_WEB) {
      const r = await Share.share({ message });
      if (r.action !== Share.dismissedAction) setSaved(true);
      return;
    }
    try { await navigator.clipboard.writeText(message); } catch { throw new Error('Couldn’t copy. Press and hold the link below to copy it.'); }
    setCopied(true);
  });

  return (
    <>
      <Rise>
        <Ground style={s.title}>Set up the lock</Ground>
        <Ground soft style={s.sub}>Do these in order. You can switch to Settings and back; RotBlock keeps your place.</Ground>
      </Rise>

      <Rise delay={60}>
      <Paper style={{ paddingHorizontal: 18 }}>
      <Step n={1} title="Turn on the filter">
        <Text style={s.body}>In Settings, open Screen Time → Content & Privacy Restrictions and turn it on.</Text>
        <Text style={s.body}>Then App Store, Media, Web & Games → Web Content → <B>Limit Adult Websites</B>.</Text>
        <Text style={s.body}>On iOS 27 the menus moved: look for Apps & Websites → Restrictions → Filtering.</Text>
      </Step>

      <Step n={2} title="Check it blocks">
        <Text style={s.body}>In Safari, open your tabs. The Private option should be gone, because iPhone removes it while the filter is on. If it’s still there, redo step 1.</Text>
      </Step>

      <Step n={3} title={relock ? 'Change the passcode' : 'Set the passcode'}>
        <Text style={s.body}>
          {relock
            ? 'In Screen Time, tap Change Screen Time Passcode. Enter the old one, then tap the keys below.'
            : 'In Screen Time, tap Lock Screen Time Settings (on iOS 27, it’s under Passcode & Management). Tap the keys below in order.'}
        </Text>
        <Text style={s.body}>The wrong digits and deletes are on purpose, so the passcode doesn’t stick in your head. Copy them on paper if that’s easier, then throw it away.</Text>
        <Taps title="First time" taps={pending.entries[0]} />
        <Taps title="When it asks again" taps={pending.entries[1]} />
        <Text style={s.body}>
          If it asks for an Apple Account for recovery, tap Cancel, then Skip. Adding one lets you reset the passcode any time, with no 24-hour wait.
        </Text>
      </Step>

      <Step n={4} title="Check the passcode works">
        <Text style={s.body}>Leave Settings, then open Content & Privacy Restrictions again. It should ask for the passcode.</Text>
        <Taps title="Enter it once more" taps={pending.entries[2]} />
        <Check on={works} onPress={() => setWorks((v) => !v)} label="It asked, and these keys worked" />
      </Step>

      <Step n={5} title="Save your backup link">
        <Text style={s.body}>
          <B>Don’t skip this.</B> If RotBlock’s data gets cleared and you have no backup link, the only way to remove the passcode may be erasing your iPhone. The link doesn’t show the passcode and still makes you wait 24 hours.
        </Text>
        <Button paper label={copied ? 'Copied' : IS_WEB ? 'Copy backup link' : 'Save backup link'} onPress={saveLink} />
        <Text selectable style={s.link}>{link}</Text>
        <Check on={saved} onPress={() => setSaved((v) => !v)} label="I saved it in Notes or sent it to someone" />
      </Step>

      <Step n={6} title="Cover other apps (optional)">
        <Text style={s.body}>Adds a second filter that blocks adult sites inside other apps too, and forces SafeSearch on Google and Bing. You can remove this one in Settings without a passcode; the lock above stays on.</Text>
        <Text style={s.body}>It sends the names of sites you visit to CleanBrowsing, the free service that does the filtering.</Text>
        <Text style={s.body}>Tap below, tap Allow, then open Settings → Profile Downloaded → Install.</Text>
        <Button paper ghost label="Get the extra filter" onPress={() => openInSafari(`${IS_WEB ? window.location.origin : SITE}/rotblock-filter.mobileconfig`)} />
      </Step>
      </Paper>
      </Rise>

      <Button label="Lock it" disabled={!works || !saved} onPress={() => run(finishSetup)} />
      <Ground soft style={s.note}>{works && saved ? 'This erases the keys above from RotBlock.' : 'Tick the boxes in steps 4 and 5 first.'}</Ground>

      {cancelling ? (
        <Paper style={[s.card, { gap: 8, paddingVertical: 16, marginTop: 18 }]}>
          <Text style={s.body}><B>Did you already set this passcode in Settings?</B> If so, turn it off there first. Cancelling erases the keys for good.</Text>
          <Button paper ghost label="Erase and cancel" onPress={() => run(cancelSetup)} />
          <Quiet paper label="Keep going" onPress={() => setCancelling(false)} />
        </Paper>
      ) : <Quiet label="Cancel setup" onPress={() => setCancelling(true)} />}
    </>
  );
}

/** Taps stay hidden until asked for, so the passcode is seen as little as possible. */
function Taps({ title, taps }: { title: string; taps: string[] }) {
  const [shown, setShown] = useState(false);
  return (
    <View style={s.taps}>
      <Press onPress={() => setShown((v) => !v)} label={`${shown ? 'Hide' : 'Show'} keys: ${title}`} depth={0.98} style={s.tapsHead}>
        <Text style={s.tapsTitle}>{title}</Text>
        <Text style={s.tapsToggle}>{shown ? 'Hide' : 'Show keys'}</Text>
      </Press>
      {shown && (
        <View style={s.keys}>
          {taps.map((t, i) => (
            <View key={i} accessible accessibilityLabel={t === 'del' ? 'Delete' : t} style={[s.key, t === 'del' && s.keyDel]}>
              {t === 'del' ? <Ionicons name="backspace-outline" size={20} color={c.onInk} /> : <Text style={s.keyText}>{t}</Text>}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/* ───────────────────────── Locked ───────────────────────── */

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`;
};

function Locked({ token, ticket, run, busy }: { token: string; ticket: LockState['ticket']; run: Run; busy: boolean }) {
  const [reply, setReply] = useState<{ for: string; data: RevealReply; skew: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [asking, setAsking] = useState(false);
  const id = ticket?.ticket;

  useEffect(() => {
    if (!id) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [id]);

  const current = reply && reply.for === id ? reply : null;
  // Only for display. The server decides when the wait is over.
  const left = ticket ? ticket.unlockAt - (now + (current?.skew ?? 0)) : 0;

  const check = async () => {
    if (!id) return;
    const data = await reveal();
    setNow(Date.now());
    setReply({ for: id, data, skew: data.now - Date.now() });
  };

  // Get the server's time once, so the countdown is right even if the phone's clock isn't.
  useEffect(() => {
    if (!id) return;
    let live = true;
    reveal().then((data) => {
      // Never show the code without a tap.
      if (live) setReply({ for: id, data: { ...data, code: undefined }, skew: data.now - Date.now() });
    }).catch(() => {});
    return () => { live = false; };
  }, [id]);

  if (!ticket) {
    return (
      <Rise>
        <Ground style={s.title}>Adult sites are locked</Ground>
        <Ground soft style={s.sub}>RotBlock is holding your Screen Time passcode. Nothing in Settings can switch the filter off without it.</Ground>
        {asking ? (
          <Paper style={[s.card, { gap: 4, paddingVertical: 18 }]}>
            <Text style={s.stepTitle}>Start the 24-hour wait?</Text>
            <Text style={s.body}>The filter stays on the whole time. You can call it off whenever you like.</Text>
            <Button paper label="Never mind" onPress={() => setAsking(false)} />
            <Button paper ghost label={busy ? 'One moment…' : 'Start 24 hours'} onPress={() => run(async () => { await requestCode(); setAsking(false); })} />
          </Paper>
        ) : <Button ghost label="Turn it off" onPress={() => setAsking(true)} />}
        <Ground style={s.groupLabel}>Backup link</Ground>
        <Ground soft selectable style={s.link}>{backupLink(token)}</Ground>
      </Rise>
    );
  }

  if (current?.data.code) {
    return (
      <Rise>
        <Ground style={s.title}>Your passcode</Ground>
        <Ground selectable style={s.code}>{current.data.code}</Ground>
        <Ground soft style={s.body}>To switch the filter off: Settings → Screen Time → Turn Off Screen Time Passcode (it may be under Change Screen Time Passcode), then set Web Content back to Unrestricted.</Ground>
        <Button label="Stay blocked with a new passcode" onPress={() => run(startSetup)} />
        <Button ghost label="I’ve removed the passcode" onPress={() => run(clearLock)} />
        <Ground soft style={s.note}>Only tap the second button once the passcode is gone from Settings. RotBlock then forgets it.</Ground>
      </Rise>
    );
  }

  if (current?.data.expired) {
    return (
      <Rise>
        <Ground style={s.title}>That request ran out</Ground>
        <Ground soft style={s.sub}>The passcode is only available for 12 hours after the wait ends. The filter is still locked.</Ground>
        <Button label="Keep it locked" onPress={() => run(cancelRequest)} />
        <Button ghost label="Start a new 24 hours" onPress={() => run(requestCode)} />
      </Rise>
    );
  }

  return (
    <Rise>
      <Ground style={s.title}>{left > 0 ? 'Still blocked' : 'The wait is over'}</Ground>
      <Ground soft style={s.sub}>{left > 0 ? 'You can get the passcode in' : 'You have 12 hours from the end of the wait to get the passcode. After that, you’d need to wait again.'}</Ground>
      {left > 0 && <Ground style={s.timer}>{clock(left)}</Ground>}
      <Button label="Keep blocking" onPress={() => run(cancelRequest)} />
      {left <= 0 && <Button ghost label={busy ? 'One moment…' : 'Show my passcode'} onPress={() => run(check)} />}
      <Ground soft style={s.note}>“Keep blocking” cancels this request.</Ground>
    </Rise>
  );
}

/* ───────────────────────── Bits ───────────────────────── */

const B = ({ children }: { children: ReactNode }) => <Text style={{ fontFamily: f.semibold, color: c.ink }}>{children}</Text>;

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <View style={[s.step, n > 1 && s.divider]}>
      <Text style={s.num}>{n}</Text>
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={s.stepTitle}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

function Check({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <Press onPress={onPress} label={`${label}${on ? ', ticked' : ''}`} depth={0.98} style={s.check}>
      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={c.ink} />
      <Text style={[s.body, { flex: 1, color: c.ink }]}>{label}</Text>
    </Press>
  );
}

/** `paper`: sits on a card. Otherwise it's on the page and follows dark mode. */
function Button({ label, onPress, ghost, disabled, paper }: { label: string; onPress: () => void; ghost?: boolean; disabled?: boolean; paper?: boolean }) {
  return (
    <PaperButton
      text={label} onPress={() => { if (!disabled) onPress(); }} line={ghost} ground={!paper} haptic="medium"
      style={[{ marginTop: 12 }, disabled && { opacity: 0.4 }]}
    />
  );
}

function Quiet({ label, onPress, paper }: { label: string; onPress: () => void; paper?: boolean }) {
  const g = useGround();
  return (
    <Press onPress={onPress} label={label} depth={0.98} style={s.quiet}>
      <Text style={[s.quietText, { color: paper ? c.ink : g.ink }]}>{label}</Text>
    </Press>
  );
}

/** Text that sits straight on the page, so it follows dark mode. */
function Ground({ children, style, soft, selectable }: { children: ReactNode; style?: StyleProp<TextStyle>; soft?: boolean; selectable?: boolean }) {
  const g = useGround();
  return <Text selectable={selectable} style={[style, { color: soft ? g.sub : g.ink }]}>{children}</Text>;
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { position: 'absolute', right: 10, top: 0, zIndex: 1 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: f.display, fontSize: 38, lineHeight: 46, paddingRight: 40 },
  sub: { fontFamily: f.regular, fontSize: 16, lineHeight: 23, marginTop: 4, marginBottom: 16 },
  body: { fontFamily: f.regular, fontSize: 16, lineHeight: 23, color: c.sub },
  note: { fontFamily: f.regular, fontSize: 14, lineHeight: 20, marginTop: 14 },
  error: { fontFamily: f.medium, fontSize: 15, lineHeight: 21, borderWidth: 1.5, borderRadius: radius, padding: 12, marginTop: 48 },
  card: { paddingHorizontal: 18, paddingVertical: 8, marginBottom: 8 },
  fact: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  step: { flexDirection: 'row', gap: 14, paddingVertical: 18 },
  divider: { borderTopWidth: 1, borderTopColor: c.line },
  num: { width: 20, fontFamily: f.typedBold, fontSize: 21, lineHeight: 26, color: c.ink },
  stepTitle: { fontFamily: f.semibold, fontSize: 18, lineHeight: 24, color: c.ink },
  taps: { borderRadius: radius, borderWidth: 1.5, borderColor: c.edge, paddingHorizontal: 12 },
  tapsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 48 },
  tapsTitle: { fontFamily: f.semibold, fontSize: 16, color: c.ink, flexShrink: 1 },
  tapsToggle: { fontFamily: f.medium, fontSize: 15, color: c.sub },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 12 },
  key: { width: 40, height: 44, borderRadius: radius, borderWidth: 1.5, borderColor: c.edge, alignItems: 'center', justifyContent: 'center' },
  keyDel: { backgroundColor: c.ink, borderColor: c.ink },
  keyText: { fontFamily: f.typedBold, fontSize: 22, color: c.ink },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  link: { fontFamily: f.typed, fontSize: 14, lineHeight: 19, color: c.sub, ...(IS_WEB ? { wordBreak: 'break-all' } as object : null) },
  input: { height: 48, borderRadius: radius, borderWidth: 1.5, borderColor: c.edge, backgroundColor: c.card, paddingHorizontal: 14, fontFamily: f.regular, fontSize: 16, color: c.ink },
  quiet: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  quietText: { fontFamily: f.semibold, fontSize: 15 },
  groupLabel: { fontFamily: f.display, fontSize: 24, lineHeight: 30, marginTop: 26, marginBottom: 6 },
  timer: { fontFamily: f.typedBold, fontSize: 52, lineHeight: 62, letterSpacing: -2 },
  code: { fontFamily: f.typedBold, fontSize: 72, lineHeight: 84, marginVertical: 8 },
});
