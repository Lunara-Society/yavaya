import 'server-only';
import { cookies } from 'next/headers';
import { CONNECT_RULES } from '@/config/business-rules';
import { serverEnv } from '@/config/env';
import { hostOf } from '@/config/connect';
import { seal, unseal } from '@/server/auth/sealed';
import type { Asked } from './oauth';

/** What an assistant asked for, kept in the browser while its member signs in. Sealed: it comes back as it went. */
const COOKIE = 'yav_connect';
const PURPOSE = 'connect-permission';
/** The whole site: after a sign-in, the next page is drawn in the answer to the form of /login, with the cookies that went there. */
const PATH = '/';

export async function holdAsked(asked: Asked): Promise<void> {
  const maxAge = CONNECT_RULES.permissionMinutes * 60;
  (await cookies()).set(COOKIE, seal(PURPOSE, asked, maxAge), { httpOnly: true, secure: serverEnv().APP_ENV !== 'local', sameSite: 'lax', path: PATH, maxAge });
}

export async function readAsked(): Promise<Asked | null> {
  const asked = unseal<Asked>(PURPOSE, (await cookies()).get(COOKIE)?.value);
  return asked && hostOf(asked.redirectUri) ? asked : null;
}

export async function dropAsked(): Promise<void> {
  (await cookies()).delete({ name: COOKIE, path: PATH });
}
