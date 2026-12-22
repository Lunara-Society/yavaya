/** Everything a phone does that a picture does not need: touch feedback, the voice, printing, alerts. */
const nothing = async (..._: unknown[]): Promise<any> => undefined;
/** Films and sounds stay silent and still: a player that never starts. */
const still = { play() {}, pause() {}, replay() {}, seekBy() {}, replace() {}, replaceAsync: nothing, release() {}, addListener: () => ({ remove() {} }), seekTo: nothing, currentTime: 0, duration: 0, status: 'idle', playing: false, muted: true, volume: 1, loop: false };
export const selectionAsync = nothing, impactAsync = nothing, notificationAsync = nothing;
export const ImpactFeedbackStyle = { Light: 'l', Medium: 'm' }, NotificationFeedbackType = { Success: 's', Warning: 'w' };
/** The phone's voice: silent, and for the plans with a paper or a conversation (`speaks`) it still goes from word to word. */
let saying = 0;
export const stop = async () => { saying += 1; };
export async function speak(text: string, { onBoundary, onDone }: { onBoundary?: (event: { charIndex: number }) => void; onDone?: () => void } = {}) {
  if (!plan().papers && !plan().speaks) return;
  saying += 1;
  const mine = saying;
  for (const { index } of text.matchAll(/\S+/g)) {
    onBoundary?.({ charIndex: index });
    await new Promise((resolve) => { setTimeout(resolve, 170); });
    if (saying !== mine) return;
  }
  onDone?.();
}
export const printToFileAsync = async () => ({ uri: 'file:///hoja.pdf' }), printAsync = nothing, shareAsync = nothing, isAvailableAsync = async () => true;
export const openBrowserAsync = nothing;
export const runtimeVersion = 'preview', updateId = null;
export const randomUUID = () => crypto.randomUUID();
export const getPermissionsAsync = async () => ({ granted: false, canAskAgain: true, status: 'undetermined' }), requestExactAlarmPermissionsAsync = async () => ({ granted: true }), requestPermissionsAsync = async () => ({ granted: true, status: 'granted' });
export const setNotificationHandler = nothing, setNotificationChannelAsync = nothing, scheduleNotificationAsync = async () => 'id', cancelScheduledNotificationAsync = nothing, getAllScheduledNotificationsAsync = async () => [];
export const addNotificationResponseReceivedListener = () => ({ remove: () => undefined }), getLastNotificationResponseAsync = async () => null, clearLastNotificationResponse = nothing;
export const AndroidImportance = { DEFAULT: 3, HIGH: 4 }, SchedulableTriggerInputTypes = { DAILY: 'daily', DATE: 'date', WEEKLY: 'weekly', TIME_INTERVAL: 'timeInterval' };
export const defineTask = () => undefined, isTaskDefined = () => true, isTaskRegisteredAsync = async () => false, registerTaskAsync = nothing, unregisterTaskAsync = nothing;
export const BackgroundTaskResult = { Success: 1, Failed: 2 };
export const requestMediaLibraryPermissionsAsync = async () => ({ granted: true }), requestCameraPermissionsAsync = async () => ({ granted: true });
export const launchImageLibraryAsync = async () => (plan().papers ? { canceled: false, assets: [{ uri: plan().papers!.at(0)!.uri }] } : { canceled: true, assets: [] }), launchCameraAsync = async () => ({ canceled: true, assets: [] });
export const useVideoPlayer = () => still, VideoView = () => null, useAudioPlayer = () => still, ImageManipulator = { manipulate: (uri: string) => ({ resize() { return this; }, crop() { return this; }, renderAsync: async () => ({ saveAsync: async () => ({ uri, width: 400, height: 400 }) }) }) }, SaveFormat = { JPEG: 'jpeg' };
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => ({}) }, getAssetByID = () => null, registerAsset = () => 0;
export default {};

export const setAudioModeAsync = async () => undefined;
/** A phone that hears and feels, for the plans that ask for one (`senses`): the plan says what it hears with SENSES.tell. */
const listeners = new Map<string, Array<(event: unknown) => void>>();
const senses = {
  feel: () => undefined, canListen: () => true, listen: nothing, enough: nothing, hush: nothing,
  addListener: (name: string, listener: (event: any) => void) => { listeners.set(name, [...(listeners.get(name) ?? []), listener]); return { remove: () => listeners.set(name, (listeners.get(name) ?? []).filter((other) => other !== listener)) }; },
  tell: (name: string, event: unknown) => listeners.get(name)?.forEach((listener) => listener(event)),
};
Object.assign(globalThis, { SENSES: senses });
type Plan = { senses?: boolean; speaks?: boolean; papers?: Array<{ uri: string } & Record<string, unknown>>; spanish?: string[] };
const plan = (): Plan => (globalThis as { PLAN?: Plan }).PLAN ?? {};
/** A phone that reads papers: each photo is the next one of the plan's, with its words already found. */
const reader = {
  read: async () => { await new Promise((resolve) => { setTimeout(resolve, 1200); }); const [paper] = plan().papers!.splice(0, 1); return paper; },
  knows: async () => false,
  translate: async (texts: string[]) => texts.map((text, i) => plan().spanish?.[i] ?? text),
};
export const PermissionsAndroid = { PERMISSIONS: { RECORD_AUDIO: 'mic', CAMERA: 'camera' }, RESULTS: { GRANTED: 'granted' }, request: async () => 'granted', check: async () => true };
export const requireOptionalNativeModule = (name: string) => (name === 'Senses' && plan().senses ? senses : name === 'Reader' && plan().papers ? reader : null), requireNativeModule = () => ({}), requireNativeView = () => () => null;
export const useEventListener = () => undefined, useEvent = (_: unknown, __: unknown, first: unknown) => first, useAudioPlayerStatus = () => ({ playing: false, currentTime: 0, duration: 0 }), createVideoPlayer = () => still, createAudioPlayer = () => still;
export const getNetworkStateAsync = async () => ({ type: 'WIFI', isConnected: true }), NetworkStateType = { WIFI: 'WIFI' }, useUpdates = () => ({ isUpdateAvailable: false, isUpdatePending: false, isChecking: false, isDownloading: false }), isEnabled = false, reloadAsync = nothing, checkForUpdateAsync = nothing, fetchUpdateAsync = nothing;
