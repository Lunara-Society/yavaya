import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { RoxiPhotoButton } from '../roxi/PhotoButton';
import { apiRequest } from '../../../mobile/src/business/api';
import { color, radius, space, type } from '../design/tokens';
import { useBookmarks, SaveMark, SavedRow } from '../market/SavedPins';
import { markListing, markQuery } from '../market/bookmarks';
import { S } from '../strings';
import { H, TOOLS } from '../words/hubs';
import { Icon } from '../hub/icons';
import { Gold, Quiet } from '../hub/kit';
import { obsidian, words } from '../hub/material';
import { driver, inShop } from '../roxi/driver';
import { useDriver } from '../roxi/useDriver';
import { ListingView } from './ListingView';
import { Fiado } from './Fiado';
import { MeetCheckIn, Meet } from './Meet';
import { Mine } from './Mine';
import { Sell } from './Sell';
import { addPage, readPage, type ShopItem } from './paging';

/** Two cards a row: big enough to see the thing for sale on any phone. */
const COLUMNS = 2;
/** Wait this long after the last letter before searching, so each keystroke is not a request. */
const SEARCH_PAUSE_MS = 400;
/** Square product pictures in the grid. */
const CARD_PHOTO_ASPECT = 1;
/** Load the next page when the member is this close (in screens) to the end. */
const LOAD_AHEAD = 0.6;


/**
 * The Mercadito shop inside the app: the same listings as the website's Mercadito, from the
 * server's feed door, with search, and each listing opening on its own screen. Publishing still
 * happens on the website for now ("Vender algo"), with the same rules and costs.
 */
