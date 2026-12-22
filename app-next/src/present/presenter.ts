import { requireOptionalNativeModule } from 'expo';
import { failed } from '../alerts/health';

/** The part of the phone that joins the film and the product (modules/presenter). An app installed before it existed does not have it. */
export type Product = { photo: string; title: string; price: string; place: string; foot: string };
type Native = {
  make: (product: Product) => Promise<string>;
  cancel: () => Promise<void>;
  addListener: (name: 'progress', listener: (event: { part: number }) => void) => { remove: () => void };
};
const native = requireOptionalNativeModule<Native>('Presenter');
const STOPPED = 'ERR_PRESENTER_STOPPED';

export const canPresent = (): boolean => native !== null;
export type Made = { uri: string } | { stopped: true } | { failed: true };

/** Makes the video and says how far it is, 0 to 1. Leaving on purpose is not a failure. */
export async function present(product: Product, onPart: (part: number) => void): Promise<Made> {
  if (!native) return { failed: true };
  const watch = native.addListener('progress', ({ part }) => onPart(part));
  try {
    return { uri: await native.make(product) };
  } catch (error) {
    if ((error as { code?: string }).code === STOPPED) return { stopped: true };
    failed(error, 'present');
    return { failed: true };
  } finally {
    watch.remove();
  }
}

export const stopPresenting = (): void => { void native?.cancel(); };
