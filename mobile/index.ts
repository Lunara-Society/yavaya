import './src/core/t0';
// Node.js functions three.js expects and React Native lacks (AX-D054); before anything else loads.
import './src/core/shims';
// Keeps the last fatal JavaScript error for the crash report (AX-D053); installed before the app loads.
import './src/diagnostics/recorder';
import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