const FRAMED = { top: 0, right: 0, bottom: 0, left: 0 };
export function Shop() {
  const insets = useSafeAreaInsets();
  const pins = useBookmarks();
  const voice = useRoxi();
  const [items, setItems] = useState<ShopItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  // The screen comes from the driver: the member's taps and Roxi's tools open the same screens.
  const { screen, doing } = useDriver();
  const visible = inShop(screen);
  const open = screen?.kind === 'listing' ? screen.id : null;
  const onClose = driver.close;
  // What was being searched stays with the shop, so coming back from a listing finds the same list.
  const searching = screen?.kind === 'shop' && screen.query !== query;
  const noted = useRef(query);
  useEffect(() => {
    if (searching && noted.current !== query) driver.show({ kind: 'shop', query });
    noted.current = query;
  }, [query, searching]);
  // When Roxi searches, the box shows her words and the list follows.
  const roxiQuery = screen?.kind === 'shop' ? screen.query : null;
  useEffect(() => { if (roxiQuery !== null) setQuery(roxiQuery); }, [roxiQuery]);
  const loadingRef = useRef(false);
  const version = useRef(0);

  const load = useCallback(async (nextPage: number, search: string) => {
    if (loadingRef.current) return;
    const token = ++version.current;
    loadingRef.current = true;
    setLoading(true);
    setFailed(false);
    const params = new URLSearchParams({ page: String(nextPage), ...(search ? { q: search } : {}) });
    const reply = await apiRequest(`/api/mobile/v1/feed/mercadito?${params.toString()}`).catch(() => null);
    if (version.current !== token) return;
    loadingRef.current = false;
    setLoading(false);
    if (!reply?.ok) return setFailed(true);
    const result = readPage(reply.body);
    setItems((shown) => (nextPage === 1 ? result.items : addPage(shown, result.items)));
    setPage(result.page);
    setHasMore(result.hasMore);
  }, []);

  // A new search (or opening the shop) starts again from the first page, after a short pause.
  useEffect(() => {
    // A previous in-flight page must never displace a newly selected saved search.
    version.current++;
    loadingRef.current = false;
    setLoading(false);
    setHasMore(false);
    if (!visible) return undefined;
    setLoading(true);
    setItems([]);
    setFailed(false);
    const timer = setTimeout(() => void load(1, query.trim()), SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [visible, query, load]);

  const more = () => { if (hasMore && !loading && !failed) void load(page + 1, query.trim()); };

  // Selling has the whole screen, to its edges; the rest is inside this frame, and does not leave the edges free again.
  const framed = screen?.kind !== 'sell' || voice.phase === 'live';
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={driver.back} statusBarTranslucent>
      <View style={[styles.root, framed && { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <SafeAreaInsetsContext.Provider value={framed ? FRAMED : insets}>
        {voice.phase === 'live' && (
          <View style={styles.session}>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.sessionControl}>
              <Text style={styles.closeText}>{S.roxiName}</Text>
            </Pressable>
            <RoxiPhotoButton style={styles.sessionControl} textStyle={styles.sellText} />
            <Pressable accessibilityRole="button" style={styles.sessionControl} onPress={() => voice.setMuted(!voice.muted)}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.sellText}>{voice.muted ? S.unmute : S.mute}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.sessionControl} onPress={voice.end}>
              <Text style={styles.sellText}>{S.endCall}</Text>
            </Pressable>
          </View>
        )}
        {doing ? <Text style={styles.doing} accessibilityLiveRegion="polite">{doing}</Text> : null}
        {screen?.kind === 'sell' ? <Sell fields={screen.fields} onClose={driver.back} /> : null}
        {open ? <ListingView id={open} onBack={driver.back} /> : null}
        {screen?.kind === 'mine' ? <Mine onBack={driver.back} /> : null}
        {screen?.kind === 'fiado' ? <Fiado onBack={driver.back} /> : null}
        {screen?.kind === 'meet' ? <Meet title={screen.title} role={screen.role} onBack={driver.back} /> : null}
        {screen?.kind === 'shop' ? (
          <>
            <View style={styles.header}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{S.shopTitle}</Text>
              <Pressable accessibilityRole="button" onPress={() => driver.show({ kind: 'hub', district: 'mercado' })} style={styles.sell}>
                <Text style={styles.sellText}>{H.myStall}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => driver.show({ kind: 'sell', fields: {} })} style={styles.sell}>
                <Text style={styles.sellText}>{H.sellShort}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={S.shopClose} onPress={onClose} style={styles.close}>
                <Text style={styles.closeText}>{S.close}</Text>
              </Pressable>
            </View>
            <MeetCheckIn />
            <View style={styles.searchBar}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={S.shopSearch}
                placeholderTextColor={color.textSecondary}
                style={styles.search}
                returnKeyType="search"
                autoCorrect={false}
              />
              <SaveMark mark={markQuery(query)} pins={pins} />
            </View>
            <SavedRow pins={pins} open={pin => {
              if (pin.kind === 'query') setQuery(pin.value);
              else driver.show({kind:'listing', id:pin.value});
            }} />
            <FlatList
              data={items}
              keyExtractor={(item) => item.id}
              numColumns={COLUMNS}
              columnWrapperStyle={styles.gridRow}
              contentContainerStyle={styles.grid}
              onEndReached={more}
              onEndReachedThreshold={LOAD_AHEAD}
              renderItem={({ item }) => <Card item={item} pins={pins} onPress={() => driver.show({ kind: 'listing', id: item.id })} />}
              ListHeaderComponent={query.trim() ? null : (
                <Pressable accessibilityRole="button" onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool: 'street' })} style={({ pressed }) => [obsidian, styles.street, pressed && styles.streetDown]}>
                  <Icon name="town" size={26} />
                  <View style={styles.streetWords}><Text style={styles.streetTitle}>{TOOLS.street!.title}</Text><Text style={styles.streetLine}>{TOOLS.street!.line}</Text></View>
                  <Icon name="next" size={20} />
                </Pressable>
              )}
              ListEmptyComponent={loading ? null : <Nothing failed={failed} query={query.trim()} retry={() => void load(1, query.trim())} />}
              ListFooterComponent={<Footer loading={loading} failed={failed && items.length > 0} retry={() => void load(page + 1, query.trim())} />}
            />
          </>
        ) : null}
        </SafeAreaInsetsContext.Provider>
      </View>
    </Modal>
  );
}

