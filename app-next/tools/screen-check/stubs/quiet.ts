/** Everything a phone does that a picture does not need: touch feedback, the voice, printing, alerts. */
const nothing = async (..._: unknown[]): Promise<any> => undefined;
/** Films and sounds stay silent and still: a player that never starts. */
const still = { play() {}, pause() {}, replay() {}, seekBy() {}, replace() {}, replaceAsync: nothing, release() {}, addListener: () => ({ remove() {} }), seekTo: nothing, currentTime: 0, duration: 0, status: 'idle', playing: false, muted: true, volume: 1, loop: false };
export const selectionAsync = nothing, impactAsync = nothing, notificationAsync = nothing;
export const ImpactFeedbackStyle = { Light: 'l', Medium: 'm' }, NotificationFeedbackType = { Success: 's', Warning: 'w' };
export const speak = nothing, stop = nothing;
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
export const launchImageLibraryAsync = async () => ({ canceled: true, assets: [] }), launchCameraAsync = async () => ({ canceled: true, assets: [] });
export const useVideoPlayer = () => still, VideoView = () => null, useAudioPlayer = () => still, ImageManipulator = { manipulate: (uri: string) => ({ resize() {}, renderAsync: async () => ({ saveAsync: async () => ({ uri, width: 400, height: 400 }) }) }) }, SaveFormat = { JPEG: 'jpeg' };
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => ({}) }, getAssetByID = () => null, registerAsset = () => 0;
export default {};

export const setAudioModeAsync = async () => undefined;
export const requireOptionalNativeModule = () => null, requireNativeModule = () => ({}), requireNativeView = () => () => null;
export const useEventListener = () => undefined, useEvent = (_: unknown, __: unknown, first: unknown) => first, useAudioPlayerStatus = () => ({ playing: false, currentTime: 0, duration: 0 }), createVideoPlayer = () => still, createAudioPlayer = () => still;
export const getNetworkStateAsync = async () => ({ type: 'WIFI', isConnected: true }), NetworkStateType = { WIFI: 'WIFI' }, useUpdates = () => ({ isUpdateAvailable: false, isUpdatePending: false, isChecking: false, isDownloading: false }), isEnabled = false, reloadAsync = nothing, checkForUpdateAsync = nothing, fetchUpdateAsync = nothing;
