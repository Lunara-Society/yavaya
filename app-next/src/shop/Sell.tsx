import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiRequest, sessionToken } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { LISTING_CATEGORIES, LISTING_CONDITIONS } from '../../../mobile/src/roxi/tools';
import { color, radius, space, type } from '../design/tokens';
import { driver } from '../roxi/driver';
import { forgetPhotos, shownPhotos } from '../roxi/photos';
import { DESCRIPTION_MAX as DESCRIPTION_LIMIT, readPasted, TITLE_MAX as TITLE_LIMIT } from './paste';
import { S } from '../strings';

/**
 * Selling inside the app. Roxi may fill this in (prepare_listing → driver → here); only the
 * member's own tap on "Publicar" sends it, to the same publish route as the website's form
 * (platform/src/app/api/mercadito/listings/route.ts), so the same rules, limits and token costs apply.
 */

/** The server's MERCADITO_RULES.maxPhotos (platform/src/config/business-rules.ts); the server checks it again. */
const MAX_PHOTOS = 6;
/** Phone photos are large; this keeps each well under the server's 8 MB limit while staying sharp. */
const PHOTO_QUALITY = 0.8;
/** Wait after the last letter before looking a place up. */
const PLACE_PAUSE_MS = 350;
const FALLBACK_CURRENCY = 'USD';

type Place = { id: string; name: string; context: string; currencyCode: string | null };
type Photo = { uri: string; name: string; type: string };
type Props = { fields: Record<string, string>; onClose: () => void };

/** Places Yavaya knows (platform/src/app/api/places): none when the lookup fails, never a made-up place. */
async function findPlaces(query: string): Promise<Place[]> {
  try {
    const reply = await apiRequest(`/api/places?${query}`);
    return reply.ok ? ((reply.body as { places?: Place[] } | null)?.places ?? []) : [];
  } catch {
    return [];
  }
}