function Card({ item, onPress, pins }: { item: ShopItem; onPress: () => void; pins: ReturnType<typeof useBookmarks> }) {
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.detail}`} onPress={onPress}>
        {item.image ? <Image source={{ uri: item.image }} style={styles.cardPhoto} resizeMode="cover" accessibilityIgnoresInvertColors /> : <View style={styles.cardPhoto} />}
        <View style={styles.cardInfo}>
          <Text style={styles.cardPrice}>{item.detail}</Text>
          <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
          {item.place ? <Text style={styles.cardPlace} numberOfLines={1}>{item.place}</Text> : null}
          {item.featured ? <Text style={styles.cardFeatured}>{S.shopFeatured}</Text> : null}
        </View>
      </Pressable>
      <SaveMark mark={markListing(item.id,item.title)} pins={pins} />
    </View>
  );
}

/** Nobody sells that: the phone can say when somebody does. And an empty market is waiting for its first seller. */
function Nothing({ failed, query, retry }: { failed: boolean; query: string; retry: () => void }) {
  if (failed) return <View style={styles.nothing}><Text style={styles.note}>{S.shopError}</Text><Quiet label={S.shopRetry} onPress={retry} /></View>;
  if (query) return <View style={styles.nothing}><Text style={styles.note}>{S.shopEmpty}</Text><Quiet label={S.shopTell} icon="bell" onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool: 'wanted', with: query })} /></View>;
  return <View style={styles.nothing}><Text style={styles.note}>{S.shopFirst}</Text><Gold label={S.shopPublish} icon="camera" onPress={() => driver.show({ kind: 'sell', fields: {} })} /></View>;
}

function Footer({ loading, failed, retry }: { loading: boolean; failed: boolean; retry: () => void }) {
  if (loading) return <ActivityIndicator color={color.metal} style={styles.footer} />;
  if (!failed) return null;
  return (
    <Pressable accessibilityRole="button" onPress={retry} style={[styles.sell, styles.footer]}>
      <Text style={styles.sellText}>{S.shopRetry}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  session: {flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal:14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor:color.metalSoft},
  sessionControl: { minHeight:46, flexShrink:1, justifyContent:'center', paddingHorizontal:6 },
  root: { flex: 1, backgroundColor: color.void },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5], paddingVertical: space[3] },
  title: { flex: 1, color: color.metal, fontSize: type.button, fontWeight: '600' },
  sell: { alignSelf: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingVertical: space[2], paddingHorizontal: space[4] },
  sellText: { color: color.text, fontSize: type.pill },
  close: { padding: space[2] },
  closeText: { color: color.metal, fontSize: type.button },
  searchBar: { marginHorizontal: space[5], marginBottom: space[3] },
  search: { minHeight: 49, paddingRight: 52, paddingLeft: space[4], paddingVertical: space[3], borderRadius: radius.pill, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.glass, color: color.text, fontSize: type.status },
  grid: { paddingHorizontal: space[4], paddingBottom: space[7], gap: space[3] },
  gridRow: { gap: space[3] },
  street: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4] },
  streetDown: { transform: [{ scale: 0.985 }] },
  streetWords: { flex: 1 },
  streetTitle: words.heading,
  streetLine: words.label,
  card: { flex: 1 / COLUMNS, borderRadius: radius.panel, overflow: 'hidden', borderWidth: 1, borderColor: color.hairline, backgroundColor: color.glass },
  cardPhoto: { width: '100%', aspectRatio: CARD_PHOTO_ASPECT, backgroundColor: color.hairline },
  cardInfo: { padding: space[3], gap: space[1] },
  cardPrice: { color: color.metal, fontSize: type.status, fontWeight: '600' },
  cardTitle: { color: color.text, fontSize: type.pill },
  cardPlace: { color: color.textSecondary, fontSize: type.pill },
  cardFeatured: { color: color.metal, fontSize: type.pill },
  doing: { color: color.void, backgroundColor: color.metal, textAlign: 'center', fontSize: type.pill, fontWeight: '600', paddingVertical: space[2], paddingHorizontal: space[4] },
  note: { color: color.textSecondary, fontSize: type.status, textAlign: 'center', padding: space[6] },
  footer: { margin: space[5] },
  nothing: { paddingHorizontal: space[4], paddingBottom: space[5] },
});
