// Central place for IDs and links. Product IDs match the App Store Connect products.
export const CONFIG = {
  appName: 'Keptly',
  // RevenueCat public SDK key for iOS (starts with "appl_"). Set EXPO_PUBLIC_RC_IOS_KEY in EAS secrets.
  revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
  entitlementId: 'plus',
  products: {
    weekly: 'com.samayhuf.clearscan.pro.weekly',
    monthly: 'com.samayhuf.clearscan.pro.monthly',
    yearly: 'com.samayhuf.clearscan.pro.yearly',
    lifetime: 'com.samayhuf.clearscan.pro.lifetime',
  },
  // Used only until StoreKit returns a localized price. US prices of the products above.
  fallbackPrices: { weekly: '$1.99', monthly: '$2.99', yearly: '$19.99', lifetime: '$39.99' },
  // Used only until StoreKit returns the introductory offer. Lifetime has none.
  fallbackTrials: { weekly: '7 days', monthly: '7 days', yearly: '7 days' },
  // OneSignal App ID (public, not a secret). Remote push stays off until the user opts in.
  oneSignalAppId: process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || '6460916c-6a0c-4bb0-9ea2-18b26d39dbf7',
  privacyUrl: 'https://samayhuf-star.github.io/app-legal/clearscan/privacy.html',
  termsUrl: 'https://samayhuf-star.github.io/app-legal/clearscan/terms.html',
  supportEmail: 'samayhuf@gmail.com',
} as const;
