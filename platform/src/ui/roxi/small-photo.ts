import { MIND_RULES } from '@/config/business-rules';

/**
 * A photo for Roxi to look at: made small on the telephone, because a prepaid plan pays for every megabyte, and drawn
 * again, so that what the camera wrote inside it (where and when it was taken) stays behind. Null when the browser cannot
 * open it. The letters of a paper are still read at this size.
 */
const EDGES = [1400, 1100, 800] as const;
const QUALITY = 0.78;
/** Base64 writes three bytes with four letters. */
const LONGEST = (MIND_RULES.photoMaxBytes * 4) / 3;

export async function smallPhoto(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
      for (const edge of EDGES) {
        const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const pen = canvas.getContext('2d');
        if (!pen) return null;
        // A drawing without a background is read on white, not on black.
        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, canvas.width, canvas.height);
        pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const photo = canvas.toDataURL('image/jpeg', QUALITY);
        if (photo.startsWith('data:image/jpeg') && photo.length <= LONGEST) return photo;
      }
      return null;
    } finally { bitmap.close(); }
  } catch { return null; }
}
