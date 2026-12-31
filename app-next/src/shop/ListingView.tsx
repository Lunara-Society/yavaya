import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiRequest } from '../../../mobile/src/business/api';
import { ask as tradeCall } from '../hub/server';
import { useAuth } from '../../../mobile/src/business/auth';
import * as WebBrowser from 'expo-web-browser';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { useAskRoxi } from './useAskRoxi';
import { marketWords as M } from '../words/market';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Gold, Note, Quiet, Room, Round, Scroll, Slab, styles as kit, Waiting } from '../hub/kit';
import { gradient, ink, recess, smoked, words } from '../hub/material';
import { Report } from '../hub/Report';
import { driver } from '../roxi/driver';
import { S } from '../strings';
import { SAFETY } from '../words/safety';
import { FASTER, LISTING as W, SELL, STALL } from '../words/shared';
import { listingBrief } from './brief';

/** The server's listing for the app (platform/src/app/api/mobile/v1/mercadito/view.ts). */
type AppListing = {
  id: string;
  title: string;
  description: string;
  price: string;
  category: string;
  condition: string;
  status: string;
  place: string;
  featured: boolean;
  photos: string[];
  seller: { displayName: string; yayId: string; memberSince: string; phoneVerified: boolean };
  /** "Padrino del barrio": the neighbour it is sold for. A server that is not up to date does not say. */
  behalf?: string | null;
  url: string;
  own: boolean;
  contact: { kind: 'whatsapp'; href: string } | { kind: 'sign_in' } | null;
};

type Load = { state: 'loading' } | { state: 'gone' } | { state: 'error' } | { state: 'ready'; listing: AppListing };

const NOT_FOUND = 404;
/** The photo is as wide as the phone and as tall, but it leaves the price in sight on a short one. */
const MOST_OF_SCREEN = 0.52;
/** Going down the page the photo stays behind, as what is far away does. */
const BEHIND = 0.38;

const STATUS_BADGE: Record<string, string | undefined> = { sold: S.shopSold, reserved: S.shopReserved };

type Props = { id: string; onBack: () => void };

/** One listing, read from the server with the member's sign-in so contact follows the website's rules. */
export function ListingView({ id, onBack }: Props) {
  const auth = useAuth();
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  const fetchListing = useCallback(async () => {
    setLoad({ state: 'loading' });
    const reply = await apiRequest(`/api/mobile/v1/mercadito/${id}`).catch(() => null);
    if (reply?.ok) return setLoad({ state: 'ready', listing: reply.body as AppListing });
    setLoad({ state: reply?.status === NOT_FOUND ? 'gone' : 'error' });
  }, [id]);

  // Signing in changes what the listing offers (contact appears), so read it again then.
  useEffect(() => { void fetchListing(); }, [fetchListing, auth.status]);

  if (load.state === 'ready') return <Ad listing={load.listing} onBack={onBack} onSignIn={() => void auth.signIn('google')} />;
  if (load.state === 'loading') return <Room title={S.shopTitle} onBack={onBack}><Waiting /></Room>;
  const gone = load.state === 'gone';
  return (
    <Room title={S.shopTitle} onBack={onBack}>
      <Note tone="warn">{gone ? S.shopGone : S.shopError}</Note>
      <Quiet label={gone ? S.shopBack : S.shopRetry} onPress={gone ? onBack : () => void fetchListing()} />
    </Room>
  );
}

