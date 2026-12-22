/**
 * The Android apps that may open yavaya.lat links by themselves. Android asks
 * the website before it hands a link over, and believes only the certificates
 * listed here (https://developer.android.com/training/app-links). All of this
 * is public by design: a certificate's fingerprint is not its key.
 *
 * Google Play signs the published app itself, so the store app's fingerprint
 * is Google's and not our upload key's. Once Play shows it (Play Console →
 * Setup → App signing → "App signing key certificate"), it goes into
 * `yavaya.lat` below; until then its links open in the browser.
 */
export const ANDROID_APPS: ReadonlyArray<{ package: string; certificates: readonly string[] }> = [
  {
    // The preview app the owner installs from a file (.github/workflows/mercadito-preview.yml).
    package: 'yavaya.lat.next.mercadito',
    certificates: ['2C:A3:05:74:3F:4A:BD:81:64:A0:D9:05:D7:EE:59:D0:B1:0F:07:6D:42:59:0B:38:B3:85:A5:AD:B0:74:60:5A'],
  },
  // The store app (app-next/app.config.js).
  { package: 'yavaya.lat', certificates: [] },
];
