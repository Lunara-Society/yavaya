import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type Svg from 'react-native-svg';
import { failed } from '../alerts/health';

/**
 * Turns a drawing on the screen into a picture the member can send: a card for a WhatsApp status, a
 * poster for a group. Everything happens on the phone.
 */
export async function sharePicture(drawing: RefObject<Svg | null>, name: string, title: string, width: number, height: number): Promise<boolean> {
  try {
    const base64 = await new Promise<string>((resolve, reject) => {
      if (!drawing.current) return reject(new Error('no drawing'));
      drawing.current.toDataURL(resolve, { width, height });
    });
    const file = new File(Paths.cache, `${name}.png`);
    if (file.exists) file.delete();
    file.create();
    file.write(base64, { encoding: 'base64' });
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png', dialogTitle: title });
    return true;
  } catch (error) {
    failed(error, 'picture');
    return false;
  }
}
