import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { listingBrief } from './brief';
import { color, radius, space, type } from '../design/tokens';
import { Icon } from '../hub/icons';
import { Report } from '../hub/Report';
import { driver } from '../roxi/driver';
import { S } from '../strings';
import { SAFETY } from '../words/safety';
import { FASTER, SELL, STALL } from '../words/shared';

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

/** Photos are shown 4:3, the shape most phone photos of things for sale are taken in. */
const PHOTO_ASPECT = 0.75;
const NOT_FOUND = 404;

const STATUS_BADGE: Record<string, string | undefined> = { sold: S.shopSold, reserved: S.shopReserved };

type Props = { id: string; onBack: () => void };

/** One listing, read from the server with the member's sign-in so contact follows the website's rules. */
export function ListingView({ id, onBack }: Props) {
  const auth = useAuth();
  const { width } = useWindowDimensions();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [reporting, setReporting] = useState(false);
  const voice = useRoxi();
  // The listing's facts wait here while the call opens, and go to Roxi as soon as she is live.
  const waiting = useRef<string | null>(null);
  const { phase, context, say } = voice;
  useEffect(() => {
    if (phase !== 'live' || !waiting.current) return;
    context(waiting.current);
    waiting.current = null;
    say(S.askRoxiOpener);
  }, [phase, context, say]);

  const fetchListing = useCallback(async () => {
    setLoad({ state: 'loading' });
    const reply = await apiRequest(`/api/mobile/v1/mercadito/${id}`).catch(() => null);
    if (reply?.ok) return setLoad({ state: 'ready', listing: reply.body as AppListing });
    setLoad({ state: reply?.status === NOT_FOUND ? 'gone' : 'error' });
  }, [id]);

  // Signing in changes what the listing offers (contact appears), so read it again then.
  useEffect(() => { void fetchListing(); }, [fetchListing, auth.status]);

  if (load.state === 'loading') return <View style={styles.center}><ActivityIndicator color={color.metal} /></View>;
  if (load.state !== 'ready') {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>{load.state === 'gone' ? S.shopGone : S.shopError}</Text>
        <Pressable accessibilityRole="button" onPress={load.state === 'gone' ? onBack : () => void fetchListing()} style={styles.secondary}>
          <Text style={styles.secondaryText}>{load.state === 'gone' ? S.shopBack : S.shopRetry}</Text>
        </Pressable>
      </View>
    );
  }

  const { listing } = load;
  const badge = STATUS_BADGE[listing.status];
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
          {listing.photos.map((uri) => (
            <Image key={uri} source={{ uri }} style={{ width, height: width * PHOTO_ASPECT }} resizeMode="cover" accessibilityIgnoresInvertColors />
          ))}
        </ScrollView>
        <View style={styles.info}>
          <View style={styles.row}>
            <Text style={styles.price}>{listing.price}</Text>
            {listing.featured ? <Text style={styles.badge}>{S.shopFeatured}</Text> : null}
            {badge ? <Text style={styles.badge}>{badge}</Text> : null}
          </View>
          <Text style={styles.title}>{listing.title}</Text>
          <Text style={styles.meta}>{[listing.place, listing.category, listing.condition].join(' · ')}</Text>
          <Text style={styles.body}>{listing.description}</Text>
          <View style={styles.seller}>
            <Text style={styles.meta}>{S.shopSeller}</Text>
            <Text style={styles.sellerName}>{listing.seller.displayName}</Text>
            {listing.seller.phoneVerified ? <Text style={styles.meta}>{S.shopVerifiedPhone}</Text> : null}
            {listing.behalf ? <Text style={styles.meta}>{SELL.behalfShown(listing.behalf)}</Text> : null}
            <Pressable accessibilityRole="button" onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool: 'stall', with: listing.seller.yayId })} style={styles.stall}>
              <Text style={styles.stallText}>{STALL.visit}  ›</Text>
            </Pressable>
          </View>
          {listing.own && listing.status === 'published' ? (
            <View style={styles.faster}>
              <Text style={styles.sellerName}>{FASTER.title}</Text>
              {(['present', 'film'] as const).map((tool) => (
                <Pressable key={tool} accessibilityRole="button" onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool, with: listing.id })} style={styles.way}>
                  <Icon name={tool === 'film' ? 'video' : 'film'} size={21} tint={color.metal} /><Text style={styles.wayText}>{FASTER[tool]}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {listing.status === 'published' || listing.status === 'reserved' ? (
            <Pressable
              accessibilityRole="button"
              style={[styles.secondary, styles.ask]}
              onPress={() => driver.show({ kind: 'meet', id: listing.id, title: listing.title, role: listing.own ? 'seller' : 'buyer' })}
            >
              <Text style={styles.secondaryText}>{S.meetOpen}</Text>
            </Pressable>
          ) : null}
          {listing.own ? null : (
            <Pressable accessibilityRole="button" style={[styles.secondary, styles.ask]} onPress={() => {
              waiting.current = listingBrief(listing);
              if (phase === 'live') { context(waiting.current); waiting.current = null; say(S.askRoxiOpener); }
              else void voice.start();
            }}>
              <Text style={styles.secondaryText}>{S.askRoxi}</Text>
            </Pressable>
          )}
          {listing.own ? null : (
            <Pressable accessibilityRole="button" onPress={() => setReporting(true)} hitSlop={8} style={styles.report}>
              <Icon name="flag" size={16} weight={1.7} tint={color.textSecondary} /><Text style={styles.meta}>{SAFETY.reportOrBlock}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.secondary}><Text style={styles.secondaryText}>{S.shopBack}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => void Share.share({ message: listing.url })} style={styles.secondary}>
          <Text style={styles.secondaryText}>{S.shopShare}</Text>
        </Pressable>
        <Action listing={listing} onSignIn={() => void auth.signIn('google')} />
      </View>
      {reporting ? <Report kind="listing" id={listing.id} yayId={listing.seller.yayId} onClose={(blocked) => { setReporting(false); if (blocked) onBack(); }} /> : null}
    </View>
  );
}