export function Sell({ fields, onClose }: Props) {
  const auth = useAuth();
  // Roxi's draft comes with the photos the member showed her in the call ("Roxi ve"); they can be removed.
  const [photos, setPhotos] = useState<Photo[]>(() => (Object.keys(fields).length > 0 ? shownPhotos() : []));
  const [title, setTitle] = useState(fields.title ?? '');
  const [description, setDescription] = useState(fields.description ?? '');
  const [price, setPrice] = useState(fields.price ?? '');
  const [category, setCategory] = useState(fields.category ?? '');
  const [condition, setCondition] = useState(fields.condition ?? '');
  const [place, setPlace] = useState<Place | null>(null);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeHits, setPlaceHits] = useState<Place[]>([]);
  const [currency, setCurrency] = useState(FALLBACK_CURRENCY);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const [pasteNote, setPasteNote] = useState<string | null>(null);
  const filledByRoxi = Object.keys(fields).length > 0;

  // "Trae tus anuncios": fill the form from an ad the member already wrote elsewhere.
  function fillFromPaste() {
    const read = readPasted(pasted);
    if (read.title) setTitle(read.title);
    if (read.description) setDescription(read.description);
    if (read.price) setPrice(read.price);
    if (read.category) setCategory(read.category);
    if (read.condition) setCondition(read.condition);
    const filled = Object.keys(read).length;
    setPasteNote(filled > 0 ? S.sellPasteFilled : S.sellPasteNothing);
    if (filled > 0) setPasteOpen(false);
  }
  useEffect(() => { if (filledByRoxi) forgetPhotos(); }, [filledByRoxi]);

  // Roxi found the place by its id: show its name, and take its country's currency.
  useEffect(() => {
    if (fields.locationId) void lookUpPlace(fields.locationId);
  }, [fields.locationId]);

  async function lookUpPlace(id: string) {
    const found = (await findPlaces(`id=${encodeURIComponent(id)}`))[0];
    if (found) choosePlace(found);
  }

  // The member types a town: look it up after a short pause.
  useEffect(() => {
    const asked = placeQuery.trim();
    if (!asked || asked === place?.name) return setPlaceHits([]);
    const timer = setTimeout(async () => setPlaceHits(await findPlaces(`settlements=1&q=${encodeURIComponent(asked)}`)), PLACE_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [placeQuery, place?.name]);

  function choosePlace(found: Place) {
    setPlace(found);
    setPlaceQuery(found.name);
    setPlaceHits([]);
    setCurrency(found.currencyCode ?? FALLBACK_CURRENCY);
  }

  async function addPhotos(fromCamera: boolean) {
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return;
    const permission = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: PHOTO_QUALITY, allowsMultipleSelection: !fromCamera, selectionLimit: room };
    const result = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return;
    const picked = result.assets.slice(0, room).map((asset, index) => ({
      uri: asset.uri,
      name: asset.fileName ?? `foto-${Date.now()}-${index}.jpg`,
      type: asset.mimeType ?? 'image/jpeg',
    }));
    setPhotos((shown) => [...shown, ...picked]);
  }

  const ready = photos.length > 0 && title.trim() && description.trim() && price.trim() && category && condition && place;

  async function publish() {
    if (!ready || sending || !place) return setProblem(ready ? null : S.sellMissing);
    setSending(true);
    setProblem(null);
    const form = new FormData();
    const entries: Record<string, string> = {
      mode: 'create',
      listingId: Crypto.randomUUID(),
      title, description, price, currency, category, condition,
      locationId: place.id,
    };
    Object.entries(entries).forEach(([key, value]) => form.append(key, value));
    // React Native sends a { uri, name, type } part as the file itself.
    photos.forEach((photo) => form.append('photos', photo as unknown as Blob));
    try {
      const response = await fetch(`${SERVER_URL}/api/mercadito/listings`, {
        method: 'POST',
        headers: { accept: 'application/json', authorization: `Bearer ${sessionToken() ?? ''}` },
        body: form,
      });
      const reply = (await response.json().catch(() => null)) as { ok?: boolean; id?: string; message?: string } | null;
      if (reply?.ok && reply.id) return driver.show({ kind: 'listing', id: reply.id });
      setProblem(reply?.message ?? S.sellFailed);
    } catch {
      setProblem(S.sellFailed);
    } finally {
      setSending(false);
    }
  }

  if (auth.status !== 'signed_in') {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>{S.sellSignIn}</Text>
        <Pressable accessibilityRole="button" onPress={() => void auth.signIn('google')} style={styles.primary}><Text style={styles.primaryText}>{S.googleSignIn}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.secondary}><Text style={styles.secondaryText}>{S.shopBack}</Text></Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>{S.sellTitle}</Text>
        {filledByRoxi ? <Text style={styles.roxi}>{S.shopRoxiFilled}</Text> : null}
        {pasteNote ? <Text style={styles.roxi}>{pasteNote}</Text> : null}
        {pasteOpen ? (
          <View style={styles.paste}>
            <Text style={styles.meta}>{S.sellPasteHint}</Text>
            <TextInput value={pasted} onChangeText={setPasted} placeholder={S.sellPastePlaceholder} placeholderTextColor={color.textSecondary} style={[styles.input, styles.multiline]} multiline maxLength={DESCRIPTION_LIMIT} autoFocus />
            <View style={styles.photoButtons}>
              <Pressable accessibilityRole="button" onPress={() => setPasteOpen(false)} style={styles.secondary}><Text style={styles.secondaryText}>{S.mineCancel}</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={fillFromPaste} style={styles.secondary}><Text style={styles.secondaryText}>{S.sellPasteFill}</Text></Pressable>
            </View>
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => { setPasteOpen(true); setPasteNote(null); }} style={styles.secondary}>
            <Text style={styles.secondaryText}>{S.sellPasteOpen}</Text>
          </Pressable>
        )}

        <Text style={styles.label}>{S.sellPhotos} ({photos.length}/{MAX_PHOTOS})</Text>
        <ScrollView horizontal contentContainerStyle={styles.photos}>
          {photos.map((photo) => (
            <Pressable key={photo.uri} accessibilityRole="button" accessibilityLabel={S.sellRemovePhoto} onLongPress={() => setPhotos((shown) => shown.filter((p) => p.uri !== photo.uri))}>
              <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityIgnoresInvertColors />
            </Pressable>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <View style={styles.photoButtons}>
              <Pressable accessibilityRole="button" onPress={() => void addPhotos(true)} style={styles.secondary}><Text style={styles.secondaryText}>{S.sellTakePhoto}</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => void addPhotos(false)} style={styles.secondary}><Text style={styles.secondaryText}>{S.sellAddPhoto}</Text></Pressable>
            </View>
          ) : null}
        </ScrollView>

        <Text style={styles.label}>{S.sellName}</Text>
        <TextInput value={title} onChangeText={setTitle} style={styles.input} maxLength={TITLE_LIMIT} placeholderTextColor={color.textSecondary} />
        <Text style={styles.label}>{S.sellDescription}</Text>
        <TextInput value={description} onChangeText={setDescription} style={[styles.input, styles.multiline]} multiline maxLength={DESCRIPTION_LIMIT} />
        <Text style={styles.label}>{S.sellPrice} ({currency})</Text>
        <TextInput value={price} onChangeText={setPrice} style={styles.input} keyboardType="decimal-pad" />

        <Text style={styles.label}>{S.sellCategory}</Text>
        <Chips options={LISTING_CATEGORIES} names={S.categories} chosen={category} choose={setCategory} />
        <Text style={styles.label}>{S.sellCondition}</Text>
        <Chips options={LISTING_CONDITIONS} names={S.conditions} chosen={condition} choose={setCondition} />

        <Text style={styles.label}>{S.sellPlace}</Text>
        <TextInput value={placeQuery} onChangeText={(value) => { setPlaceQuery(value); if (place && value !== place.name) setPlace(null); }} placeholder={S.sellPlaceSearch} placeholderTextColor={color.textSecondary} style={styles.input} />
        {place ? <Text style={styles.meta}>{place.name}, {place.context}</Text> : null}
        {placeHits.map((hit) => (
          <Pressable key={hit.id} accessibilityRole="button" onPress={() => choosePlace(hit)} style={styles.hit}>
            <Text style={styles.body}>{hit.name}</Text>
            <Text style={styles.meta}>{hit.context}</Text>
          </Pressable>
        ))}
        {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      </ScrollView>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.secondary}><Text style={styles.secondaryText}>{S.shopBack}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: sending }} onPress={() => void publish()} style={[styles.primary, !ready && styles.dim]}>
          {sending ? <ActivityIndicator color={color.void} /> : <Text style={styles.primaryText}>{S.sellPublish}</Text>}
        </Pressable>
      </View>
    </View>
  );
}