function Ad({ listing, onBack, onSignIn }: { listing: AppListing; onBack: () => void; onSignIn: () => void }) {
  const status = useAuth().status;
  useEffect(() => {
    if (status === 'signed_in' && !listing.own) void tradeCall('/trade', { action: 'track', kind: 'view', subject: listing.id });
  }, [status, listing.own, listing.id]);
  const insets = useSafeAreaInsets();
  const scroll = useRef(new Animated.Value(0)).current;
  const [reporting, setReporting] = useState(false);
  const ask = useAskRoxi(listingBrief(listing), S.askRoxiOpener);
  const badges = [listing.featured ? S.shopFeatured : null, STATUS_BADGE[listing.status] ?? null].filter((badge): badge is string => badge !== null);
  const open = listing.status === 'published' || listing.status === 'reserved';
  return (
    <Scroll.Provider value={scroll}>
      <View style={kit.room}>
        <Animated.ScrollView showsVerticalScrollIndicator={false} scrollEventThrottle={16} contentContainerStyle={styles.scroll}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], { useNativeDriver: true })}>
          <Photos photos={listing.photos} title={listing.title} scroll={scroll} />
          <View style={[kit.page, styles.info]}>
            <Text accessibilityRole="header" style={words.title}>{listing.title}</Text>
            <View style={styles.row}>
              <Text style={styles.price}>{listing.price}</Text>
              {badges.map((badge) => <Text key={badge} style={styles.badge}>{badge}</Text>)}
            </View>
            <Text style={[words.label, styles.close]}>{[listing.place, listing.category, listing.condition].join(' · ')}</Text>
            {listing.description ? <Text style={words.body}>{listing.description}</Text> : null}
            <Seller listing={listing} />
            {listing.own && listing.status === 'published' ? <Faster id={listing.id} /> : null}
            {open ? <Quiet label={S.meetOpen} icon="shield" onPress={() => driver.show({ kind: 'meet', id: listing.id, title: listing.title, role: listing.own ? 'seller' : 'buyer' })} /> : null}
            {listing.own ? null : <Quiet label={S.askRoxi} icon="voice" onPress={ask} />}
            {listing.own ? null : (
              <Pressable accessibilityRole="button" onPressIn={tap} onPress={() => setReporting(true)} hitSlop={8} style={styles.report}>
                <Icon name="flag" size={16} weight={1.7} tint={ink.soft} /><Text style={words.label}>{SAFETY.reportOrBlock}</Text>
              </Pressable>
            )}
          </View>
        </Animated.ScrollView>
        <View pointerEvents="box-none" style={[kit.bar, styles.over, { paddingTop: insets.top + 6 }]}>
          <Round icon="back" label={S.shopBack} onPress={onBack} />
          <View style={kit.grow} pointerEvents="none" />
          <Round icon="share" label={S.shopShare} onPress={() => void Share.share({ message: listing.url })} />
        </View>
        <Next listing={listing} onSignIn={onSignIn} bottom={insets.bottom} />
        {reporting ? <Report kind="listing" id={listing.id} yayId={listing.seller.yayId} onClose={(blocked) => { setReporting(false); if (blocked) onBack(); }} /> : null}
      </View>
    </Scroll.Provider>
  );
}

/** What is for sale, as large as the phone is wide, and it melts into the page: the photo is what sells. */
function Photos({ photos, title, scroll }: { photos: string[]; title: string; scroll: Animated.Value }) {
  const { width, height } = useWindowDimensions();
  const side = Math.min(width, height * MOST_OF_SCREEN);
  const [shown, setShown] = useState(0);
  const settled = (event: NativeSyntheticEvent<NativeScrollEvent>) => setShown(Math.round(event.nativeEvent.contentOffset.x / width));
  const stays = useMemo(() => scroll.interpolate({ inputRange: [0, side], outputRange: [0, side * BEHIND], extrapolate: 'clamp' }), [scroll, side]);
  return (
    <View style={{ height: side, overflow: 'hidden' }}>
      <Animated.View style={{ transform: [{ translateY: stays }] }}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={settled}>
          {photos.map((uri, i) => (
            <Image key={uri} source={{ uri }} style={{ width, height: side }} resizeMode="contain" accessible accessibilityLabel={W.photo(title, i + 1, photos.length)} accessibilityIgnoresInvertColors />
          ))}
        </ScrollView>
      </Animated.View>
      <View pointerEvents="none" style={styles.shade} />
      <View pointerEvents="none" style={styles.melt} />
      {photos.length > 1 ? <View pointerEvents="none" style={[smoked, styles.count]}><Text style={styles.counted}>{shown + 1} / {photos.length}</Text></View> : null}
    </View>
  );
}

