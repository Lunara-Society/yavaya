import 'server-only';
import { and, desc, eq, gte, isNull, lt, or, sql } from 'drizzle-orm';
import type { Executor } from '@/server/db/client';
import { whatsappContacts, whatsappMessages } from '@/server/db/schema';
import { serverEnv } from '@/config/env';
import { WHATSAPP_RULES } from '@/config/business-rules';
import { seal, unsealAny, usableKey } from '@/server/security/sealed-text';
import { requirePermission, type AuthContext } from '@/server/domains/access/authorize';
import { recordAudit } from '@/server/domains/audit/service';
import { isFlagEnabled, setFlag } from '@/server/domains/platform/settings';
import { signedConversationUrl } from '@/server/domains/roxi/service';
import { roxiPlatformStatus } from '@/server/domains/roxi/status';
import { createTranslator } from '@/i18n';
import { errors } from '@/server/errors';
import { sendText, whatsappAvailability } from './service';
import { whatsappLookup, type Lookup } from './lookup';
import { deliverVoice, isOwner, recipientForOwner, saveContactForOwner, sendVoiceForOwner, speak } from './owner';
import { estimateSeconds, spokenReply, withoutCues } from './voice-delivery';
import { countryOfNumber, speechNotes, type NumberCountry } from './region';
import { downloadPhotos, draftListingFromWhatsapp, waitingPhotos, whatsappSeller, type DownloadedPhoto } from './listing';
import { hearVoiceNote } from './voice-in';
import { sha256 } from '@/server/security/crypto';
import { writtenAnswer, type Written } from './written';
import { countRoxiHelp } from '@/server/domains/roxi/help-stats';
import sharp from 'sharp';

/**
 * Roxi answering on Yavaya's WhatsApp.
 *
 * When someone writes to the number, Roxi (a separate, text-only ElevenLabs
 * agent whose instructions keep her to Yavaya topics) may answer, as Yavaya's
 * assistant, never as a person. She never writes first: only an answer to a
 * message, inside WhatsApp's 24 hours. She stays out of a conversation:
 *
 * - when the owner has her switched off (`whatsapp.roxi` flag; until it is first
 *   used, WHATSAPP_ROXI_DEFAULT decides, and unset means off);
 * - for a while after a person on the team wrote in it (from the phone or the inbox);
 * - when someone paused her for that conversation;
 * - after she handed it to the team, until someone lets her back in.
 *
 * Her answers are stored and shown in the inbox marked as hers, and each one is
 * audited without its text.
 */

const FLAG = 'whatsapp.roxi';
const PURPOSE = 'whatsapp.message';
const HANDOVER = '[[EQUIPO]]';

function keys(): Array<string | null> {
  const env = serverEnv();
  return [usableKey(env.WHATSAPP_KEY), usableKey(env.WHATSAPP_KEY_PREVIOUS)];
}

function open(sealed: string | null): string | null {
  if (!sealed) return null;
  try {
    return unsealAny(keys(), PURPOSE, sealed);
  } catch {
    return null;
  }
}

/** Everything Roxi needs to be able to answer, whether or not she is switched on. */
export function roxiWhatsappReady(): { ready: boolean; missing: string[] } {
  const env = serverEnv();
  const missing = [
    whatsappAvailability().reply ? '' : 'WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID',
    env.WHATSAPP_ROXI_AGENT_ID ? '' : 'WHATSAPP_ROXI_AGENT_ID',
    env.ELEVENLABS_API_KEY ? '' : 'ELEVENLABS_API_KEY',
  ].filter(Boolean);
  return { ready: missing.length === 0, missing };
}

export async function roxiWhatsappOn(executor: Executor): Promise<boolean> {
  return roxiWhatsappReady().ready && (await isFlagEnabled(executor, FLAG, serverEnv().WHATSAPP_ROXI_DEFAULT === 'on'));
}

/** The owner's switch. Turning it on is refused while something she needs is missing. */
export async function setRoxiWhatsapp(executor: Executor, actor: AuthContext | null, on: boolean): Promise<void> {
  const who = await requirePermission(executor, actor, 'whatsapp.roxi');
  if (on && !roxiWhatsappReady().ready) throw errors.conflict('whatsapp.error.roxi_not_ready');
  await setFlag(executor, { key: FLAG, enabled: on, adminUserId: who.userId });
}

