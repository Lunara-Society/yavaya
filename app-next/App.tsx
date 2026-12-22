import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../mobile/src/business/auth';
import { Safe } from './src/hub/Safe';
import { RoxiVoiceProvider } from './src/roxi/Voice';
import { Stage } from './src/Stage';

/** Yavaya Nueva shares the same sign-in and voice session across both scenes. */
export function App() {
  return (
    <SafeAreaProvider>
      {/* Whatever breaks outside the pages that look after themselves begins again, instead of leaving the phone black. */}
      <Safe place="app">
        <AuthProvider>
          <RoxiVoiceProvider>
            <StatusBar style="light" />
            <Stage />
          </RoxiVoiceProvider>
        </AuthProvider>
      </Safe>
    </SafeAreaProvider>
  );
}
