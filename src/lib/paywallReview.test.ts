import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { emptyOffer, offerIsReady, paywallPhase, preferredPlan, productOf } from './offerLoad.ts';
import { PURCHASE_COPY, isUserCancelledPurchase, purchaseFailureAlert, restoreFailureAlert } from './purchaseMessages.ts';
import { loadPurchasesSdk } from './purchasesNative.ts';
import { ERROR_FALLBACK, errorBoundaryStateFromError } from './errorFallback.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

const liveOffer = () => {
  const offer = emptyOffer();
  offer.yearly = { product: { identifier: 'yearly', priceString: '€22,99', price: 22.99, introPrice: null } };
  offer.monthly = { product: { identifier: 'monthly', priceString: '€2,99', price: 2.99, introPrice: null } };
  return offer;
};

test('paywall shows a loading state until StoreKit offerings arrive', () => {
  assert.equal(paywallPhase(true, emptyOffer()), 'loading');
  assert.equal(paywallPhase(true, liveOffer()), 'loading');
});

test('paywall shows Retry when offerings fail or are empty', () => {
  assert.equal(paywallPhase(false, emptyOffer()), 'unavailable');
  assert.equal(paywallPhase(false, null), 'unavailable');
  assert.equal(PURCHASE_COPY.retry, 'Retry');
  assert.match(PURCHASE_COPY.unavailableBody, /try again/i);
  const paywall = read('src/app/paywall.tsx');
  assert.match(paywall, /PURCHASE_COPY\.retry/);
  assert.match(paywall, /phase === 'unavailable'/);
  assert.match(paywall, /PURCHASE_COPY\.loadingPrices/);
});

test('paywall is ready only when a live StoreKit product is present', () => {
  const offer = liveOffer();
  assert.equal(paywallPhase(false, offer), 'ready');
  assert.equal(offerIsReady(offer), true);
  assert.equal(productOf(offer.yearly)?.priceString, '€22,99');
  assert.equal(preferredPlan(offer, 'lifetime'), 'yearly');
});

test('hardcoded USD fallback prices and 7-day trial fallbacks are gone', () => {
  const config = read('src/config.ts');
  const paywall = read('src/app/paywall.tsx');
  const offerCopy = read('src/lib/offerCopy.ts');
  for (const src of [config, paywall, offerCopy]) {
    assert.doesNotMatch(src, /fallbackPrices/);
    assert.doesNotMatch(src, /fallbackTrials/);
    assert.doesNotMatch(src, /\$29\.99/);
    assert.doesNotMatch(src, /\$5\.99/);
  }
  assert.doesNotMatch(config, /\$2\.99/);
  assert.doesNotMatch(config, /\$39\.99/);
  assert.doesNotMatch(paywall, /CONFIG\.fallback/);
});

test('developer-facing purchase alerts are not shown', () => {
  const paywall = read('src/app/paywall.tsx');
  assert.doesNotMatch(paywall, /This build has no App Store connection configured yet/);
  assert.doesNotMatch(paywall, /Purchases not set up yet/);
  assert.doesNotMatch(paywall, /e\?\.message/);
  assert.match(paywall, /purchaseFailureAlert/);
  const alert = purchaseFailureAlert({ message: 'SKErrorDomain error 0 raw storekit' });
  assert.ok(alert);
  assert.equal(alert.title, 'Purchase failed');
  assert.doesNotMatch(alert.message, /SKErrorDomain|raw storekit|RevenueCat|EXPO_PUBLIC/);
});

test('user-cancelled purchases do not produce an error alert', () => {
  assert.equal(isUserCancelledPurchase({ userCancelled: true }), true);
  assert.equal(isUserCancelledPurchase({ code: '1' }), true);
  assert.equal(isUserCancelledPurchase({ code: 1 }), true);
  assert.equal(isUserCancelledPurchase({ readableErrorCode: 'PURCHASE_CANCELLED_ERROR' }), true);
  assert.equal(purchaseFailureAlert({ userCancelled: true, message: 'Purchase was cancelled.' }), null);
  assert.equal(purchaseFailureAlert({ code: '1', message: 'Purchase was cancelled.' }), null);
  assert.equal(isUserCancelledPurchase({ code: '10', message: 'Network error' }), false);
});

test('restore errors use clean copy instead of raw SDK strings', () => {
  const alert = restoreFailureAlert();
  assert.equal(alert.title, 'Restore failed');
  assert.doesNotMatch(alert.message, /undefined|RevenueCat|Native module/);
  const settings = read('src/app/settings.tsx');
  assert.doesNotMatch(settings, /e\?\.message/);
});

test('RevenueCat loads lazily and a missing native module cannot throw', () => {
  const purchases = read('src/lib/purchases.ts');
  assert.doesNotMatch(purchases, /^import Purchases/m);
  assert.match(purchases, /loadPurchasesSdk/);
  assert.match(read('src/lib/purchasesNative.ts'), /require\('react-native-purchases'\)/);

  assert.equal(
    loadPurchasesSdk(() => {
      throw new Error('[RevenueCat] Native module (RNPurchases) not found.');
    }),
    null
  );
  assert.equal(loadPurchasesSdk(() => ({})), null);
  assert.equal(loadPurchasesSdk(() => null), null);

  const loaded = loadPurchasesSdk(() => ({ default: { configure() {} } }));
  assert.equal(typeof loaded?.configure, 'function');
  assert.equal(typeof loadPurchasesSdk(() => ({ configure() {} }))?.configure, 'function');
});

test('loadOffer reports failure instead of returning a silent empty offer', () => {
  const purchases = read('src/lib/purchases.ts');
  assert.match(purchases, /status: 'unavailable'/);
  assert.match(purchases, /OfferLoadResult/);
  assert.doesNotMatch(purchases, /if \(!configured\) return emptyOffer\(\)/);
  assert.match(read('src/app/paywall.tsx'), /result\.status === 'ready'/);
});

test('ErrorBoundary fallback copy is user-facing and recoverable', () => {
  assert.equal(ERROR_FALLBACK.title, 'Something went wrong');
  assert.match(ERROR_FALLBACK.body, /scans are still on this iPhone/);
  assert.equal(ERROR_FALLBACK.retry, 'Try again');
  assert.deepEqual(errorBoundaryStateFromError(), { failed: true });
  assert.doesNotMatch(ERROR_FALLBACK.body, /stack|exception|undefined/i);

  const layout = read('src/app/_layout.tsx');
  assert.match(layout, /<AppErrorBoundary>/);
  assert.match(layout, /export function ErrorBoundary/);
  const boundary = read('src/components/ErrorBoundary.tsx');
  assert.match(boundary, /getDerivedStateFromError/);
  assert.match(boundary, /ErrorFallback/);
  assert.match(boundary, /ERROR_FALLBACK\.retry/);
});

test('store listing privacy note matches purchase-history collection', () => {
  const listing = read('store/APP_STORE_LISTING.md');
  assert.doesNotMatch(listing, /Privacy label:\*\* Data Not Collected/);
  assert.match(listing, /Purchase History/);
  const manifest = read('PrivacyInfo.xcprivacy');
  assert.match(manifest, /NSPrivacyCollectedDataTypePurchaseHistory/);
});