function Chips({ options, names, chosen, choose }: { options: readonly string[]; names: Record<string, string>; chosen: string; choose: (value: string) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((option) => (
        <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: option === chosen }} onPress={() => choose(option)} style={[styles.chip, option === chosen && styles.chipOn]}>
          <Text style={option === chosen ? styles.chipTextOn : styles.chipText}>{names[option] ?? option}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Photos in the strip: small enough that three fit across a phone. */
const PHOTO_SIZE = 96;
/** A description box tall enough for a few lines. */
const DESCRIPTION_HEIGHT = 120;
const DIM_OPACITY = 0.5;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.void },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[4], padding: space[5] },
  form: { padding: space[5], gap: space[2], paddingBottom: space[7] },
  heading: { color: color.metal, fontSize: type.button, fontWeight: '600', marginBottom: space[2] },
  roxi: { color: color.void, backgroundColor: color.metal, borderRadius: radius.panel, padding: space[3], overflow: 'hidden', fontSize: type.pill },
  paste: { gap: space[2] },
  label: { color: color.textSecondary, fontSize: type.pill, marginTop: space[3] },
  input: { color: color.text, fontSize: type.status, borderWidth: 1, borderColor: color.hairline, borderRadius: radius.panel, backgroundColor: color.glass, paddingHorizontal: space[4], paddingVertical: space[3] },
  multiline: { minHeight: DESCRIPTION_HEIGHT, textAlignVertical: 'top' },
  photos: { gap: space[3], alignItems: 'center' },
  photo: { width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: radius.panel },
  photoButtons: { gap: space[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingVertical: space[2], paddingHorizontal: space[3] },
  chipOn: { backgroundColor: color.metal, borderColor: color.metal },
  chipText: { color: color.text, fontSize: type.pill },
  chipTextOn: { color: color.void, fontSize: type.pill, fontWeight: '600' },
  hit: { paddingVertical: space[2], borderBottomWidth: 1, borderBottomColor: color.hairline },
  body: { color: color.text, fontSize: type.status },
  meta: { color: color.textSecondary, fontSize: type.pill },
  problem: { color: color.text, backgroundColor: color.glass, borderWidth: 1, borderColor: color.metal, borderRadius: radius.panel, padding: space[3], marginTop: space[3] },
  actions: { flexDirection: 'row', gap: space[3], padding: space[4], borderTopWidth: 1, borderTopColor: color.hairline, backgroundColor: color.glass },
  primary: { flex: 1, alignItems: 'center', borderRadius: radius.pill, backgroundColor: color.metal, paddingVertical: space[3], paddingHorizontal: space[4] },
  primaryText: { color: color.void, fontSize: type.pill, fontWeight: '600' },
  secondary: { borderRadius: radius.pill, borderWidth: 1, borderColor: color.metalSoft, paddingVertical: space[3], paddingHorizontal: space[4] },
  secondaryText: { color: color.text, fontSize: type.pill },
  dim: { opacity: DIM_OPACITY },
});
