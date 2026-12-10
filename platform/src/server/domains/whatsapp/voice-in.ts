import 'server-only';
import { serverEnv } from '@/config/env';
import { WHATSAPP_RULES } from '@/config/business-rules';
import { downloadMedia } from './service';

/**
 * Voice notes people send to Yavaya's WhatsApp, in words, so Roxi can answer
 * what they said (owner's request, 10 December 2026).
 *
 * The note is fetched through Yavaya's own WhatsApp connection (the same media
 * routes as listing photos) and sent to ElevenLabs speech-to-text, the provider
 * Roxi already runs on. Only the words come back; the audio is never stored by
 * Yavaya. Null whenever the note cannot be heard (no key, too large, a refusal,
 * nothing said): the caller tells Roxi a voice note came that she could not
 * hear, so she asks the person to write it, rather than guessing what it said.
 */

const SPEECH_TO_TEXT = 'https://api.elevenlabs.io/v1/speech-to-text';
/** A minute: a long note takes ElevenLabs a few seconds, and Roxi answers after the webhook has returned. */
const TRANSCRIBE_TIMEOUT_MS = 60_000;

/** WhatsApp's voice notes are Ogg Opus; ElevenLabs reads the format from the bytes, the name only labels it. */
function fileName(mime: string): string {
  if (mime.includes('ogg')) return 'voice.ogg';
  if (mime.includes('mp4') || mime.includes('aac')) return 'voice.m4a';
  if (mime.includes('mpeg')) return 'voice.mp3';
  if (mime.includes('amr')) return 'voice.amr';
  return 'voice';
}

export async function hearVoiceNote(note: { mediaId: string; mime: string }, fetcher: typeof fetch = fetch): Promise<string | null> {
  const key = serverEnv().ELEVENLABS_API_KEY;
  if (!key) return null;
  const file = await downloadMedia(note.mediaId, { type: 'audio/', fallbackMime: note.mime, maxBytes: WHATSAPP_RULES.heardNoteMaxBytes }, fetcher);
  if (!file) return null;

  const form = new FormData();
  form.append('model_id', WHATSAPP_RULES.transcribeModel);
  // Without this, sounds come back as words in brackets ("(laughter)"), which
  // Roxi would read as something the person said.
  form.append('tag_audio_events', 'false');
  form.append('file', new Blob([new Uint8Array(file.body)], { type: file.mime }), fileName(file.mime));
  const response = await fetcher(SPEECH_TO_TEXT, {
    method: 'POST',
    headers: { 'xi-api-key': key },
    body: form,
    signal: AbortSignal.timeout(TRANSCRIBE_TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) {
    // The status only, never the body: it could carry what the person said.
    console.warn(`whatsapp.voice_in status=${response?.status ?? 'no_response'}`);
    return null;
  }
  const result = (await response.json().catch(() => null)) as { text?: unknown } | null;
  const words = typeof result?.text === 'string' ? result.text.trim().slice(0, WHATSAPP_RULES.replyMaxLength) : '';
  return words || null;
}
