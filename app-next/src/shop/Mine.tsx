import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { color, radius, space, type } from '../design/tokens';
import { driver } from '../roxi/driver';
import { S } from '../strings';
import { FiadoCard } from './Fiado';
import { readMine, sortMine, type OwnAction, type OwnListing } from './mine';

/** The square picture beside each listing. */
const THUMB_SIZE = 84;
/** Sold and closed listings stay in the list, dimmed: history, not something to act on. */
const PAST_OPACITY = 0.6;
/** The smallest comfortable tap target on a phone. */
const TAP_MIN = 44;

/**
 * "Mis anuncios": the seller's own listings in the app, each with what it may still become
 * (sold, reserved, renewed, taken down). The server decides which actions each listing offers
 * and applies them with the website's own rules, tokens and audit; editing text and photos
 * still opens the website's edit page. Nothing here happens without the member's tap, and
 * the ones that cannot be undone, or cost tokens, ask first.
 */
export function Mine({ onBack }: { onBack: () => void }) {
  const auth = useAuth();
  const [items, setItems] = useState<OwnListing[]>([]);
  const [renewCost, setRenewCost] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    const reply = await apiRequest('/api/mobile/v1/mercadito/mine');
    setLoading(false);
    if (!reply.ok) return setFailed(true);
    const page = readMine(reply.body);
    setItems(sortMine(page.items));
    setRenewCost(page.renewCost);
  }, []);

  useEffect(() => {
    if (auth.status === 'signed_in') void load();
  }, [auth.status, load]);

  async function run(listing: OwnListing, action: OwnAction) {
    setBusy(listing.id);
    setNote(null);
    const body = action === 'renew' ? { action, purchaseId: Crypto.randomUUID() } : { action };
    const reply = await apiRequest(`/api/mobile/v1/mercadito/${listing.id}/manage`, { method: 'POST', body });
    setBusy(null);
    const message = (reply.body as { message?: string } | null)?.message;
    if (!reply.ok) return setNote(message ?? S.mineFailed);
    setNote(S.mineDone[action]);
    await load();
  }

  function confirm(listing: OwnListing, action: OwnAction) {
    // Reserving is undone in one tap; the others close the listing for good or cost tokens.
    if (action === 'reserve' || action === 'unreserve') return void run(listing, action);
    const question = action === 'renew' ? S.mineRenewAsk(renewCost ?? 0) : S.mineAsk[action];
    Alert.alert(listing.title, question, [
      { text: S.mineCancel, style: 'cancel' },
      { text: S.mineAction[action], style: action === 'withdraw' ? 'destructive' : 'default', onPress: () => void run(listing, action) },
    ]);
  }

  // Google Play's account deletion, in the app. The server deletes; signing out follows, since every session ended.
  async function deleteAccount() {
    const reply = await apiRequest('/api/mobile/v1/account/delete', { method: 'POST', body: { confirm: true } });
    const message = (reply.body as { message?: string } | null)?.message;
    if (!reply.ok) return setNote(message ?? S.mineFailed);
    await auth.signOut();
    Alert.alert(S.deleteTitle, S.deleteDone);
  }

  function askDelete() {
    Alert.alert(S.deleteTitle, S.deleteAsk, [
      { text: S.mineCancel, style: 'cancel' },
      { text: S.deleteConfirm, style: 'destructive', onPress: () => void deleteAccount() },
    ]);
  }

  if (auth.status !== 'signed_in') {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>{S.mineSignIn}</Text>
        <Pressable accessibilityRole="button" onPress={() => void auth.signIn('google')} style={styles.primary}>
          <Text style={styles.primaryText}>{S.googleSignIn}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.pill}><Text style={styles.pillText}>{S.shopBack}</Text></Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}><Text style={styles.backText}>{S.shopBack}</Text></Pressable>
        <Text style={styles.title}>{S.mineTitle}</Text>
        <Pressable accessibilityRole="button" onPress={() => driver.show({ kind: 'sell', fields: {} })} style={styles.pill}>
          <Text style={styles.pillText}>{S.shopPublish}</Text>
        </Pressable>
      </View>
      {note ? <Text style={styles.note} accessibilityLiveRegion="polite">{note}</Text> : null}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshing={loading && items.length > 0}
        onRefresh={() => void load()}
        ListHeaderComponent={<FiadoCard onOpen={() => driver.show({ kind: 'fiado' })} />}
        ListFooterComponent={
          <Pressable accessibilityRole="button" onPress={askDelete} style={styles.deleteLink}>
            <Text style={styles.deleteText}>{S.deleteTitle}</Text>
          </Pressable>
        }
        renderItem={({ item }) => <Row item={item} busy={busy === item.id} act={(action) => confirm(item, action)} />}
        ListEmptyComponent={
          loading ? <ActivityIndicator color={color.metal} style={styles.spinner} /> : (
            <View style={styles.center}>
              <Text style={styles.body}>{failed ? S.mineError : S.mineEmpty}</Text>
              <Pressable accessibilityRole="button" onPress={() => (failed ? void load() : driver.show({ kind: 'sell', fields: {} }))} style={styles.primary}>
                <Text style={styles.primaryText}>{failed ? S.shopRetry : S.shopPublish}</Text>
              </Pressable>
            </View>
          )
        }
      />
    </View>
  );
}

