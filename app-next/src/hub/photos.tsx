import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { failed } from '../alerts/health';
import { PHOTO as W } from '../words/shared';
import { done, tap } from './feel';
import { Icon } from './icons';
import { ink, obsidian, recess, words } from './material';

/**
 * Photos, made light before they travel. A phone's photo weighs four megabytes and an ad needs a
 * tenth of that: on a prepaid plan it is the difference between publishing and giving up.
 */
export type Photo = { uri: string; name: string; type: string };

const LONGEST = 1600;
const QUALITY = 0.76;

/** Shrinks a photo and turns it to JPEG. Null when the phone cannot read it. */
export async function lighten(uri: string, width?: number, height?: number): Promise<Photo | null> {
  try {
    const size = width && height ? { width, height } : await Image.getSize(uri);
    const context = ImageManipulator.manipulate(uri);
    // A photo already smaller is only turned to JPEG: enlarging it would add weight and nothing else.
    if (Math.max(size.width, size.height) > LONGEST) context.resize(size.height > size.width ? { height: LONGEST } : { width: LONGEST });
    const saved = await (await context.renderAsync()).saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
    return { uri: saved.uri, name: `foto-${Date.now()}.jpg`, type: 'image/jpeg' };
  } catch (error) {
    failed(error, 'photo');
    return null;
  }
}

export type Picked = { photos: Photo[]; problem: string | null };

export async function pickPhotos(from: 'camera' | 'gallery', room: number): Promise<Picked> {
  const camera = from === 'camera';
  // The gallery opens Android's own picker, which shows the app only what is chosen: it needs no permission.
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return { photos: [], problem: W.denied };
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsMultipleSelection: !camera && room > 1, selectionLimit: room };
  const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled) return { photos: [], problem: null };
  const light = await Promise.all(result.assets.slice(0, room).map((asset) => lighten(asset.uri, asset.width, asset.height)));
  const photos = light.filter((photo): photo is Photo => photo !== null);
  return { photos, problem: photos.length < light.length ? W.heavy : null };
}

/** The strip of photos, with the two ways to add one. While there is none, the way in fills the width. */
export function PhotoStrip({ photos, most, onChange, first, hint }: { photos: Photo[]; most: number; onChange: (photos: Photo[]) => void; first?: string; hint?: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const add = async (from: 'camera' | 'gallery') => {
    tap();
    setBusy(true);
    const picked = await pickPhotos(from, most - photos.length).catch((error: unknown) => { failed(error, 'photo'); return { photos: [], problem: W.heavy }; });
    setBusy(false);
    setProblem(picked.problem);
    if (picked.photos.length) { done(); onChange([...photos, ...picked.photos]); }
  };
  const ways = (
    <View style={photos.length ? styles.waysSmall : styles.ways}>
      {([['camera', W.take, 'camera'], ['gallery', W.pick, 'plus']] as const).map(([from, label, icon]) => (
        <Pressable key={from} accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={() => void add(from)} style={({ pressed }) => [obsidian, styles.way, photos.length ? styles.waySmall : null, pressed && styles.down]}>
          <Icon name={icon} size={photos.length ? 22 : 30} weight={1.5} />
          <Text style={[photos.length ? words.label : words.body, styles.center]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
  return (
    <View style={styles.strip}>
      {photos.length === 0 && first ? <Text style={words.heading}>{first}</Text> : null}
      {photos.length === 0 && hint ? <Text style={words.label}>{hint}</Text> : null}
      {photos.length === 0 ? (busy ? <View style={[recess, styles.busy]}><ActivityIndicator color={ink.gold} /></View> : ways) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {photos.map((photo) => (
            <View key={photo.uri}>
              <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityIgnoresInvertColors />
              <Pressable accessibilityRole="button" accessibilityLabel={W.remove} hitSlop={10} onPress={() => { tap(); onChange(photos.filter((other) => other.uri !== photo.uri)); }} style={styles.remove}><Icon name="close" size={18} tint={ink.title} weight={2} /></Pressable>
            </View>
          ))}
          {photos.length < most ? (busy ? <ActivityIndicator color={ink.gold} style={styles.photo} /> : ways) : null}
        </ScrollView>
      )}
      {problem ? <Text accessibilityLiveRegion="polite" style={[words.label, { color: ink.ember }]}>{problem}</Text> : null}
    </View>
  );
}

const SIDE = 148;
const styles = StyleSheet.create({
  strip: { gap: 8 },
  ways: { flexDirection: 'row', gap: 12 },
  waysSmall: { gap: 8 },
  way: { flex: 1, minHeight: 116, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 12 },
  waySmall: { minHeight: (SIDE - 8) / 2, width: 116, gap: 4, padding: 6, borderRadius: 16 },
  down: { transform: [{ scale: 0.98 }] },
  center: { textAlign: 'center' },
  busy: { minHeight: 116, alignItems: 'center', justifyContent: 'center' },
  row: { gap: 10, alignItems: 'center' },
  photo: { width: SIDE, height: SIDE, borderRadius: 18, backgroundColor: '#11151D' },
  remove: { position: 'absolute', top: 7, right: 7, width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(5,7,11,0.78)' },
});
