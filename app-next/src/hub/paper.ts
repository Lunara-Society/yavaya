import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { failed } from '../alerts/health';

/** Turns a page into a PDF on the phone, without sending it anywhere, and offers it to whatever app the member picks. */
export async function sharePdf(html: string, title: string): Promise<boolean> {
  try {
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title });
    return true;
  } catch (error) {
    failed(error, 'pdf');
    return false;
  }
}

/** Sends the page straight to a printer, when there is one. */
export async function print(html: string): Promise<void> {
  // Closing the phone's printing window without printing arrives here as an error; it is a decision, not a failure.
  await Print.printAsync({ html }).catch(() => undefined);
}