export async function roxiWhatsappSwitch(executor: Executor): Promise<boolean> {
  return isFlagEnabled(executor, FLAG, serverEnv().WHATSAPP_ROXI_DEFAULT === 'on');
}

// --- Asking Roxi --------------------------------------------------------------------

export type AskRoxi = (input: {
  customerName: string;
  conversation: string;
  message: string;
  lookup?: Lookup;
  /** The person is the owner (their number is in WHATSAPP_OWNER_WA_IDS): she is told, and has their tools. */
  owner?: boolean;
  /** The owner's tools, by the names configured on the agent; absent for everyone else. */
  ownerTools?: Record<string, Lookup>;
  /** Where the person's number is from, so her words (never her accent) fit them. */
  country?: NumberCountry | null;
  /**
   * Selling from WhatsApp (whatsapp/listing.ts): `linked` says whether the
   * number is tied to an account with the flagship; `draft` answers her
   * `draft_listing` tool; `photos` are the member's photos waiting for a
   * draft, shown to her with the message when `attach` can put them in the
   * conversation.
   */
  selling?: {
    linked: boolean;
    draft?: Lookup;
    photos?: DownloadedPhoto[];
    attach?: (conversationId: string, photos: DownloadedPhoto[]) => Promise<string[]>;
  };
  /**
   * Photos anyone sent with the messages she answers, for her to see (owner's
   * request, 18 December 2026): a letter to read, a plant, a price tag. Used
   * when there are no photos waiting for a listing.
   */
  seeing?: {
    photos: DownloadedPhoto[];
    attach: (conversationId: string, photos: DownloadedPhoto[]) => Promise<string[]>;
  };
}) => Promise<string | null>;

/** The little of a WebSocket the conversation needs, so a test can stand in for ElevenLabs. */
export type RoxiSocket = {
  send(data: string): void;
  close(): void;
  addEventListener(type: 'open' | 'message' | 'error' | 'close', listener: (event: { data?: unknown }) => void): void;
};

/** The name of the agent's look-up tool, as configured on the WhatsApp agent at ElevenLabs. */
export const LOOKUP_TOOL = 'search_yavaya_public';
/** The owner's tools, as configured on the WhatsApp agent at ElevenLabs (owner.ts answers them). */
export const OWNER_TOOLS = { recipient: 'get_recipient', voice: 'send_voice_message', save: 'save_contact' } as const;
/** A member's listing draft from WhatsApp, as configured on the agent (listing.ts answers it). */
export const LISTING_TOOL = 'draft_listing';

type AgentEvent = {
  type?: string;
  conversation_initiation_metadata_event?: { conversation_id?: unknown };
  ping_event?: { event_id?: number };
  agent_response_event?: { agent_response?: unknown };
  client_tool_call?: { tool_name?: unknown; tool_call_id?: unknown; parameters?: unknown };
};

/**
 * One exchange on an open socket: the earlier messages go in as context, the
 * newest as the person's message, and her answer comes back.
 *
 * She may look something up first (the agent's `search_yavaya_public` tool, answered
 * here with what a visitor to the public pages would see). An answer is
 * therefore not taken the instant it arrives: it is held for a moment, and if
 * a look-up follows, the words before it ("déjame buscar") are dropped and the
 * answer after the result is the one kept. Any failure or a slow answer gives
 * null, and then nothing is sent.
 */
