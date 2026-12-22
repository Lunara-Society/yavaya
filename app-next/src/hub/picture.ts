import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type Svg from 'react-native-svg';
import { failed } from '../alerts/health';

/**
 * Turns a drawing on the screen into a picture kept on the phone: to be sent, or to be read by the graphics chip.
 * Everything happens here. Null when the phone could not.
 */
export async function pictureOf(drawing: RefObject<Svg | null>, name: string, width: number, height: number): Promise<string | null> {
  try {
    const base64 = await new Promise<string>((resolve, reject) => {
      if (!drawing.current) return reject(new Error('no drawing'));
      drawing.current.toDataURL(resolve, { width, height });
    });
    const file = new File(Paths.cache, `${name}.png`);
    if (file.exists) file.delete();
    file.create();
    file.write(base64, { encoding: 'base64' });
    return file.uri;
  } catch (error) {
    failed(error, 'picture');
    return null;
  }
}

/** The same, handed to whatever app the member picks: a card for a WhatsApp status, a poster for a group. */
export async function sharePicture(drawing: RefObject<Svg | null>, name: string, title: string, width: number, height: number): Promise<boolean> {
  const uri = await pictureOf(drawing, name, width, height);
  if (!uri) return false;
  try {
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title });
    return true;
  } catch (error) {
    failed(error, 'picture-share');
    return false;
  }
}
