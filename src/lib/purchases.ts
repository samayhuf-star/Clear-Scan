import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import type { CustomerInfo, PurchasesOfferings, PurchasesPackage, PurchasesStoreProduct } from 'react-native-purchases';
import { CONFIG } from '../config';
import { emptyOffer, offerIsReady, productOf, type LoadedPlan, type Offer, type OfferLoadResult } from './offerLoad';
import { PURCHASE_COPY, isUserCancelledPurchase } from './purchaseMessages';
import { loadPurchasesSdk, type PurchasesSdk } from './purchasesNative';

export type { LoadedPlan, Offer, OfferLoadResult };
export { emptyOffer, productOf };

let configured = false;
let plus = false;
const listeners = new Set<(v: boolean) => void>();

function setPlus(v: boolean) {
  plus = v;
  listeners.forEach((l) => l(v));
}

function fromInfo(info: CustomerInfo) {
  setPlus(Boolean(info.entitlements.active[CONFIG.entitlementId]));
}

function sdk(): PurchasesSdk | null {
  return loadPurchasesSdk();
}

export const purchasesReady = () => configured;

export async function initPurchases() {
  if (configured || Platform.OS !== 'ios' || !CONFIG.revenueCatIosKey) return;
  const Purchases = sdk();
  if (!Purchases) return;
  try {
    Purchases.configure({ apiKey: CONFIG.revenueCatIosKey });
    configured = true;
    Purchases.addCustomerInfoUpdateListener(fromInfo);
    fromInfo(await Purchases.getCustomerInfo());
  } catch {
    configured = false;
    // Offline, missing native module, or not yet configured: the app keeps working on the free core.
  }
}

const ANDROID_FREE = Platform.OS === 'android';

export function usePlus(): boolean {
  // Android is 100% free with ads: every Plus feature is unlocked.
  const [v, setV] = useState(ANDROID_FREE || plus);
  useEffect(() => {
    listeners.add(setV);
    if (ANDROID_FREE) setV(true);
    return () => {
      listeners.delete(setV);
    };
  }, []);
  return v;
}

function sameProduct(identifier: string, productId: string) {
  return identifier === productId || identifier.startsWith(`${productId}:`);
}

function uniquePackages(offerings: PurchasesOfferings): PurchasesPackage[] {
  const lists = Object.values(offerings.all).map((o) => o.availablePackages);
  if (offerings.current) lists.unshift(offerings.current.availablePackages);
  const seen = new Set<string>();
  const out: PurchasesPackage[] = [];
  for (const list of lists) {
    for (const p of list) {
      const key = `${p.product.identifier}:${p.packageType}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(p);
    }
  }
  return out;
}

function pick(pkgs: PurchasesPackage[], productId: string, type: PurchasesPackage['packageType']) {
  return pkgs.find((p) => sameProduct(p.product.identifier, productId)) ?? pkgs.find((p) => p.packageType === type);
}

async function attachStoreProducts(Purchases: PurchasesSdk, offer: Offer) {
  const missingSubs = (['weekly', 'monthly', 'yearly'] as const).filter((id) => !offer[id].pkg);
  if (missingSubs.length) {
    try {
      const products = await Purchases.getProducts(
        missingSubs.map((id) => CONFIG.products[id]),
        Purchases.PRODUCT_CATEGORY.SUBSCRIPTION
      );
      for (const id of missingSubs) {
        offer[id].product = products.find((p) => sameProduct(p.identifier, CONFIG.products[id]));
      }
    } catch {
      // Packages already found on an offering still work.
    }
  }
  if (!offer.lifetime.pkg) {
    try {
      const products = await Purchases.getProducts([CONFIG.products.lifetime], Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
      offer.lifetime.product = products.find((p) => sameProduct(p.identifier, CONFIG.products.lifetime));
    } catch {
      // Lifetime stays unavailable until the store responds.
    }
  }
}

function unavailable(offer: Offer = emptyOffer()): OfferLoadResult {
  return { status: 'unavailable', offer, message: PURCHASE_COPY.unavailableBody };
}

export async function loadOffer(): Promise<OfferLoadResult> {
  if (!configured) await initPurchases();
  const Purchases = sdk();
  if (!configured || !Purchases) return unavailable();
  try {
    const offerings = await Purchases.getOfferings();
    const pkgs = uniquePackages(offerings);
    const offer: Offer = {
      weekly: { pkg: pick(pkgs, CONFIG.products.weekly, Purchases.PACKAGE_TYPE.WEEKLY) },
      monthly: { pkg: pick(pkgs, CONFIG.products.monthly, Purchases.PACKAGE_TYPE.MONTHLY) },
      yearly: { pkg: pick(pkgs, CONFIG.products.yearly, Purchases.PACKAGE_TYPE.ANNUAL) },
      lifetime: { pkg: pick(pkgs, CONFIG.products.lifetime, Purchases.PACKAGE_TYPE.LIFETIME) },
    };
    await attachStoreProducts(Purchases, offer);
    if (!offerIsReady(offer)) return unavailable(offer);
    return { status: 'ready', offer };
  } catch {
    return unavailable();
  }
}

function unlocked(info: CustomerInfo) {
  fromInfo(info);
  return Boolean(info.entitlements.active[CONFIG.entitlementId]);
}

/** Returns true when the purchase unlocked Plus. User cancellation returns false. */
export async function buyPlan(plan: LoadedPlan): Promise<boolean> {
  const Purchases = sdk();
  if (!Purchases) throw new Error(PURCHASE_COPY.purchaseFailedBody);
  try {
    const pkg = plan.pkg as PurchasesPackage | undefined;
    const product = plan.product as PurchasesStoreProduct | undefined;
    const result = pkg
      ? await Purchases.purchasePackage(pkg)
      : product
        ? await Purchases.purchaseStoreProduct(product)
        : null;
    if (!result) return false;
    return unlocked(result.customerInfo);
  } catch (e: unknown) {
    if (isUserCancelledPurchase(e)) return false;
    throw e;
  }
}

export async function restore(): Promise<boolean> {
  if (!configured) await initPurchases();
  const Purchases = sdk();
  if (!configured || !Purchases) return false;
  const info = await Purchases.restorePurchases();
  fromInfo(info);
  return Boolean(info.entitlements.active[CONFIG.entitlementId]);
}
