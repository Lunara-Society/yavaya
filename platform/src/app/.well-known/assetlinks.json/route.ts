import { NextResponse } from 'next/server';
import { ANDROID_APPS } from '@/config/android-app';

const HOUR = 3600;

/** Tells Android that Yavaya's own apps may open yavaya.lat links (config/android-app.ts). */
export function GET(): NextResponse {
  return NextResponse.json(
    ANDROID_APPS.filter((app) => app.certificates.length > 0).map((app) => ({
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: app.package, sha256_cert_fingerprints: app.certificates },
    })),
    { headers: { 'Cache-Control': `public, max-age=${HOUR}` } },
  );
}
