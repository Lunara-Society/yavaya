/**
 * Whether this telephone rings with what happens on Yavaya, and turning it on and off (docs/ALERTS.md). The permission is
 * asked only when they press the button: asked for on its own, people say no and it cannot be asked again.
 */
export type PhoneState = 'none' | 'install' | 'blocked' | 'on' | 'off';

const WORKER = '/sw.js';
/** Matches "iPhone; CPU" and "iPad"; rejects "Android". Tester: https://regex101.com/?flavor=javascript&regex=iPhone%7CiPad%7CiPod */
const APPLE = /iPhone|iPad|iPod/;
const canRing = (): boolean => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const post = (body: object): Promise<Response> => fetch('/api/push', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

async function current(): Promise<PushSubscription | null> {
  const worker = await navigator.serviceWorker.getRegistration('/');
  return (await worker?.pushManager.getSubscription()) ?? null;
}

export async function phoneState(): Promise<PhoneState> {
  if (!canRing()) return APPLE.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  const phone = Notification.permission === 'granted' ? await current() : null;
  if (!phone) return 'off';
  // It may ring for somebody else who used this telephone before: the server takes it away from them and says so.
  const { here } = (await (await post({ do: 'here', endpoint: phone.endpoint })).json()) as { here?: boolean };
  return here ? 'on' : 'off';
}

/** Asks for the permission, and rings once. `rang` is false when the first alert could not be sent yet. */
export async function turnOn(): Promise<{ state: PhoneState; rang: boolean }> {
  if ((await Notification.requestPermission()) !== 'granted') return { state: Notification.permission === 'denied' ? 'blocked' : 'off', rang: false };
  const { key } = (await (await fetch('/api/push', { credentials: 'same-origin' })).json()) as { key?: string };
  if (!key) throw new Error('alerts not available');
  await navigator.serviceWorker.register(WORKER);
  const worker = await navigator.serviceWorker.ready;
  const subscribe = () => worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  // An address given to other keys of ours is of no use any more.
  const phone = await subscribe().catch(async () => { await (await worker.pushManager.getSubscription())?.unsubscribe(); return subscribe(); });
  const answer = (await (await post({ do: 'save', phone: phone.toJSON() })).json()) as { ok: boolean; rang?: boolean };
  if (!answer.ok) throw new Error('alerts not saved');
  return { state: 'on', rang: answer.rang === true };
}

export async function turnOff(): Promise<void> {
  const phone = await current();
  if (!phone) return;
  await post({ do: 'forget', endpoint: phone.endpoint });
  await phone.unsubscribe();
}
