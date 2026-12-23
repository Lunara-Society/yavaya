// Opens one of the app's real screens (src/hub, src/salud…) in a browser: React Native becomes react-native-web, the phone's own
// parts become the small stand-ins in ./stubs, and the server is whatever the plan says. Used by check.mjs, which takes pictures
// of them, and by ../studio/story/clips.mjs, which films them. None of this ships with the app.
//
// `plan` exports `entry` (TSX for the root component, default export) and may export `api` (path → answer), `disk`, `size`…
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const here = import.meta.dirname;
const { leavesOut, MEDICAL_FILES } = createRequire(import.meta.url)('../store/medical-files.cjs');
const app = path.resolve(here, '../..');
const tools = process.env.SCREENS;
const { chromium } = createRequire(import.meta.url)('playwright');
const outside = createRequire(path.join(tools, 'index.js'));
const esbuild = outside('esbuild');

const stub = (name) => path.join(here, 'stubs', name);
const swaps = {
  'expo': 'quiet.ts', 'expo-gl': 'gl.tsx', 'expo-haptics': 'quiet.ts', 'expo-file-system': 'files.ts', 'expo-secure-store': 'secrets.ts', 'expo-speech': 'quiet.ts',
  'expo-print': 'quiet.ts', 'expo-sharing': 'quiet.ts', 'expo-updates': 'quiet.ts', 'expo-constants': 'constants.ts', 'expo-web-browser': 'quiet.ts',
  'expo-notifications': 'quiet.ts', 'expo-background-task': 'quiet.ts', 'expo-task-manager': 'quiet.ts', 'expo-camera': 'camera.tsx', 'expo-image-picker': 'quiet.ts',
  'expo-image-manipulator': 'quiet.ts', 'expo-crypto': 'quiet.ts', 'expo-video': 'quiet.ts', 'expo-audio': 'quiet.ts', 'expo-asset': 'asset.ts', 'expo-network': 'quiet.ts',
};
const swapped = { 'business/auth': 1, 'roxi/voice-context': 1, 'core/env': 1, '.mp4': 1, '.mp3': 1 };
let opened = 0;

/** For a film every scene is drawn as finely as it is seen, however long that takes here: it is never made coarser halfway. */
const patient = (source) => source.replace(/perPoint: 2,/, 'perPoint: 3,').replace(/export const due = [^\n]+/, 'export const due = () => true;').replace(/export const tooMuch = [^\n]+/, 'export const tooMuch = () => false;');

