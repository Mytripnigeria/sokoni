/// Build-time settings. Pass them with --dart-define.
///
/// API_BASE_URL: where the Sokoni API runs. The Android emulator reaches the host machine at 10.0.2.2.
/// GOOGLE_SERVER_CLIENT_ID: the Web OAuth client id from Google Cloud. Google Sign-In needs it to return an ID token.
/// DEV_SIGN_IN: shows the email sign-in used with the API's DEV_MOCKS mode. Never set it in a release build.
const apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:3000',
);
/// The Web OAuth client id. It is public, so it is safe in the app. Google uses it as the token audience.
const googleServerClientId = String.fromEnvironment(
  'GOOGLE_SERVER_CLIENT_ID',
  defaultValue:
      '931042651531-frh04kk4rb695jrqtlej7u2bm63tq2ks.apps.googleusercontent.com',
);
const devSignIn = bool.fromEnvironment('DEV_SIGN_IN');
