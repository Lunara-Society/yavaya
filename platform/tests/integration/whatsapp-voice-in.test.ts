/* eslint-disable no-magic-numbers -- HTTP status codes and the seconds-to-milliseconds factor stand for themselves in a stand-in server */
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { closeDb, db } from '@/server/db/client';
import { featureFlags, users, whatsappMessages } from '@/server/db/schema';
import { resetServerEnvCache } from '@/config/env';
import { WHATSAPP_RULES } from '@/config/business-rules';
import { register } from '@/server/domains/identity/service';
import { grantRole } from '@/server/domains/access/authorize';
import { clearSettingsCache } from '@/server/domains/platform/settings';
import { ingestDelivery, openConversation, parseDelivery } from '@/server/domains/whatsapp/service';
import { answerWithRoxi, setRoxiWhatsapp, type AskRoxi } from '@/server/domains/whatsapp/roxi';
import { waitingPhotos } from '@/server/domains/whatsapp/listing';
import { resetTransactionalData } from '../helpers/database';

/**
 * Roxi hears voice notes on WhatsApp: the note is fetched through the
 * connection's media routes, turned into words by ElevenLabs speech-to-text,
 * and she answers the words. Both services are stood in for here, keyed by URL
 * as the code calls them.
 */

const WA = '50588887777';
const VARS = ['WHATSAPP_WEBHOOK_KEY', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_KEY', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_API_BASE', 'WHATSAPP_ROXI_AGENT_ID', 'ELEVENLABS_API_KEY', 'WHATSAPP_OWNER_WA_IDS'] as const;
const saved = Object.fromEntries(VARS.map((key) => [key, process.env[key]]));
const READY = {
  WHATSAPP_WEBHOOK_KEY: 'a-webhook-key-that-is-long-enough-01',
  WHATSAPP_VERIFY_TOKEN: 'verify-token-long-enough-02',
  WHATSAPP_KEY: 'the-whatsapp-sealing-key-that-is-long-enough-03',
  WHATSAPP_ACCESS_TOKEN: 'dh_live_test',
  WHATSAPP_PHONE_NUMBER_ID: '1270050959528964',
  WHATSAPP_API_BASE: 'https://api.dualhook.com/v25.0',
  WHATSAPP_ROXI_AGENT_ID: 'agent_test1',
  ELEVENLABS_API_KEY: 'an-elevenlabs-key-long-enough',
};
const context = { networkHash: null, addressHash: 'wa-voice-test', deviceFingerprint: null, userAgent: 'vitest' };
const noWait = async () => {};
const AUDIO = Buffer.from('OggS fake opus bytes for the test');
const SPOKEN = '¿Cuánto cuesta publicar en Mercadito?';
const STT = 'https://api.elevenlabs.io/v1/speech-to-text';

function configure(values: Partial<Record<(typeof VARS)[number], string>>) {
  VARS.forEach((key) => {
    delete process.env[key];
  });
  Object.assign(process.env, values);
  resetServerEnvCache();
}

