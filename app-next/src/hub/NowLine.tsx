import { Text, View } from 'react-native';
import { COMPANY } from '../words/salud';
import { Note } from './kit';
import { ink, words } from './material';
import { useServer } from './server';

/** One true thing about this moment in a district, when there is one. Nothing is shown rather than a zero dressed up. */
type Props = { district: string; active: boolean; open: (tool: string) => void };

export function NowLine({ district, active, open }: Props) {
  if (district === 'salud') return <Waiting active={active} open={open} />;
  return null;
}

const Line = ({ children, onPress }: { children: string; onPress: () => void }) => (
  <Note><View><Text onPress={onPress} accessibilityRole="link" style={[words.body, { color: ink.title }]}>{children}</Text></View></Note>
);

function Waiting({ active, open }: Omit<Props, 'district'>) {
  const { data } = useServer<{ waiting: number; available: boolean }>(active ? '/company' : null);
  if (!data?.available || data.waiting === 0) return null;
  return <Line onPress={() => open('company')}>{COMPANY.waiting(data.waiting)}</Line>;
}
