'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { SCHOOL_RULES } from '@/config/business-rules';
import { TEACH_SCOPE } from '@/config/connect';
import { serverEnv } from '@/config/env';
import { getTranslator } from '@/i18n/server';
import { db } from '@/server/db/client';
import { callerOf } from '@/server/domains/connect/caller';
import { ask } from '@/server/domains/connect/http';
import { ToolRefusal } from '@/server/domains/connect/tools';
import { clientAddress, describeNetwork } from '@/server/security/network';
import { consumeRateLimit, RATE_LIMITS } from '@/server/security/rate-limit';

export type HandedState = { error?: string; result?: string; finished?: true };
const given = z.object({ lessons: z.array(z.unknown()).optional(), abilities: z.array(z.unknown()).optional() });
const parts = <T,>(all: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, (i + 1) * size));

/** The same tools as the connector's (connect/teach.ts), for a teacher that has a browser and nothing else. The key is read here and kept nowhere. */
export async function handInAction(_before: HandedState, form: FormData): Promise<HandedState> {
  const { t } = await getTranslator();
  const env = serverEnv();
  const network = describeNetwork(clientAddress(await headers(), { trustedProxyCount: env.TRUSTED_PROXY_COUNT, header: env.CLIENT_IP_HEADER })).addressHash ?? 'unknown';
  if (!(await consumeRateLimit(db(), RATE_LIMITS.schoolTry, network)).allowed) return { error: t('class.error.busy') };
  const caller = await callerOf(db(), new Headers({ authorization: `Bearer ${String(form.get('key') ?? '').trim()}` }));
  if (!caller?.scopes.includes(TEACH_SCOPE)) return { error: t('class.error.key') };
  try {
    if (form.get('do') === 'finish') { await ask(caller, 'teach_finish', {}); return { finished: true }; }
    let raw: unknown;
    try { raw = JSON.parse(String(form.get('lessons') ?? '')); } catch { return { error: t('class.error.json') }; }
    const read = given.safeParse(Array.isArray(raw) ? { lessons: raw } : raw);
    if (!read.success || !(read.data.lessons?.length || read.data.abilities?.length)) return { error: t('class.error.shape', { what: '{"lessons": […], "abilities": […]}' }) };
    const results: Record<string, unknown[]> = {};
    for (const [name, all, size] of [['lessons', read.data.lessons ?? [], SCHOOL_RULES.perCall], ['abilities', read.data.abilities ?? [], SCHOOL_RULES.perCall * 3]] as const) {
      for (const some of parts(all, size)) results[name] = [...(results[name] ?? []), ...((await ask(caller, `teach_${name}`, { [name]: some })).results as unknown[])];
    }
    return { result: JSON.stringify(results, null, 1) };
  } catch (error) {
    if (error instanceof ToolRefusal) return { error: t('class.error.shape', { what: error.message }) };
    throw error;
  }
}
