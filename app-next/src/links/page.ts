import * as WebBrowser from 'expo-web-browser';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { marked } from './mark';

/** Opens a page of yavaya.lat over the app. Every page of ours is opened from here, so that Google Play's app always says that it is the one that comes. */
export const openPage = (path: string) => WebBrowser.openBrowserAsync(marked(path.startsWith('http') ? path : `${SERVER_URL}${path}`));
