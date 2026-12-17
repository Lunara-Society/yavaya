import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../mobile/src/business/auth';
import { RoxiVoiceProvider } from './src/roxi/Voice';
import { Stage } from './src/Stage';

/** The new Yavaya app, milestone 1: Roxi only (NEW_APP_PLAN.md). */
export function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RoxiVoiceProvider>
          <StatusBar style="light" />
          <Stage />
        </RoxiVoiceProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
