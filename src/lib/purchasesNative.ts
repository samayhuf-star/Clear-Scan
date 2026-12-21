/** Lazy RevenueCat loader. A missing native module must not throw at import time. */

export type PurchasesSdk = typeof import('react-native-purchases').default;

type Loader = () => unknown;

let cached: PurchasesSdk | null | undefined;

function resolveSdk(mod: unknown): PurchasesSdk | null {
  if (!mod || typeof mod !== 'object') return null;
  const withDefault = mod as { default?: unknown };
  const candidate = withDefault.default ?? mod;
  if (!candidate || typeof candidate !== 'object') return null;
  if (typeof (candidate as { configure?: unknown }).configure !== 'function') return null;
  return candidate as PurchasesSdk;
}

function defaultLoader(): unknown {
  // Load only when purchases are actually needed. A static import can crash startup
  // if the native RNPurchases module is missing from the binary.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-purchases');
}

/** Returns the RevenueCat SDK, or null when the module cannot be loaded. Never throws. */
export function loadPurchasesSdk(loader: Loader = defaultLoader): PurchasesSdk | null {
  const useCache = loader === defaultLoader;
  if (useCache && cached !== undefined) return cached;
  try {
    const sdk = resolveSdk(loader());
    if (useCache) cached = sdk;
    return sdk;
  } catch {
    if (useCache) cached = null;
    return null;
  }
}
