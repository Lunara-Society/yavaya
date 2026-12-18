import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Alert, Pressable, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { S } from '../strings';
import type { RoxiPhoto } from './photos';

/** The sell screen's quality: sharp enough for a listing, light enough to send quickly. */
const PHOTO_QUALITY = 0.8;

type Props = { style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle> };

async function pick(fromCamera: boolean): Promise<RoxiPhoto | null> {
  const permission = fromCamera
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: PHOTO_QUALITY };
  const result = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return { uri: asset.uri, name: asset.fileName ?? `roxi-${Date.now()}.jpg`, type: asset.mimeType ?? 'image/jpeg' };
}

/**
 * "Roxi ve": during a call, the member shows Roxi a photo (camera or gallery) and she sees it:
 * something to sell, a letter to read, a plant or an animal. Shown only while she is live.
 */
export function RoxiPhotoButton({ style, textStyle }: Props) {
  const voice = useRoxi();
  const [sending, setSending] = useState(false);
  if (voice.phase !== 'live' || !voice.showPhoto) return null;
  const show = voice.showPhoto;

  async function send(fromCamera: boolean) {
    const photo = await pick(fromCamera);
    if (!photo) return;
    setSending(true);
    try {
      await show(photo, S.roxiPhotoCaption);
    } finally {
      setSending(false);
    }
  }

  const choose = () => Alert.alert(S.roxiPhotoLabel, undefined, [
    { text: S.sellTakePhoto, onPress: () => void send(true) },
    { text: S.roxiFromGallery, onPress: () => void send(false) },
    { text: S.close, style: 'cancel' },
  ]);

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={S.roxiPhotoLabel} accessibilityState={{ busy: sending }}
      disabled={sending} onPress={choose} style={style}>
      <Text style={textStyle} numberOfLines={1} adjustsFontSizeToFit>{sending ? S.roxiPhotoSending : S.roxiPhoto}</Text>
    </Pressable>
  );
}
