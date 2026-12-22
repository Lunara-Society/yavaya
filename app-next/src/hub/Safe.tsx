import * as Updates from 'expo-updates';
import { Component, type ReactNode } from 'react';
import { failed } from '../alerts/health';
import { H } from '../words/hubs';
import { Note, Quiet, Room } from './kit';

/**
 * Keeps what breaks in one page from taking the rest of the app with it. Without it, a single mistake in any page leaves
 * the whole phone black, with no way back but closing the app. `place` is what the failure is filed under.
 */
type Props = { place: string; onBack?: () => void; children: ReactNode };
export class Safe extends Component<Props, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  override componentDidCatch(error: unknown) { failed(error, `screen ${this.props.place}`); }
  override render() {
    const { onBack, children } = this.props;
    if (!this.state.broken) return children;
    return (
      <Room title={H.brokeTitle} onBack={onBack ?? restart}>
        <Note>{H.brokeLine}</Note>
        <Quiet label={H.brokeAgain} icon="swap" onPress={() => this.setState({ broken: false })} />
      </Room>
    );
  }
}
/** The first page of all has nowhere to go back to: the app begins again. */
const restart = () => void Updates.reloadAsync().catch((error: unknown) => failed(error, 'restart'));