function Row({ item, busy, act }: { item: OwnListing; busy: boolean; act: (action: OwnAction) => void }) {
  const live = item.status === 'published' || item.status === 'reserved';
  return (
    <View style={[styles.row, !live && styles.rowPast]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.price}, ${item.statusLabel}`} onPress={() => driver.show({ kind: 'listing', id: item.id })} style={styles.rowTop}>
        {item.image ? <Image source={{ uri: item.image }} style={styles.thumb} resizeMode="cover" accessibilityIgnoresInvertColors /> : <View style={styles.thumb} />}
        <View style={styles.info}>
          <Text style={styles.price}>{item.price}</Text>
          <Text style={styles.name} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.meta} numberOfLines={1}>{item.statusLabel} · {item.place}{item.featured ? ` · ${S.shopFeatured}` : ''}</Text>
          {item.renewableAt ? <Text style={styles.meta}>{S.mineRenewFrom(new Date(item.renewableAt))}</Text> : null}
        </View>
      </Pressable>
      {busy ? <ActivityIndicator color={color.metal} style={styles.spinner} /> : (
        <View style={styles.actions}>
          {item.actions.map((action) => (
            <Pressable key={action} accessibilityRole="button" onPress={() => act(action)} style={[styles.action, action === 'sold' && styles.actionMain]}>
              <Text style={[styles.actionText, action === 'sold' && styles.actionMainText]}>{S.mineAction[action]}</Text>
            </Pressable>
          ))}
          {item.editPath ? (
            <Pressable accessibilityRole="button" onPress={() => void WebBrowser.openBrowserAsync(`${SERVER_URL}${item.editPath}`)} style={styles.action}>
              <Text style={styles.actionText}>{S.mineEdit}</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  deleteLink: { alignSelf: 'center', paddingVertical: space[4], paddingHorizontal: space[4] },
  deleteText: { color: color.textSecondary, fontSize: type.pill, textDecorationLine: 'underline' },
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5], paddingVertical: space[3] },
  back: { padding: space[2] },
  backText: { color: color.metal, fontSize: type.button },
  title: { flex: 1, color: color.metal, fontSize: type.button, fontWeight: '600' },
  pill: { alignSelf: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingVertical: space[2], paddingHorizontal: space[4] },
  pillText: { color: color.text, fontSize: type.pill },
  note: { color: color.void, backgroundColor: color.metal, textAlign: 'center', fontSize: type.pill, fontWeight: '600', paddingVertical: space[2], paddingHorizontal: space[4] },
  list: { paddingHorizontal: space[4], paddingBottom: space[7], gap: space[3] },
  row: { borderRadius: radius.panel, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.glass, padding: space[3], gap: space[3] },
  rowPast: { opacity: PAST_OPACITY },
  rowTop: { flexDirection: 'row', gap: space[3] },
  thumb: { width: THUMB_SIZE, height: THUMB_SIZE, borderRadius: radius.panel, backgroundColor: color.hairline },
  info: { flex: 1, gap: space[1] },
  price: { color: color.metal, fontSize: type.status, fontWeight: '600' },
  name: { color: color.text, fontSize: type.pill },
  meta: { color: color.textSecondary, fontSize: type.pill },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  action: { minHeight: TAP_MIN, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingHorizontal: space[4] },
  actionMain: { backgroundColor: color.metal, borderColor: color.metal },
  actionText: { color: color.text, fontSize: type.pill },
  actionMainText: { color: color.void, fontWeight: '600' },
  center: { alignItems: 'center', gap: space[4], padding: space[6] },
  body: { color: color.text, fontSize: type.status, textAlign: 'center' },
  primary: { borderRadius: radius.pill, backgroundColor: color.metal, paddingVertical: space[3], paddingHorizontal: space[6] },
  primaryText: { color: color.void, fontSize: type.button, fontWeight: '600' },
  spinner: { margin: space[5] },
});
