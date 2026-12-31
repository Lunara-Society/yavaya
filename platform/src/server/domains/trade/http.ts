import 'server-only';
import { MEDIA_RULES } from '@/config/business-rules';
import { requestContext } from '@/server/auth/context';
import { errors } from '@/server/errors';
import { results, track } from './results';
import { tradeBoard } from './views';
import { tradeCommand } from './service';
import { fail } from './rules';

export function readTrade(actor: string, request: Request) {
  const params = new URL(request.url).searchParams;
  return params.get('view') === 'results' ? results(actor, params) : tradeBoard(actor, params);
}
export async function writeTrade(actor: string | null, request: Request, body?: Record<string, unknown>) {
  const multipart = request.headers.get('content-type')?.startsWith('multipart/form-data');
  const size = Number(request.headers.get('content-length') || 0);
  const files: Buffer[] = [];
  let command: unknown = body;
  if (multipart) {
    if (!actor) throw errors.unauthenticated();
    if (size > 3 * MEDIA_RULES.maxUploadBytes + 64000) fail('photos');
    const form = await request.formData();
    const value = form.get('command');
    if (typeof value !== 'string' || value.length > 30000) fail('invalid');
    try {
      command = JSON.parse(value);
    } catch {
      fail('invalid');
    }
    const photos = form.getAll('photos');
    if (photos.length > 3) fail('photos');
    for (const file of photos) {
      if (typeof file === 'string' || file.size > MEDIA_RULES.maxUploadBytes || !file.size) fail('photos');
      files.push(Buffer.from(await file.arrayBuffer()));
    }
  } else if (!body) {
    if (size > 32000 || !request.headers.get('content-type')?.includes('application/json')) fail('invalid');
    command = await request.json().catch(() => null);
  }
  if (command && typeof command === 'object' && 'action' in command && command.action === 'track') {
    await track(actor, command, actor ? undefined : ((await requestContext()).addressHash ?? 'guest'));
    return {};
  }
  return tradeCommand(actor, command, files);
}