export function converse(
  socket: RoxiSocket,
  input: Parameters<AskRoxi>[0],
  options: { timeoutMs?: number; settleMs?: number } = {},
): Promise<string | null> {
  const settleMs = options.settleMs ?? WHATSAPP_RULES.roxiSettleMs;
  return new Promise<string | null>((resolve) => {
    let finished = false;
    let asked = false;
    let lookups = 0;
    let pending = 0;
    let held: ReturnType<typeof setTimeout> | null = null;
    const finish = (answer: string | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      if (held) clearTimeout(held);
      try {
        socket.close();
      } catch {
        // already closed
      }
      resolve(answer);
    };
    const timer = setTimeout(() => finish(null), options.timeoutMs ?? 45_000);
    const send = (payload: unknown) => {
      try {
        socket.send(JSON.stringify(payload));
      } catch {
        finish(null);
      }
    };
    socket.addEventListener('open', () => {
      send({
        type: 'conversation_initiation_client_data',
        conversation_config_override: { conversation: { text_only: true } },
        dynamic_variables: {
          customer_name: input.customerName,
          conversation: input.conversation || '(no earlier messages)',
          platform_status: roxiPlatformStatus(createTranslator('es')),
          // Decided by the number the message came from, never by what it says.
          is_owner: input.owner ? 'yes' : 'no',
          // From the number's country code too: the words she picks, not how she sounds.
          customer_country: input.country?.name ?? 'unknown',
          customer_speech: speechNotes(input.country ?? null),
          // Selling from WhatsApp: whether this number may (tied to an account), and how many of their photos wait for a draft.
          member_selling: input.selling?.linked ? 'yes' : 'no',
          photos_waiting: String(input.selling?.photos?.length ?? 0),
        },
      });
    });
    socket.addEventListener('message', (event) => {
      let data: AgentEvent;
      try {
        data = JSON.parse(String(event.data)) as AgentEvent;
      } catch {
        return;
      }
      if (data.type === 'conversation_initiation_metadata' && !asked) {
        asked = true;
        const forListing = input.selling?.photos ?? [];
        const photos = forListing.length > 0 ? forListing : input.seeing?.photos ?? [];
        const attach = forListing.length > 0 ? input.selling?.attach : input.seeing?.attach;
        const conversationId = data.conversation_initiation_metadata_event?.conversation_id;
        if (photos.length === 0 || !attach || typeof conversationId !== 'string') {
          send({ type: 'user_message', text: input.message });
          return;
        }
        // Her eyes on the photos, as on the website. If they cannot go in, she is told they came.
        const came = forListing.length > 0 ? 'from the member are waiting for a listing' : 'came with these messages';
        void attach(conversationId, photos)
          .catch(() => [] as string[])
          .then((fileIds) => {
            if (finished) return;
            if (fileIds.length === 0) send({ type: 'user_message', text: `${input.message}\n(${photos.length} photo(s) ${came}; you cannot see them.)` });
            else send({ type: 'multimodal_message', text: { type: 'user_message', text: input.message }, files: fileIds.map((file_id) => ({ type: 'file_input', file_id })) });
          });
      } else if (data.type === 'ping') {
        send({ type: 'pong', event_id: data.ping_event?.event_id });
      } else if (data.type === 'client_tool_call') {
        const call = data.client_tool_call;
        const id = typeof call?.tool_call_id === 'string' ? call.tool_call_id : null;
        if (!id) return;
        // Whatever she said before looking is not the answer.
        if (held) clearTimeout(held);
        held = null;
        const reply = (result: string, isError: boolean) => send({ type: 'client_tool_result', tool_call_id: id, result, is_error: isError });
        const name = typeof call?.tool_name === 'string' ? call.tool_name : '';
        const tool = name === LOOKUP_TOOL ? input.lookup : name === LISTING_TOOL ? input.selling?.draft : input.ownerTools?.[name];
        if (!tool && name === LISTING_TOOL) return reply(JSON.stringify({ error: 'not_linked' }), true);
        if (!tool) return reply(JSON.stringify({ error: name in (input.ownerTools ?? {}) || Object.values(OWNER_TOOLS).includes(name as never) ? 'not_allowed' : 'unknown_tool' }), true);
        lookups += 1;
        if (lookups > WHATSAPP_RULES.roxiLookupsPerAnswer) return reply(JSON.stringify({ error: 'too_many_lookups' }), true);
        const parameters = call?.parameters && typeof call.parameters === 'object' ? (call.parameters as Record<string, unknown>) : {};
        pending += 1;
        void tool(parameters)
          .catch(() => JSON.stringify({ error: 'lookup_failed' }))
          .then((result) => {
            pending -= 1;
            if (!finished) reply(result, false);
          });
      } else if (data.type === 'agent_response') {
        const answer = data.agent_response_event?.agent_response;
        if (!asked || typeof answer !== 'string' || !answer.trim() || pending > 0) return;
        if (held) clearTimeout(held);
        held = setTimeout(() => finish(answer), settleMs);
      }
    });
    socket.addEventListener('error', () => finish(null));
    socket.addEventListener('close', () => finish(null));
  });
}