/** The one thing to do next: write to the seller, sign in first, or (your own listing) manage it. */
function Action({ listing, onSignIn }: { listing: AppListing; onSignIn: () => void }) {
  if (listing.own) {
    return <Primary label={S.shopMine} onPress={() => driver.show({ kind: 'mine' })} />;
  }
  if (listing.contact?.kind === 'whatsapp') {
    const { href } = listing.contact;
    return <Primary label={S.shopContact} onPress={() => void Linking.openURL(href)} />;
  }
  if (listing.contact?.kind === 'sign_in') return <Primary label={S.shopSignInToContact} onPress={onSignIn} />;
  return listing.status === 'published' ? <Text style={styles.meta}>{S.shopNoContact}</Text> : null;
}

function Primary({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.primary}>
      <Text style={styles.primaryText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.void },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[4], padding: space[5], backgroundColor: color.void },
  scroll: { paddingBottom: space[7] },
  info: { padding: space[5], gap: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' },
  price: { color: color.metal, fontSize: type.button, fontWeight: '600' },
  badge: { color: color.void, backgroundColor: color.metal, borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[1], overflow: 'hidden', fontSize: type.pill },
  title: { color: color.text, fontSize: type.button, fontWeight: '600' },
  meta: { color: color.textSecondary, fontSize: type.pill },
  body: { color: color.text, fontSize: type.status, lineHeight: type.statusLine },
  seller: { marginTop: space[4], padding: space[4], gap: space[1], borderRadius: radius.panel, borderWidth: 1, borderColor: color.hairline, backgroundColor: color.glass },
  sellerName: { color: color.text, fontSize: type.status, fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderTopWidth: 1, borderTopColor: color.hairline, backgroundColor: color.glass },
  primary: { flex: 1, alignItems: 'center', borderRadius: radius.pill, backgroundColor: color.metal, paddingVertical: space[3], paddingHorizontal: space[4] },
  primaryText: { color: color.void, fontSize: type.pill, fontWeight: '600' },
  secondary: { borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingVertical: space[3], paddingHorizontal: space[4] },
  secondaryText: { color: color.text, fontSize: type.pill },
  ask: { marginTop: space[4], alignItems: 'center' },
  stall: { minHeight: 44, justifyContent: 'center' },
  stallText: { color: color.metal, fontSize: type.pill, fontWeight: '600' },
  faster: { marginTop: space[4], padding: space[4], gap: space[1], borderRadius: radius.panel, borderWidth: 1, borderColor: color.metalSoft, backgroundColor: color.glass },
  way: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space[3] },
  wayText: { flexShrink: 1, color: color.metal, fontSize: type.pill, fontWeight: '600' },
  report: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[2], minHeight: 48, marginTop: space[3] },
});