function delivery(message: Record<string, unknown>) {
  return {
    object: 'whatsapp_business_account',
    entry: [{ id: 'waba', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', contacts: [{ wa_id: WA, profile: { name: 'Rosa' } }], messages: [{ from: WA, timestamp: String(Math.floor(Date.now() / 1000)), ...message }] } }] }],
  };
}
const voiceNote = (id: string, mediaId: string) => delivery({ id, type: 'audio', audio: { id: mediaId, mime_type: 'audio/ogg; codecs=opus', sha256: 'x', voice: true } });

type Call = { url: string; method: string; headers: Record<string, string>; form: FormData | null };
let calls: Call[] = [];
let stt: { status: number; text: string } = { status: 200, text: SPOKEN };
let reportedSize = AUDIO.length;
const fetcher = (async (url: string, init: RequestInit = {}) => {
  calls.push({ url, method: init.method ?? 'GET', headers: (init.headers ?? {}) as Record<string, string>, form: init.body instanceof FormData ? init.body : null });
  // A media id route at the end of the URL: matches "https://api.dualhook.com/v25.0/media-voice-1",
  // rejects "https://api.dualhook.com/v25.0/media-voice-1/content". https://regex101.com/?regex=%2Fv25%5C.0%2F(media-%5B%5Cw-%5D%2B)%24
  const media = /\/v25\.0\/(media-[\w-]+)$/.exec(url);
  if (media) return new Response(JSON.stringify({ url: `https://api.dualhook.com/v25.0/${media[1]}/content`, mime_type: 'audio/ogg; codecs=opus', file_size: reportedSize, id: media[1] }), { status: 200 });
  if (url.endsWith('/content')) return new Response(new Uint8Array(AUDIO), { status: 200 });
  if (url === STT) return new Response(JSON.stringify(stt.status === 200 ? { text: stt.text, language_code: 'spa' } : { detail: 'refused' }), { status: stt.status });
  if (url.endsWith('/messages')) return new Response(JSON.stringify({ messages: [{ id: `wamid.out.${calls.length}` }] }), { status: 200 });
  return new Response(null, { status: 404 });
}) as unknown as typeof fetch;

async function admin() {
  const { userId } = await register(
    db(),
    { email: `wa-voice-${crypto.randomUUID()}@example.com`, password: 'a-sufficiently-long-passphrase', displayName: 'Equipo', locale: 'es', acceptedTerms: true },
    context,
  );
  await db().update(users).set({ status: 'active' }).where(eq(users.id, userId));
  await db().transaction((tx) => grantRole(tx, { userId, roleKey: 'admin', grantedBy: null }));
  return { userId, status: 'active' as const };
}

async function roxiOn() {
  configure(READY);
  const owner = await admin();
  await db().transaction((tx) => setRoxiWhatsapp(tx, owner, true));
  clearSettingsCache();
  return owner;
}

function asking() {
  const seen: Array<Parameters<AskRoxi>[0]> = [];
  const ask: AskRoxi = async (input) => {
    seen.push(input);
    return 'Publicar en Mercadito tiene publicaciones gratis cada mes.';
  };
  return { seen, ask };
}

beforeEach(async () => {
  await resetTransactionalData();
  await db().delete(featureFlags).where(eq(featureFlags.key, 'whatsapp.roxi'));
  clearSettingsCache();
  calls = [];
  stt = { status: 200, text: SPOKEN };
  reportedSize = AUDIO.length;
});
afterEach(() => configure(saved as Record<string, string>));
afterAll(async () => {
  configure(saved as Record<string, string>);
  await closeDb();
});

describe('reading a voice note', () => {
  it('keeps the media id of images and voice notes, and of nothing else', () => {
    const parsed = parseDelivery({
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                messages: [
                  { id: 'v1', from: WA, timestamp: '1', type: 'audio', audio: { id: 'media-voice-1', mime_type: 'audio/ogg; codecs=opus', voice: true } },
                  { id: 'v2', from: WA, timestamp: '1', type: 'audio', audio: { id: 'bad id/../x' } },
                  { id: 'i1', from: WA, timestamp: '1', type: 'image', image: { id: 'media-photo-1', mime_type: 'image/jpeg' } },
                  { id: 'd1', from: WA, timestamp: '1', type: 'video', video: { id: 'media-video-1', mime_type: 'video/mp4' } },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(parsed.messages.map((m) => [m.waMessageId, m.kind, m.media ?? null])).toEqual([
      ['v1', 'audio', { id: 'media-voice-1', mime: 'audio/ogg; codecs=opus' }],
      ['v2', 'audio', null],
      ['i1', 'image', { id: 'media-photo-1', mime: 'image/jpeg' }],
      ['d1', 'video', null],
    ]);
  });
});

describe('Roxi hears voice notes', () => {
  it('turns the note into words, answers them, and keeps the words sealed for the inbox', async () => {
    const owner = await roxiOn();
    await ingestDelivery(db(), parseDelivery(voiceNote('wamid.v1', 'media-voice-1')));
    const { seen, ask } = asking();

    expect(await answerWithRoxi(db(), WA, { ask, fetcher, wait: noWait })).toBe('answered');
    expect(seen[0]?.message).toBe(`[voice message, transcribed] ${SPOKEN}`);

    // Fetched with Yavaya's own WhatsApp key, then sent to ElevenLabs with its key and model.
    const meta = calls.find((c) => c.url === 'https://api.dualhook.com/v25.0/media-voice-1');
    expect(meta?.headers.authorization).toBe('Bearer dh_live_test');
    const transcribe = calls.find((c) => c.url === STT);
    expect(transcribe?.method).toBe('POST');
    expect(transcribe?.headers['xi-api-key']).toBe(READY.ELEVENLABS_API_KEY);
    expect(transcribe?.form?.get('model_id')).toBe(WHATSAPP_RULES.transcribeModel);
    expect(transcribe?.form?.get('tag_audio_events')).toBe('false');
    const file = transcribe?.form?.get('file') as File | null;
    expect(Buffer.from(await file!.arrayBuffer()).equals(AUDIO)).toBe(true);

    // The team sees the words in the inbox; the row holds them sealed, never in clear.
    const opened = await openConversation(db(), owner, WA);
    expect(opened?.messages[0]).toMatchObject({ direction: 'in', kind: 'audio', text: SPOKEN });
    const [row] = await db().select().from(whatsappMessages).where(eq(whatsappMessages.waMessageId, 'wamid.v1'));
    expect(row?.bodySealed).toBeTruthy();
    expect(row?.bodySealed).not.toContain('Mercadito');

    // A later message: the note is context, read from its stored words, not heard again.
    calls = [];
    await ingestDelivery(db(), parseDelivery(delivery({ id: 'wamid.v2', type: 'text', text: { body: 'Gracias' } })));
    expect(await answerWithRoxi(db(), WA, { ask, fetcher, wait: noWait })).toBe('answered');
    expect(seen[1]?.conversation).toContain(`Cliente: [voice message, transcribed] ${SPOKEN}`);
    expect(seen[1]?.message).toBe('Gracias');
    expect(calls.some((c) => c.url === STT)).toBe(false);
  });

  it('tells her plainly when a note could not be heard, and stores no words for it', async () => {
    await roxiOn();
    stt = { status: 500, text: '' };
    await ingestDelivery(db(), parseDelivery(voiceNote('wamid.v3', 'media-voice-3')));
    const { seen, ask } = asking();

    expect(await answerWithRoxi(db(), WA, { ask, fetcher, wait: noWait })).toBe('answered');
    expect(seen[0]?.message).toBe('[sent a voice message you could not hear; ask them to write it or send it again]');
    const [row] = await db().select().from(whatsappMessages).where(eq(whatsappMessages.waMessageId, 'wamid.v3'));
    expect(row?.bodySealed).toBeNull();

    // Later, the old note is only noted, without asking about it again.
    await ingestDelivery(db(), parseDelivery(delivery({ id: 'wamid.v4', type: 'text', text: { body: 'Hola' } })));
    expect(await answerWithRoxi(db(), WA, { ask, fetcher, wait: noWait })).toBe('answered');
    expect(seen[1]?.conversation).toContain('Cliente: [sent a voice message you could not hear]');
    expect(seen[1]?.conversation).not.toContain('ask them to write it');
  });

  it('does not download a note larger than the limit, nor send it to ElevenLabs', async () => {
    await roxiOn();
    reportedSize = WHATSAPP_RULES.heardNoteMaxBytes + 1;
    await ingestDelivery(db(), parseDelivery(voiceNote('wamid.v5', 'media-voice-5')));
    const { seen, ask } = asking();

    expect(await answerWithRoxi(db(), WA, { ask, fetcher, wait: noWait })).toBe('answered');
    expect(seen[0]?.message).toContain('could not hear');
    expect(calls.some((c) => c.url.endsWith('/content'))).toBe(false);
    expect(calls.some((c) => c.url === STT)).toBe(false);
  });

  it('hears only the newest few notes of one answer', async () => {
    await roxiOn();
    const total = WHATSAPP_RULES.heardNotesPerAnswer + 1;
    // One after another, so they are stored in this order.
    await Array.from({ length: total }, (_, i) => i + 1).reduce(async (previous, n) => {
      await previous;
      await ingestDelivery(db(), parseDelivery(voiceNote(`wamid.many${n}`, `media-many-${n}`)));
    }, Promise.resolve());
    const { seen, ask } = asking();

    expect(await answerWithRoxi(db(), WA, { ask, fetcher, wait: noWait })).toBe('answered');
    expect(calls.filter((c) => c.url === STT)).toHaveLength(WHATSAPP_RULES.heardNotesPerAnswer);
    expect(calls.some((c) => c.url === 'https://api.dualhook.com/v25.0/media-many-1')).toBe(false);
    const lines = seen[0]!.message.split('\n');
    expect(lines).toHaveLength(total);
    expect(lines[0]).toContain('could not hear');
    expect(lines.slice(1).every((line) => line === `[voice message, transcribed] ${SPOKEN}`)).toBe(true);
  });

  it('a voice note is never taken for a listing photo', async () => {
    configure(READY);
    await ingestDelivery(db(), parseDelivery(voiceNote('wamid.v6', 'media-voice-6')));
    expect(await waitingPhotos(db(), WA)).toEqual([]);
  });

  it('stays silent while Roxi is off: nothing is fetched or transcribed', async () => {
    configure(READY);
    await ingestDelivery(db(), parseDelivery(voiceNote('wamid.v7', 'media-voice-7')));
    const { seen, ask } = asking();
    expect(await answerWithRoxi(db(), WA, { ask, fetcher, wait: noWait })).toBe('off');
    expect(seen).toEqual([]);
    expect(calls).toEqual([]);
  });
});