/** One text-only conversation with the WhatsApp agent over ElevenLabs' WebSocket. */
export const askRoxiOverWebSocket: AskRoxi = async (input) => {
  const agentId = serverEnv().WHATSAPP_ROXI_AGENT_ID;
  if (!agentId) return null;
  const url = await signedConversationUrl(agentId).catch(() => null);
  if (!url) return null;
  return converse(new WebSocket(url) as unknown as RoxiSocket, input);
};

// --- Answering -------------------------------------------------------------------------

/** How a message reads in Roxi's context: its words, or what kind of thing it was. */
function line(direction: string, kind: string, text: string | null): string {
  if (direction === 'out') return `Yavaya: ${text ?? (kind === 'audio' ? '[sent a voice message]' : said(kind, null))}`;
  // An older note she could not hear is only noted: asking about it again is for the newest messages.
  return `Cliente: ${kind === 'audio' && !text ? '[sent a voice message you could not hear]' : said(kind, text)}`;
}

/**
 * One message from the person, for Roxi. A voice note's words are its
 * transcript (whatsapp/voice-in.ts), marked so she knows it was spoken. One
 * that could not be heard says so and what to do, in the message itself (as
 * the photo notice does), so the agent's instructions need no change for it
 * and she asks rather than guesses.
 */
function said(kind: string, text: string | null): string {
  if (kind === 'audio') return text ? `[voice message, transcribed] ${text}` : '[sent a voice message you could not hear; ask them to write it or send it again]';
  if (text) return text;
  const what = kind === 'other' ? 'a message WhatsApp could not show' : kind === 'image' ? 'a photo' : `a ${kind}`;
  return `[sent ${what}]`;
}

type MessageRow = typeof whatsappMessages.$inferSelect;

/**
 * Hears the voice notes among the messages she is about to answer: each is
 * transcribed once (the answer was claimed above, so a second call for the same
 * messages stops before this), and its words are sealed onto its row, so the
 * inbox and later answers read them without paying to hear it again. Only the
 * newest few are heard (`heardNotesPerAnswer`); the rest read as not heard.
 */
async function hearVoiceNotes(executor: Executor, rows: MessageRow[], fetcher?: typeof fetch): Promise<Map<string, string>> {
  const heard = new Map<string, string>();
  const notes = rows.filter((m) => m.direction === 'in' && m.kind === 'audio' && m.mediaId && !m.bodySealed).slice(-WHATSAPP_RULES.heardNotesPerAnswer);
  const [current] = keys();
  await Promise.all(
    notes.map(async (note) => {
      const words = await hearVoiceNote({ mediaId: note.mediaId!, mime: note.mediaMime ?? 'audio/ogg' }, fetcher);
      if (!words) return;
      heard.set(note.id, words);
      if (!current) return;
      await executor
        .update(whatsappMessages)
        .set({ bodySealed: seal(current, PURPOSE, words) })
        .where(and(eq(whatsappMessages.id, note.id), isNull(whatsappMessages.bodySealed)));
    }),
  );
  return heard;
}

/**
 * Puts photos in her conversation, as the website's panel does, so she can
 * see them (what a member sells, or whatever anyone shows her): each one made small (a listing photo
 * does not need more to be read) and uploaded with Yavaya's ElevenLabs key,
 * which this agent requires. Returns the file ids that went in.
 */
