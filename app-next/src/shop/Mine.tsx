import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Gold, Note, Quiet, Room, styles as kit, Waiting } from '../hub/kit';
import { gold, ink, obsidian, words } from '../hub/material';
import { driver } from '../roxi/driver';
import { SignedIn } from '../hub/SignIn';
import { S } from '../strings';
import { TOOLS } from '../words/hubs';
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

  if (auth.status !== 'signed_in') return <Room title={S.mineTitle} line={TOOLS.mine!.line} onBack={onBack}><SignedIn why={S.mineSignIn}>{null}</SignedIn></Room>;

  const sell = () => driver.show({ kind: 'sell', fields: {} });
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel={S.shopBack} onPressIn={tap} onPress={onBack} hitSlop={8} style={({ pressed }) => [obsidian, kit.back, pressed && kit.quietDown]}>
          <Icon name="back" size={24} tint={ink.title} weight={1.9} />
        </Pressable>
        <Text accessibilityRole="header" style={[words.title, kit.grow]} numberOfLines={1} adjustsFontSizeToFit>{S.mineTitle}</Text>
      </View>
      {note ? <View style={styles.note}><Note>{note}</Note></View> : null}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={loading && items.length > 0} onRefresh={() => void load()} tintColor={ink.gold} colors={[ink.gold]} progressBackgroundColor="#12161F" />}
        ListHeaderComponent={<>
          <Quiet label="Resultados de mi negocio" onPress={() => driver.go('/mi-negocio/resultados')} />
          <FiadoCard onOpen={() => driver.show({ kind: 'fiado' })} />
        </>}
        ListFooterComponent={
          <Pressable accessibilityRole="button" onPress={askDelete} style={styles.deleteLink}>
            <Text style={[words.label, styles.deleteText]}>{S.deleteTitle}</Text>
          </Pressable>
        }
        renderItem={({ item }) => <Row item={item} busy={busy === item.id} act={(action) => confirm(item, action)} />}
        ListEmptyComponent={loading ? <Waiting /> : <Note tone={failed ? 'warn' : 'plain'}>{failed ? S.mineError : S.mineEmpty}</Note>}
      />
      <View style={kit.footer}>{failed ? <Gold label={S.shopRetry} onPress={() => void load()} /> : <Gold label={S.shopPublish} icon="camera" onPress={sell} />}</View>
    </View>
  );
}

function Row({ item, busy, act }: { item: OwnListing; busy: boolean; act: (action: OwnAction) => void }) {
  const live = item.status === 'published' || item.status === 'reserved';
  return (
    <View style={[obsidian, styles.row, !live && styles.rowPast]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.price}, ${item.statusLabel}`} onPressIn={tap} onPress={() => driver.show({ kind: 'listing', id: item.id })} style={({ pressed }) => [styles.rowTop, pressed && styles.down]}>
        {item.image ? <Image source={{ uri: item.image }} style={styles.thumb} resizeMode="cover" accessibilityIgnoresInvertColors /> : <View style={[styles.thumb, styles.empty]}><Icon name="tag" size={26} /></View>}
        <View style={styles.info}>
          <Text style={styles.price}>{item.price}</Text>
          <Text style={words.body} numberOfLines={2}>{item.title}</Text>
          <Text style={words.label} numberOfLines={1}>{[item.statusLabel, item.place, item.featured ? S.shopFeatured : null].filter(Boolean).join(' · ')}</Text>
          {item.renewableAt ? <Text style={words.label}>{S.mineRenewFrom(new Date(item.renewableAt))}</Text> : null}
        </View>
      </Pressable>
      {busy ? <ActivityIndicator color={ink.gold} style={styles.spinner} /> : (
        <View style={styles.actions}>
          {item.actions.map((action) => <Way key={action} label={S.mineAction[action]} main={action === 'sold'} onPress={() => act(action)} />)}
          {item.editPath ? <Way label={S.mineEdit} onPress={() => void WebBrowser.openBrowserAsync(`${SERVER_URL}${item.editPath}`)} /> : null}
        </View>
      )}
    </View>
  );
}

/** What can be done with an ad. "Vendido" is the one everybody hopes for: it is gold. */
function Way({ label, main = false, onPress }: { label: string; main?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPressIn={tap} onPress={onPress} style={({ pressed }) => [styles.action, main ? gold : styles.plain, main && styles.main, pressed && styles.down]}>
      <Text style={[styles.actionText, main && styles.mainText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingTop: 6, paddingBottom: 12 },
  note: { paddingHorizontal: 18, paddingBottom: 12 },
  list: { paddingHorizontal: 18, paddingBottom: 24, gap: 14 },
  row: { padding: 14, gap: 14 },
  rowPast: { opacity: PAST_OPACITY },
  rowTop: { flexDirection: 'row', gap: 14 },
  down: { opacity: 0.8 },
  thumb: { width: THUMB_SIZE, height: THUMB_SIZE, borderRadius: 16, backgroundColor: '#11151D' },
  empty: { alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
  price: { ...words.body, color: ink.gold, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  action: { minHeight: TAP_MIN, justifyContent: 'center', borderRadius: 14, paddingHorizontal: 15 },
  plain: { borderWidth: 1, borderColor: ink.line },
  main: { borderRadius: 14 },
  actionText: { ...words.soft, color: ink.title },
  mainText: { color: ink.onGold, fontWeight: '700' },
  spinner: { margin: 14 },
  deleteLink: { alignSelf: 'center', minHeight: TAP_MIN, justifyContent: 'center', paddingHorizontal: 16 },
  deleteText: { textDecorationLine: 'underline' },
});