/** Whose it is. The whole slab opens their stall. */
function Seller({ listing }: { listing: AppListing }) {
  const { seller, behalf } = listing;
  return (
    <Slab label={`${seller.displayName}. ${STALL.visit}`} onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool: 'stall', with: seller.yayId })}>
      <View style={styles.way}>
        <View style={[recess, styles.sign]}><Icon name="stall" size={24} /></View>
        <View style={kit.grow}>
          <Text style={words.heading}>{seller.displayName}</Text>
          <Text style={words.label}>{[seller.phoneVerified ? S.shopVerifiedPhone : S.shopSeller, STALL.visit].join(' · ')}</Text>
        </View>
        <Icon name="next" size={20} />
      </View>
      {behalf ? <Text style={words.label}>{SELL.behalfShown(behalf)}</Text> : null}
    </Slab>
  );
}

/** For whoever sells: two ways to be seen by more people. */
function Faster({ id }: { id: string }) {
  const [failed, warn] = useState(false);
  const feature = () => {
    warn(false);
    void WebBrowser.openBrowserAsync(SERVER_URL + '/mercadito/' + encodeURIComponent(id) + '#destacar')
      .catch(() => warn(true));
  };
  return (
    <Slab>
      <Text style={words.heading}>{FASTER.title}</Text>
      {(['present', 'film'] as const).map((tool) => (
        <Pressable key={tool} accessibilityRole="button" onPressIn={tap} onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool, with: id })} style={({ pressed }) => [styles.way, styles.wayRow, pressed && kit.quietDown]}>
          <Icon name={tool === 'film' ? 'video' : 'film'} size={22} />
          <Text style={[words.body, kit.grow]}>{FASTER[tool]}</Text>
          <Icon name="next" size={18} />
        </Pressable>
      ))}
      <Pressable accessibilityRole="link" onPress={feature} style={({pressed})=>[styles.way,styles.wayRow,pressed && kit.quietDown]}>
        <Icon name="tag" size={22}/>
        <View style={kit.grow}>
          <Text style={words.body}>{M.feature}</Text>
          <Text style={words.label}>{M.terms}</Text>
        </View>
        <Icon name="next" size={18}/>
      </Pressable>
      {failed && <Note tone="warn">{M.failed}</Note>}
    </Slab>
  );
}

/** The one thing to do next: write to the seller, sign in first, or (your own listing) manage it. */
function Next({ listing, onSignIn, bottom }: { listing: AppListing; onSignIn: () => void; bottom: number }) {
  const action = nextFor(listing, onSignIn);
  return action ? <View style={[kit.footer, { paddingBottom: bottom + 14 }]}>{action}</View> : null;
}

function nextFor(listing: AppListing, onSignIn: () => void) {
  const { contact } = listing;
  if (listing.own) return <Gold label={S.shopMine} icon="tag" onPress={() => driver.show({ kind: 'mine' })} />;
  if (contact?.kind === 'whatsapp') return <Gold label={S.shopContact} icon="phone" onPress={() => {
    void tradeCall('/trade', { action: 'track', kind: 'whatsapp', subject: listing.id });
    void Linking.openURL(contact.href);
  }} />;
  if (contact?.kind === 'sign_in') return <Gold label={S.shopSignInToContact} onPress={onSignIn} />;
  return listing.status === 'published' ? <Text style={[words.soft, styles.center]}>{S.shopNoContact}</Text> : null;
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 28 },
  over: { position: 'absolute', top: 0, left: 0, right: 0 },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, height: 120, ...gradient('linear-gradient(180deg, rgba(4,6,10,0.62) 0%, rgba(4,6,10,0) 100%)') },
  // A little lower than the photo's edge: between two points of the screen a line of light would be left.
  melt: { position: 'absolute', bottom: -2, left: 0, right: 0, height: 112, ...gradient('linear-gradient(180deg, rgba(4,6,10,0) 0%, rgba(4,6,10,0.72) 66%, #04060A 100%)') },
  count: { position: 'absolute', right: 18, bottom: 22, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  counted: { fontSize: 14, lineHeight: 18, fontWeight: '600', color: ink.title, fontVariant: ['tabular-nums'] },
  info: { paddingTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: -4 },
  price: { fontSize: 34, lineHeight: 42, fontWeight: '300', color: ink.gold, fontVariant: ['tabular-nums'] },
  badge: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: ink.gold, borderWidth: 1, borderColor: ink.gold, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden' },
  close: { marginTop: -8 },
  sign: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  way: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  wayRow: { minHeight: 50, borderRadius: 12 },
  report: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  center: { textAlign: 'center' },
});
