import React, { useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import * as StoreReview from 'expo-store-review';
import { Press } from '../components/Press';
import { CONFIG } from '../config';
import { kvGet, kvSet } from '../lib/db';
import { pushTipsEnabled, setPushConsent } from '../lib/push';
import { restore, usePlus } from '../lib/purchases';
import { PURCHASE_COPY, restoreFailureAlert } from '../lib/purchaseMessages';
import { useTheme } from '../lib/theme';

type Icon = React.ComponentProps<typeof Ionicons>['name'];

function Row({ icon, label, sub, onPress, right }: { icon: Icon; label: string; sub?: string; onPress?: () => void; right?: React.ReactNode }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} haptic={onPress ? 'light' : 'none'} style={[s.row, { backgroundColor: t.surface, borderColor: t.line }]}>
      <View style={[s.icon, { backgroundColor: t.brandSoft }]}>
        <Ionicons name={icon} size={18} color={t.brand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>{label}</Text>
        {sub ? <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={t.muted} /> : null)}
    </Press>
  );
}

export default function Settings() {
  const t = useTheme();
  const plus = usePlus();
  const [lock, setLock] = useState(kvGet('lock') === '1');
  const [tips, setTips] = useState(pushTipsEnabled());

  const toggleLock = async (v: boolean) => {
    if (v) {
      const ok = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!ok || !enrolled) {
        Alert.alert('Face ID is not set up', 'Turn on Face ID or a passcode in iPhone Settings first.');
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Turn on app lock' });
      if (!res.success) return;
    }
    kvSet('lock', v ? '1' : '0');
    setLock(v);
  };

  return (
    <View style={[s.root, { backgroundColor: t.bg }]}>
      <View style={s.head}>
        <Text style={{ color: t.ink, fontSize: 28, fontWeight: '800' }}>Settings</Text>
        <Press onPress={() => router.back()} hitSlop={12} accessibilityLabel="Close">
          <Text style={{ color: t.brand, fontWeight: '700', fontSize: 16 }}>Done</Text>
        </Press>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 10 }}>
        <Row
          icon="sparkles"
          label={plus ? 'Keptly Plus is active' : 'Get Keptly Plus'}
          sub={plus ? (Platform.OS === 'android' ? 'Auto-sort and Word or Markdown export are unlocked' : 'Thank you for supporting Keptly') : 'Auto-sort and Word or Markdown export'}
          onPress={Platform.OS === 'android' ? undefined : plus ? () => Linking.openURL('https://apps.apple.com/account/subscriptions') : () => router.push('/paywall')}
        />
        <Row
          icon="lock-closed"
          label="Lock with Face ID"
          sub="Ask to unlock each time you open the app"
          right={<Switch value={lock} onValueChange={toggleLock} />}
        />
        <Row
          icon="notifications"
          label="Tips and updates"
          sub="Occasional push notifications. Off by default; deadline reminders work either way"
          right={<Switch value={tips} onValueChange={(v) => { setTips(v); setPushConsent(v); }} />}
        />

        <View style={[s.privacy, { backgroundColor: t.goodSoft }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="shield-checkmark" size={20} color={t.good} />
            <Text style={{ color: t.ink, fontWeight: '800', fontSize: 16 }}>Our promises</Text>
          </View>
          {[
            'No watermark on any scan, on any plan.',
            'OCR is free and runs on your iPhone.',
            'No account. Scans are never uploaded.',
            Platform.OS === 'android' ? 'No account needed. Scans are never uploaded.' : 'No ads and no tracking SDKs.',
          ].map((l) => (
            <View key={l} style={{ flexDirection: 'row', gap: 8 }}>
              <Ionicons name="checkmark" size={16} color={t.good} style={{ marginTop: 2 }} />
              <Text style={{ color: t.ink, flex: 1, lineHeight: 21 }}>{l}</Text>
            </View>
          ))}
        </View>

        {Platform.OS !== 'android' && (
                <Row icon="refresh" label="Restore Purchases" onPress={async () => {
          try {
            const ok = await restore();
            Alert.alert(ok ? 'Restored' : PURCHASE_COPY.nothingToRestoreTitle, ok ? 'Keptly Plus is active again.' : PURCHASE_COPY.nothingToRestoreBody);
          } catch {
            const alert = restoreFailureAlert();
            Alert.alert(alert.title, alert.message);
          }
        }} />
        )}
        <Row icon="help-circle" label="How to use Keptly" sub="Scan, books, filters, PDF, deadlines" onPress={() => router.push('/howto')} />
        <Row icon="star" label="Rate Keptly" onPress={async () => { if (await StoreReview.hasAction()) StoreReview.requestReview(); }} />
        <Row icon="mail" label="Contact support" sub={CONFIG.supportEmail} onPress={() => Linking.openURL(`mailto:${CONFIG.supportEmail}?subject=Keptly%20support`)} />
        <Row icon="document-text" label="Privacy Policy" onPress={() => Linking.openURL(CONFIG.privacyUrl)} />
        <Row icon="reader" label="Terms of Use" onPress={() => Linking.openURL(CONFIG.termsUrl)} />
        <Text style={{ color: t.muted, textAlign: 'center', marginTop: 8, fontSize: 12 }}>Keptly 1.0.0</Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  privacy: { borderRadius: 18, padding: 16, gap: 8 },
});
