import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { RoxiPhotoButton } from '../roxi/PhotoButton';
import { apiRequest } from '../../../mobile/src/business/api';
import { color, space, type } from '../design/tokens';
import { Passage } from '../market/Passage';
import { type useBookmarks, SaveMark, SavedRow } from '../market/SavedPins';
import { markListing, markQuery } from '../market/bookmarks';
import { S } from '../strings';
import { H, TOOLS } from '../words/hubs';
import { Icon } from '../hub/icons';
import { tap } from '../hub/feel';
import { Gold, Quiet, styles as kit } from '../hub/kit';
import { ink, obsidian, recess, words } from '../hub/material';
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
/** The page's margin, and what is left between two cards: the last one, alone, is as wide as the others. */
const EDGE = 18;
const BETWEEN = 12;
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
export function Shop({pins}:{pins:ReturnType<typeof useBookmarks>}) {
  const insets = useSafeAreaInsets();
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

  // Selling, and an ad with its photo, have the whole screen to its edges; the rest is inside this frame, and does not leave the edges free again.
  const framed = !(screen?.kind === 'sell' || open) || voice.phase === 'live';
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
              <Text accessibilityRole="header" style={[words.title, kit.grow]} numberOfLines={1} adjustsFontSizeToFit>{S.shopTitle}</Text>
              <Short label={H.myStall} onPress={() => driver.show({ kind: 'hub', district: 'mercado' })} />
              <Short label={H.sellShort} onPress={() => driver.show({ kind: 'sell', fields: {} })} />
              <Pressable accessibilityRole="button" accessibilityLabel={S.shopClose} onPressIn={tap} onPress={onClose} hitSlop={6} style={({ pressed }) => [obsidian, kit.back, pressed && kit.quietDown]}>
                <Icon name="close" size={22} tint={ink.title} weight={1.9} />
              </Pressable>
            </View>
            <MeetCheckIn />
            <View style={[recess, styles.searchBar]}>
              <Icon name="search" size={20} tint={ink.soft} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={S.shopSearch}
                placeholderTextColor={ink.soft}
                style={styles.search}
                returnKeyType="search"
                autoCorrect={false}
              />
              <SaveMark mark={markQuery(query)} pins={pins} />
            </View>
            <SavedRow pins={pins} open={pin => {
              if (pin.kind === 'video') return pins.openVideo(pin);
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
        {screen?.kind==='shop' && <Passage screen={screen}/>}
        </SafeAreaInsetsContext.Provider>
      </View>
    </Modal>
  );
}

/** What else can be done from here, in one word: small, so that the name of the place stays the largest thing. */
function Short({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPressIn={tap} onPress={onPress} style={({ pressed }) => [obsidian, styles.short, pressed && kit.quietDown]}>
      <Text style={styles.shortText}>{label}</Text>
    </Pressable>
  );
}

function Card({ item, onPress, pins }: { item: ShopItem; onPress: () => void; pins: ReturnType<typeof useBookmarks> }) {
  const { width } = useWindowDimensions();
  return (
    <View style={{ width: (width - EDGE * 2 - BETWEEN * (COLUMNS - 1)) / COLUMNS }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.detail}`} onPressIn={tap} onPress={onPress} style={({ pressed }) => [styles.cardInfo, pressed && styles.cardDown]}>
        {item.image ? <Image source={{ uri: item.image }} style={styles.cardPhoto} resizeMode="cover" accessibilityIgnoresInvertColors /> : <View style={[styles.cardPhoto, styles.cardEmpty]}><Icon name="tag" size={30} /></View>}
        <Text style={styles.cardPrice}>{item.detail}</Text>
        <Text style={[words.soft, styles.cardTitle]} numberOfLines={2}>{item.title}</Text>
        {item.place ? <Text style={words.label} numberOfLines={1}>{[item.place, item.featured ? S.shopFeatured : null].filter(Boolean).join(' · ')}</Text> : null}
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
  if (loading) return <ActivityIndicator color={ink.gold} style={styles.footer} />;
  return failed ? <View style={styles.footer}><Quiet label={S.shopRetry} onPress={retry} /></View> : null;
}

const styles = StyleSheet.create({
  session: {flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal:14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor:color.metalSoft},
  sessionControl: { minHeight:46, flexShrink:1, justifyContent:'center', paddingHorizontal:6 },
  root: { flex: 1, backgroundColor: '#04060A' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingTop: 6, paddingBottom: 12 },
  short: { minHeight: 46, borderRadius: 15, justifyContent: 'center', paddingHorizontal: 14 },
  shortText: { ...words.soft, color: ink.title },
  sellText: { color: color.text, fontSize: type.pill },
  closeText: { color: color.metal, fontSize: type.button },
  searchBar: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 18, marginBottom: 14, paddingLeft: 16 },
  search: { flex: 1, minHeight: 52, paddingRight: 54, paddingLeft: 10, paddingVertical: 12, color: ink.text, fontSize: 17 },
  grid: { paddingHorizontal: EDGE, paddingBottom: space[7], gap: 14 },
  gridRow: { gap: BETWEEN },
  street: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 },
  streetDown: { transform: [{ scale: 0.985 }] },
  streetWords: { flex: 1 },
  streetTitle: words.heading,
  streetLine: words.label,
  cardDown: { opacity: 0.8 },
  cardPhoto: { width: '100%', aspectRatio: CARD_PHOTO_ASPECT, borderRadius: 18, backgroundColor: '#11151D' },
  cardEmpty: { alignItems: 'center', justifyContent: 'center' },
  cardInfo: { gap: 3, paddingBottom: 4 },
  cardPrice: { ...words.body, marginTop: 6, color: ink.gold, fontVariant: ['tabular-nums'] },
  cardTitle: { color: ink.text },
  doing: { color: color.void, backgroundColor: color.metal, textAlign: 'center', fontSize: type.pill, fontWeight: '600', paddingVertical: space[2], paddingHorizontal: space[4] },
  note: { color: color.textSecondary, fontSize: type.status, textAlign: 'center', padding: space[6] },
  footer: { margin: space[5] },
  nothing: { paddingHorizontal: space[4], paddingBottom: space[5] },
});
