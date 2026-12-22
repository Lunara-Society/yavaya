// The home, without Roxi's films: what is looked at is where its words and buttons fall.
export const entry = `
import { View } from 'react-native';
import { Districts } from './src/market/Districts';
import { HubHost } from './src/hub/HubHost';
const nothing = () => undefined;
// GUEST=1 is somebody without an account: the button to sign in takes the seller's place.
const pill = <View style={{ height: 44, width: 190, borderRadius: 22, borderWidth: 1, borderColor: '#8E8E8E', backgroundColor: '#131314' }} />;
export default () => <View style={{ flex: 1, backgroundColor: '#000', paddingTop: 34, paddingBottom: 20 }}>
  <HubHost />
  <Districts reader={false} sound setSound={nothing} arrival="open" reduced foreground greet={nothing} finish={nothing} interrupt={nothing} speaking={false} replay={nothing} google={${process.env.GUEST === '1' ? 'pill' : 'null'}} browse={nothing} />
</View>;`;
// SIZE=360x640 looks at it on a small phone.
const [width, height] = (process.env.SIZE ?? '412x892').split('x').map(Number);
export const size = { width, height };
export const api = {};
// With SENSES=0 it is a phone that cannot write down what is said to it.
export const senses = process.env.SENSES !== '0';
const wait = (page, ms) => page.waitForTimeout(ms);
export const shots = {
  home: (page) => wait(page, 2500),
  // The question lets an example through.
  example: (page) => wait(page, 2600),
  asked: async (page) => { await page.getByRole('button', { name: '¿Qué necesitás?' }).click(); await wait(page, 3000); },
};
