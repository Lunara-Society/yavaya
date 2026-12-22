import { Linking, Share } from 'react-native';

/**
 * Handing something to another app: a call, a message, a map. Each one opens ready and stops there;
 * the member is always the one who sends it. Says whether the phone could.
 */
const openUrl = async (url: string): Promise<boolean> => {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
};

/** Everything that is not a digit. Matches the "+" and spaces of "+505 8888"; never matches "8". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%5CD */
const NOT_DIGITS = /\D/g;

export const call = (phone: string): Promise<boolean> => openUrl(`tel:${phone.length > 6 ? '+' : ''}${phone.replace(NOT_DIGITS, '')}`);
/** A short number, dialled as it is written: emergencies have no country code. */
export const callShort = (number: string): Promise<boolean> => openUrl(`tel:${number.replace(NOT_DIGITS, '')}`);
export const whatsapp = (text: string, phone = ''): Promise<boolean> => openUrl(`https://wa.me/${phone.replace(NOT_DIGITS, '')}?text=${encodeURIComponent(text)}`);
export const map = (place: string): Promise<boolean> => openUrl(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`);
export const share = async (message: string): Promise<void> => { await Share.share({ message }).catch(() => undefined); };