export async function openPlan(plan, { scale, now, film = false } = {}) {
  const size = plan.size ?? { width: 412, height: 892 };
  // What a film shows is what people will read, so there the app has its real address. Nothing reaches it: every call is answered here.
  const server = film ? 'https://yavaya.lat' : 'https://server.invalid';
  const bundle = await esbuild.build({
    stdin: { contents: `import { createRoot } from 'react-dom/client'; import { SafeAreaProvider } from 'react-native-safe-area-context'; import Root from 'plan-entry';
      createRoot(document.getElementById('root')).render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: innerWidth, height: innerHeight }, insets: { top: 34, bottom: 20, left: 0, right: 0 } }}><Root /></SafeAreaProvider>);`, resolveDir: app, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', jsx: 'automatic', define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"', 'process.env.EXPO_OS': '"web"', 'process.env.EXPO_PUBLIC_CHECK': '"1"', 'process.env.SCREEN_SERVER': JSON.stringify(server), 'process.env.EXPO_PUBLIC_MEDICAL': JSON.stringify(process.env.EXPO_PUBLIC_MEDICAL ?? ''), global: 'globalThis' },
    resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.jsx', '.json'], mainFields: ['browser', 'module', 'main'],
    loader: { '.png': 'dataurl', '.webp': 'dataurl', '.jpg': 'dataurl', '.photo': 'dataurl', '.js': 'jsx', '.mp4': 'empty', '.mp3': 'empty', '.m4a': 'empty', '.ttf': 'empty' },
    plugins: [{
      name: 'stand-ins',
      setup(build) {
        build.onResolve({ filter: /^plan-entry$/ }, () => ({ path: 'plan-entry', namespace: 'plan' }));
        build.onLoad({ filter: /.*/, namespace: 'plan' }, () => ({ contents: plan.entry, resolveDir: app, loader: 'tsx' }));
        const web = outside.resolve('react-native-web').replace(/cjs\/index\.js$/, 'index.js');
        build.onResolve({ filter: /^react-native$/ }, () => ({ path: 'react-native', namespace: 'rn' }));
        // EXPO_PUBLIC_MEDICAL=none draws the app made for Google Play: what it does not have is an empty file, as in metro.config.js.
        if (leavesOut) build.onLoad({ filter: MEDICAL_FILES }, () => ({ contents: 'module.exports = {};', loader: 'js' }));
        // What react-native-web leaves out and a library still imports by name.
        build.onLoad({ filter: /.*/, namespace: 'rn' }, () => ({ contents: `export * from ${JSON.stringify(web)}; export { TurboModuleRegistry, PermissionsAndroid } from ${JSON.stringify(stub('quiet.ts'))};`, resolveDir: app }));
        build.onResolve({ filter: /^react(-dom)?(\/.*)?$/ }, (args) => ({ path: outside.resolve(args.path) }));
        // Two files whose names differ only in their capitals (Fiado.tsx, fiado.ts) are two files, as on the phone.
        build.onResolve({ filter: /^\.{1,2}\// }, (args) => {
          if (args.resolveDir.includes('node_modules')) return undefined;
          const found = ['', '.web.tsx', '.web.ts', '.tsx', '.ts', '/index.ts', '/index.tsx'].map((end) => path.resolve(args.resolveDir, args.path + end)).find((file) => existsSync(file) && statSync(file).isFile());
          return found && !Object.keys(swapped).some((end) => args.path.endsWith(end)) ? { path: found, namespace: 'file' } : undefined;
        });
        if (film) build.onLoad({ filter: /engine\/pace\.ts$/, namespace: 'file' }, (args) => ({ contents: patient(readFileSync(args.path, 'utf8')), loader: 'ts', resolveDir: path.dirname(args.path) }));
        // The animation library reaches for react-native-web's own files, which live with the previewer's packages.
        build.onResolve({ filter: /^react-native-web\// }, (args) => ({ path: path.join(path.dirname(web), '..', args.path.slice('react-native-web/'.length).replace('dist/cjs/', 'dist/')) }));
        build.onResolve({ filter: /^expo(-|$)/ }, (args) => (swaps[args.path] ? { path: stub(swaps[args.path]) } : undefined));
        build.onResolve({ filter: /business\/auth$/ }, () => ({ path: stub('auth.ts') }));
        build.onResolve({ filter: /roxi\/voice-context$/ }, () => ({ path: stub('voice.ts') }));
        build.onResolve({ filter: /core\/env$/ }, () => ({ path: stub('env.ts') }));
        build.onResolve({ filter: /assets-registry\/registry$/ }, () => ({ path: stub('quiet.ts') }));
        // Dot's films and the sale showroom are not what is being looked at.
        build.onResolve({ filter: /\.(mp4|mp3|m4a)$/ }, (args) => ({ path: args.path, namespace: 'nothing' }));
        build.onLoad({ filter: /.*/, namespace: 'nothing' }, () => ({ contents: 'export default 0' }));
      },
    }],
  });
  const page = path.join(tmpdir(), `screen-${process.pid}-${opened += 1}.html`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>html,body,#root{height:100%;margin:0;background:#000}*:focus{outline:none}body{overflow:hidden}#root{display:flex}</style><div id="root"></div><script>window.DISK=${JSON.stringify(plan.disk ?? {})};window.PLAN=${JSON.stringify({ signedIn: plan.signedIn ?? true, senses: plan.senses ?? false, speaks: plan.speaks ?? false, flat: plan.flat ?? false, papers: plan.papers, spanish: plan.spanish, view: plan.view, reads: plan.reads })};${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);

  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-web-security'] });
  const tab = await browser.newPage({ viewport: size, deviceScaleFactor: scale ?? plan.scale ?? 2, hasTouch: true, locale: 'es-NI', timezoneId: plan.zone ?? 'America/Managua', reducedMotion: plan.still ? 'reduce' : 'no-preference' });
  tab.on('console', (message) => { if (['error', 'warning'].includes(message.type())) console.log('page:', message.text().slice(0, 400)); });
  tab.on('pageerror', (error) => console.log('error:', String(error.stack ?? error).slice(0, 900)));
  await tab.route(`${server}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const known = plan.api?.[`${request.method()} ${url.pathname}`] ?? plan.api?.[url.pathname];
    const answer = typeof known === 'function' ? known(url, request.postDataJSON?.()) : known;
    await route.fulfill({ status: answer === undefined ? 404 : (Number.isInteger(answer.status) ? answer.status : 200), contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(answer?.body ?? answer ?? { ok: false }) });
  });
  // Time stands still, and goes on only when it is told to: for whoever films the screen, picture by picture.
  if (now) await tab.clock.install({ time: now });
  await tab.goto(pathToFileURL(page).href);
  return { browser, tab };
}
