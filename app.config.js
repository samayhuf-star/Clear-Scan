// Wraps app.json. Adds the AdMob + Firebase native config and Android versionCode for Android builds only; iOS config is unchanged.
const base = require('./app.json').expo;

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~6515361203';
const ANDROID_VERSION_CODE = 2;

module.exports = () => {
  const config = { ...base };
  if (process.env.EAS_BUILD_PLATFORM !== 'ios') {
    config.plugins = [
      ...(base.plugins || []),
      ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }],
      '@react-native-firebase/app',
    ];
    config.android = {
      ...base.android,
      package: 'com.samayhuf.clearscan',
      versionCode: ANDROID_VERSION_CODE,
      googleServicesFile: './google-services.json',
      permissions: [...new Set([...(base.android?.permissions || []), 'com.google.android.gms.permission.AD_ID'])],
    };
  }
  return config;
};
