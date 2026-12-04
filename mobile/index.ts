import './src/core/t0';
// Keeps the last fatal JavaScript error for the crash report (AX-D053); installed before the app loads.
import './src/diagnostics/recorder';
import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
