import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../mobile/src/business/auth';
import { Safe } from './src/hub/Safe';
import { RoxiVoiceProvider } from './src/roxi/Voice';
import { Stage } from './src/Stage';
import { AlphaGate } from './src/alpha/AlphaGate';

/** Yavaya Nueva shares the same sign-in and voice session across both scenes. */
export function App() {
  return (
    <SafeAreaProvider>
      {/* Whatever breaks outside the pages that look after themselves begins again, instead of leaving the phone black. */}
      <Safe place="app">
        <AuthProvider>
          <StatusBar style="light" />
          <AlphaGate>
            <RoxiVoiceProvider>
              <Stage />
            </RoxiVoiceProvider>
          </AlphaGate>
        </AuthProvider>
      </Safe>
    </SafeAreaProvider>
  );
}
