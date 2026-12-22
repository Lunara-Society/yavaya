import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { count } from '../alerts/health';
import { H } from '../words/hubs';
import { SAFETY as W } from '../words/safety';
import { done } from './feel';
import { Agree, Choice, Field, Gold, Note, Quiet } from './kit';
import { obsidian, words } from './material';
import { ask } from './server';

/**
 * Reporting, the same wherever it is opened: what happened, one tap, and if it is about a person, not
 * meeting them again. A panel of glass that slides over what is being reported, which stays visible above it.
 */
type Props = {
  kind: 'listing' | 'post' | 'member' | 'video' | 'roxi' | 'company_request' | 'companion';
  id: string;
  /** What Roxi said, when it is about her. */
  quote?: string;
  /** Whose it is, to offer not meeting them again. */
  yayId?: string | null;
  onClose: (blocked: boolean) => void;
};

const REASONS = Object.entries(W.reasons).map(([value, label]) => ({ value, label }));

export function Report({ kind, id, quote, yayId, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const send = async () => {
    setBusy(true);
    const reply = await ask<object>('/safety', { action: 'report', kind, id, reason, note, quote });
    if (reply.ok && block && yayId) await ask<object>('/safety', { action: 'block', yayId });
    setBusy(false);
    setSaid(reply.ok ? W.sent : reply.message);
    if (!reply.ok) return;
    setSent(true);
    count('report.sent');
    done();
  };
  const close = () => onClose(sent && block);
  return (
    <Modal transparent visible animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable accessibilityLabel={H.close} accessibilityRole="button" style={styles.above} onPress={close} />
        <View style={[obsidian, styles.panel, { paddingBottom: insets.bottom + 18 }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.inside}>
            <Text accessibilityRole="header" style={words.heading}>{W.reportTitle(kind)}</Text>
            {quote ? <Note>{`«${quote}»`}</Note> : null}
            {sent ? null : (
              <>
                <Choice options={REASONS} value={reason} onChange={setReason} />
                {reason === 'danger' ? <Note tone="warn">{W.dangerNote}</Note> : null}
                <Field label={W.note} value={note} multiline maxLength={1000} onChangeText={setNote} />
                {yayId ? <Agree label={W.alsoBlock} value={block} onChange={setBlock} /> : null}
              </>
            )}
            {said ? <Note>{said}</Note> : null}
            {sent ? null : <Gold label={W.send} disabled={!reason} busy={busy} onPress={() => void send()} />}
            <Quiet label={H.close} onPress={close} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2,3,6,0.62)' },
  above: { flex: 1 },
  panel: { maxHeight: '86%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  inside: { padding: 20, gap: 14 },
});