async function attachPhotos(conversationId: string, photos: DownloadedPhoto[], fetcher: typeof fetch = fetch): Promise<string[]> {
  const key = serverEnv().ELEVENLABS_API_KEY;
  if (!key) return [];
  const ids: string[] = [];
  for (const photo of photos) {
    const small = await sharp(photo.body).rotate().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer().catch(() => null);
    if (!small) continue;
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(small)], { type: 'image/jpeg' }), 'foto.jpg');
    const response = await fetcher(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(conversationId)}/files`, {
      method: 'POST',
      headers: { 'xi-api-key': key },
      body: form,
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    const body = response?.ok ? ((await response.json().catch(() => null)) as { file_id?: unknown } | null) : null;
    if (typeof body?.file_id === 'string') ids.push(body.file_id);
  }
  return ids;
}

/**
 * Her answer as a voice note in her own voice, for someone who sent one, within
 * the limits in WHATSAPP_RULES (roxiVoiceReplies*). Null when it is not made, is
 * too long, is past a limit or did not go out: then the answer goes as text.
 */
async function answerInVoice(executor: Executor, waId: string, raw: string, fetcher?: typeof fetch): Promise<{ waMessageId: string; said: string; links: string[] } | null> {
  const { spoken, links } = spokenReply(raw);
  if (!spoken || spoken.length > WHATSAPP_RULES.roxiVoiceReplyMaxLength || estimateSeconds(spoken, 'es') > WHATSAPP_RULES.voiceNoteMaxSeconds) return null;
  const hers = and(eq(whatsappMessages.kind, 'audio'), eq(whatsappMessages.byRoxi, true), eq(whatsappMessages.direction, 'out'));
  const since = (hours: number) => new Date(Date.now() - hours * 3_600_000);
  const [here] = await executor.select({ n: sql<number>`count(*)::int` }).from(whatsappMessages)
    .where(and(hers, eq(whatsappMessages.waId, waId), gte(whatsappMessages.sentAt, since(1))));
  if ((here?.n ?? 0) >= WHATSAPP_RULES.roxiVoiceRepliesPerHour) return null;
  const [everywhere] = await executor.select({ n: sql<number>`count(*)::int` }).from(whatsappMessages)
    .where(and(hers, gte(whatsappMessages.sentAt, since(24))));
  if ((everywhere?.n ?? 0) >= WHATSAPP_RULES.roxiVoiceRepliesPerDay) return null;
  // Spanish, in Cristina's voice, as on both of Roxi's agents.
  const voice = await speak(spoken, 'es', fetcher);
  if (!voice) return null;
  const waMessageId = await deliverVoice(executor, waId, voice, fetcher);
  return waMessageId ? { waMessageId, said: withoutCues(spoken), links } : null;
}

export type RoxiOutcome = 'off' | 'paused' | 'window_closed' | 'already_answered' | 'limit' | 'no_answer' | 'send_failed' | 'answered' | 'handed_over';

/** Whether ElevenLabs answered the last time it was asked, and until when it is not asked again. */
const voice = { silent: false, until: 0 };

type Deps = { ask?: AskRoxi; fetcher?: typeof fetch; wait?: (ms: number) => Promise<void> };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function quiet(contact: { needsTeam: boolean; roxiPausedUntil: Date | null }): boolean {
  return contact.needsTeam || (contact.roxiPausedUntil !== null && contact.roxiPausedUntil > new Date());
}

/**
 * Answers the newest messages in one conversation, if Roxi should. Called after
 * a delivery is stored; safe to call more than once for the same message.
 */
export async function answerWithRoxi(executor: Executor, waId: string, deps: Deps = {}): Promise<RoxiOutcome> {
  if (!(await roxiWhatsappOn(executor))) return 'off';
  // A short wait, so several messages sent in a row get one answer: if a newer
  // message arrives meanwhile, the claim below fails here and its own call answers.
  await (deps.wait ?? sleep)(WHATSAPP_RULES.roxiWaitSeconds * 1000);

  const [contact] = await executor.select().from(whatsappContacts).where(eq(whatsappContacts.waId, waId)).limit(1);
  if (!contact?.lastInboundAt) return 'off';
  // The owner's own chat is never paused for the team (they are the team), nor left handed over.
  const owner = isOwner(waId);
  if (!owner && quiet(contact)) return 'paused';
  if (contact.lastInboundAt.getTime() + WHATSAPP_RULES.replyWindowHours * 3_600_000 < Date.now()) return 'window_closed';

  // Claim the newest message from the person, once, by when Yavaya stored it
  // (in SQL, at the database's microsecond precision, unlike WhatsApp's whole
  // seconds): two deliveries racing here answer once. A message arriving while
  // she thinks is newer, so its own call answers it afterwards.
  const newest = sql`(select max(m.created_at) from whatsapp_messages m where m.wa_id = ${waId} and m.direction = 'in')`;
  const claimed = await executor
    .update(whatsappContacts)
    .set({ roxiAnsweredThrough: newest })
    .where(and(eq(whatsappContacts.waId, waId), sql`${newest} is not null`, or(isNull(whatsappContacts.roxiAnsweredThrough), lt(whatsappContacts.roxiAnsweredThrough, newest))))
    .returning({ waId: whatsappContacts.waId });
  if (claimed.length === 0) return 'already_answered';

  const [recent] = await executor
    .select({ n: sql<number>`count(*)::int` })
    .from(whatsappMessages)
    .where(and(eq(whatsappMessages.waId, waId), eq(whatsappMessages.byRoxi, true), gte(whatsappMessages.sentAt, new Date(Date.now() - 3_600_000))));
  const most = owner ? WHATSAPP_RULES.ownerMaxAnswersPerHour : WHATSAPP_RULES.roxiMaxAnswersPerHour;
  // Her own answers cost nothing: past the paid ones, she goes on by herself instead of trying ElevenLabs again.
  const silent = !deps.ask && voice.silent && (voice.until > Date.now() || (recent?.n ?? 0) >= most);
  if ((recent?.n ?? 0) >= (silent ? Math.max(most, WHATSAPP_RULES.writtenMaxAnswersPerHour) : most)) return 'limit';

  const rows = (
    await executor
      .select()
      .from(whatsappMessages)
      .where(eq(whatsappMessages.waId, waId))
      // In the order Yavaya stored them: WhatsApp's timestamps are whole seconds,
      // so a reply sent a moment ago could otherwise sort after a newer message.
      .orderBy(desc(whatsappMessages.createdAt))
      .limit(WHATSAPP_RULES.roxiContextMessages)
  ).reverse();
  // The person's messages since the last answer are what she answers; the rest is context.
  let split = rows.length;
  while (split > 0 && rows[split - 1]!.direction === 'in') split -= 1;
  if (split === rows.length) return 'already_answered';
  const context = rows.slice(0, split).map((m) => line(m.direction, m.kind, open(m.bodySealed)));
  const heard = await hearVoiceNotes(executor, rows.slice(split), deps.fetcher);
  const latest = rows.slice(split).map((m) => said(m.kind, heard.get(m.id) ?? open(m.bodySealed)));

  // Selling from WhatsApp: a number tied to an account with the flagship, and the photos waiting for a draft.
  const seller = await whatsappSeller(executor, contact);
  const fresh = new Set(rows.slice(split).map((m) => m.id));
  const waiting = seller ? await waitingPhotos(executor, waId) : [];
  // The funnel's first step, once per batch: every waiting photo arrived with the messages answered now.
  if (waiting.length > 0 && waiting.every((photo) => fresh.has(photo.messageId))) await countRoxiHelp(executor, 'listing_photos');
  const photos = waiting.length ? await downloadPhotos(waiting, deps.fetcher) : [];
  // Anyone else's photos, only those sent with the messages answered now, so she sees each once.
  const shown = seller ? [] : (await waitingPhotos(executor, waId)).filter((photo) => fresh.has(photo.messageId));
  const seen = shown.length ? await downloadPhotos(shown, deps.fetcher) : [];
  // Each photo goes into one draft: once a draft took them, a second call in the same answer adds none.
  let unused = photos;
  const draft = async (parameters: Record<string, unknown>) => {
    const result = await draftListingFromWhatsapp(executor, { userId: seller!.userId, waId, parameters, photos: unused, fetcher: deps.fetcher });
    if ((JSON.parse(result) as { ok?: boolean }).ok) unused = [];
    return result;
  };

  const country = await countryOfNumber(executor, waId);
  const spoken = silent ? null : await (deps.ask ?? askRoxiOverWebSocket)({
    customerName: open(contact.nameSealed) ?? '',
    country,
    conversation: context.join('\n'),
    message: latest.join('\n'),
    lookup: (parameters) => whatsappLookup(executor, parameters),
    selling: seller
      ? {
          linked: true,
          photos,
          attach: (conversationId, list) => attachPhotos(conversationId, list, deps.fetcher),
          draft,
        }
      : { linked: false },
    ...(seen.length ? { seeing: { photos: seen, attach: (conversationId: string, list: DownloadedPhoto[]) => attachPhotos(conversationId, list, deps.fetcher) } } : {}),
    owner,
    ownerTools: owner
      ? {
          [OWNER_TOOLS.recipient]: (parameters) => recipientForOwner(executor, waId, parameters),
          [OWNER_TOOLS.voice]: (parameters) => sendVoiceForOwner(executor, waId, parameters, { fetcher: deps.fetcher }),
          [OWNER_TOOLS.save]: (parameters) => saveContactForOwner(executor, waId, parameters),
        }
      : undefined,
  });
  if (!deps.ask && !silent) Object.assign(voice, { silent: !spoken, until: spoken ? 0 : Date.now() + WHATSAPP_RULES.askAgainAfterMinutes * 60_000 });
  const plainly = (m: MessageRow): Written => ({ direction: m.direction, kind: m.kind, text: heard.get(m.id) ?? open(m.bodySealed), at: m.sentAt });
  const own = spoken ? null : await writtenAnswer(executor, { earlier: rows.slice(0, split).map(plainly), latest: rows.slice(split).map(plainly), country, chat: sha256(waId) });
  const raw = spoken ?? (own ? `${own.text}${own.handover ? HANDOVER : ''}` : null);
  if (!raw) return 'no_answer';
  // The owner's own chat is never handed to the team: they are the team.
  const handover = !owner && raw.includes(HANDOVER);
  // Delivery cues ("[warmly]") are for her voice only; a written reply never carries one.
  const text = raw
    .split(HANDOVER)
    .join('')
    .replace(/\[[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]{2,32}\]\s*/g, '')
    .trim()
    .slice(0, WHATSAPP_RULES.replyMaxLength);

  // Someone on the team may have stepped in while she was thinking.
  const [now] = await executor.select().from(whatsappContacts).where(eq(whatsappContacts.waId, waId)).limit(1);
  if (!now || (!owner && quiet(now))) return 'paused';

  // A voice note is answered with one when it can be (owner's request, 18 December 2026); its links follow in writing.
  const voiced = !handover && rows[rows.length - 1]?.kind === 'audio'
    ? await answerInVoice(executor, waId, raw.split(HANDOVER).join(''), deps.fetcher)
    : null;
  const written = voiced ? voiced.links.join('\n') : text;
  let waMessageId: string | null = null;
  if (written) {
    waMessageId = await sendText(waId, written, deps.fetcher);
    if (!waMessageId && !voiced) return 'send_failed';
  }
  const [current] = keys();
  const sentAt = new Date();
  await executor.transaction(async (tx) => {
    if (voiced) {
      await tx
        .insert(whatsappMessages)
        .values({ waMessageId: voiced.waMessageId, waId, direction: 'out', kind: 'audio', bodySealed: current ? seal(current, PURPOSE, voiced.said) : null, status: 'sent', byRoxi: true, sentAt })
        .onConflictDoNothing({ target: whatsappMessages.waMessageId });
    }
    if (waMessageId) {
      await tx
        .insert(whatsappMessages)
        .values({ waMessageId, waId, direction: 'out', kind: 'text', bodySealed: current ? seal(current, PURPOSE, written) : null, status: 'sent', byRoxi: true, sentAt })
        .onConflictDoNothing({ target: whatsappMessages.waMessageId });
    }
    await tx
      .update(whatsappContacts)
      .set({
        ...(waMessageId || voiced ? { lastMessageAt: sentAt } : {}),
        // A conversation she handed over stays marked unread, so the team sees it.
        ...(handover ? { needsTeam: true, unread: sql`greatest(${whatsappContacts.unread}, 1)` } : {}),
      })
      .where(eq(whatsappContacts.waId, waId));
    await recordAudit(tx, {
      actorType: 'system',
      actorUserId: null,
      action: handover ? 'whatsapp.roxi_handover' : 'whatsapp.roxi_reply',
      subjectType: 'whatsapp_contact',
      subjectId: waId,
      ...(voiced ? { metadata: { voice: true } } : own ? { metadata: { written: true } } : {}),
    });
  });
  return handover ? 'handed_over' : 'answered';
}
