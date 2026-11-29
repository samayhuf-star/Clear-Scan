// OneSignal remote push for optional "Tips and updates". Deadline reminders stay local (expo-notifications).
// Consent first: OneSignal starts in consent-required mode and sends or collects nothing until the user
// opts in (onboarding or Settings). The choice is stored on the device (kv 'pushTips'). Default: off.
import { Platform } from 'react-native';
import { CONFIG } from '../config';
import { kvGet, kvSet } from './db';

let started = false;

export function pushTipsEnabled(): boolean {
  return kvGet('pushTips') === '1';
}

/** Applies a choice and saves it. Safe to call repeatedly; never throws. */
export function setPushConsent(given: boolean): void {
  kvSet('pushTips', given ? '1' : '0');
  applyPushConsent(given);
}

/** Applies the saved choice (call at startup). Does nothing on web or without an App ID. */
export function applyPushConsent(given: boolean = pushTipsEnabled()): void {
  if (Platform.OS !== 'ios' || !CONFIG.oneSignalAppId) return;
  // Do not even load the SDK until the user has said yes once.
  if (!started && !given) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { OneSignal } = require('react-native-onesignal');
    if (!started) {
      OneSignal.setConsentRequired(true);
      OneSignal.initialize(CONFIG.oneSignalAppId);
      started = true;
    }
    OneSignal.setConsentGiven(given);
    if (given) OneSignal.Notifications.requestPermission(false).catch(() => {});
  } catch {
    // Push is optional; never block the app.
  }
}
