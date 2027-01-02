# Yavaya Nueva: the new app (NEW_APP_PLAN.md)

Milestone 1, Roxi only: a black stage, Roxi and one button.

- Opening: Roxi appears, idles 4 s, and leaves (unless the member talks to her).
- Roxi button: calls her (she appears) and starts a voice conversation; while she is here it ends the visit.
- She stays while they talk and leaves when the conversation ends. Pages she opens show in the phone's browser.
- Sign-in, the server client and Roxi's tools are the current app's own code (`../mobile/src`), shared through
  `metro.config.js`, so both apps behave the same. Sign-in returns to `yavaya-next://auth`, allowed by the server.

Installs beside the current app: Android package `yavaya.lat.next`, name "Yavaya Nueva".

Checks: `npm run typecheck`, `npm test`. A bundle: `npx expo export --platform android`.
Not yet done: its own Expo project id (the owner signs in once: `npx eas-cli init`), then a preview build.

## Two assistants, one app (owner, 17 Dec)
The owner has ChatGPT and Claude working on this same app, **Yavaya Mercadito**, each on a different job. Since 20 Dec the owner's phone shows it simply as **Yavaya** (the old app is being retired; package unchanged).
Both jobs must land in the same app, so both work on the branch `preview/mercadito-v2`;
`.github/workflows/mercadito-preview.yml` builds it as the Android package `yavaya.lat.next.mercadito`.
Before you start: fetch, and build on top of the latest `preview/mercadito-v2`. Never force-push it.

- ChatGPT: the Mercadito film after Roxi and the way into the Mercadito (`src/market/`).
- Claude: Roxi (`src/roxi/`): her clips and their sound effects, her once-a-day spoken greeting
  (`src/roxi/greeting.ts`), the "Continuar con Google" button (`src/GoogleButton.tsx`), and sign-in.
- Sign-in: Yavaya Mercadito answers to `yavaya-mercadito://auth` (set in the workflow, allowed by the
  server in `platform/src/server/auth/mobile.ts`). It must not share `yavaya-next` with Yavaya Nueva,
  or Android hands its sign-in back to the other app.


## District stage and Android preview

Only Roxi’s full-screen film starts automatically. The daily spoken welcome is controlled by
roxi/greeting.ts. Replay the Guardian from Distritos.
The 960 × 1280 entrance keeps the 720 × 1280 portrait centered. Render its extra 120px of
wing movement on either side without clipping to the portrait or scaling the body. The presentation,
listening clips and fallback stills keep their original dimensions.
No microphone event remounts the character. The older RoxiVideo and presence modules
are retained for reference but no longer drive this screen.

- The three visible slots start on Salud, Mercadito and YavayaGo. Swipe either way to
  browse all 16. The row order lives in src/market/rail.ts, separate from the original IDs.
  The grid keeps full names. An offscreen grid selection is brought into view in the strip.
- YavayaGo shows the courier portrait in the strip, grid, opening and closing frames and
  idle poster. Its palm model uses the matching 16-angle transparent motorcycle atlas.
- Select a district to bring it to the palm. Tap it again or use Ver la película for its film.
- Mercadito opens its movie from the bag and its live shop from Ver productos.
- Each of the other 15 areas opens its own offline film with stereo audio. Replay or swipe the miniature
  after playback where available. These showcases do not provide any live listings.
- src/market/showcase.ts pairs every title with its palm sprite and film. Santuario is portrait,
  the others square. A stale animation must never change a later selection. Test rapid switching,
  mute, replay, return to the same hand and Android Back, including with reduced motion enabled.
- Starting voice releases the hand. Closing, refusing permission or timing out restores the selection.
- Sign-in, tools, API routes and usage reporting remain shared. Voice.tsx guards a cancelled start.
- The speaker controls the intro effects, the presentation and the film. A call has its own mic control.

The 720 × 1280 60 fps performance contains 3420 frames. It is a collection of 24 takes,
not a film. The first 19 takes cover reach, exchange, hold, release, recovery and idle.
Three listening takes and two acknowledgement takes use the same neutral pose. Playback
chooses the next take at a seam. A new transcript line requests an acknowledgement.
The two posters, palm.json (1080 × 1920 coordinates), refraction.png (light response
for the raised pose), gesture.ts and presentation.mp4 belong together. Preserve the
ten guard frames after every take. The Guardian finishes in the same camera and pose.

Test on Android with first launch, repeat launch, reduced motion, Android Back, fast changes
during release, voice allow/deny/cancel/offline, returning from the shop and Google sign-in.

### District interactions and idle performance

- The centre slot begins on Mercadito, between Salud and YavayaGo. Swipe to browse, tap to
  open a district or long press to preview its film on the wall.
  The primary action keeps the native and web routing in pages.ts and driver.ts.
- The district grid offers optional local return to the most recently opened district.
  Only an explicit open records a catalog key. The setting is off by default. Turning
  it off deletes the record. Signed-in profiles and the guest use different storage keys.
- The flight starts at the visible slot. Each district has its own transparent light sheet
  under nexus/arrivals. The short ignition cue plays once per manual YavayaGo selection
  with sound enabled. The film uses its own V-twin sound design and score.
- The main-stage idle sequence runs once per uninterrupted absence. See Nexus 2 below.
- The gesture track still indexes the original 60 fps performance. Jewel is an 8 by 8
  transparent atlas, with the 64 frames mapped to 177 source frames from the wrist track.
  Test audible and muted switches, interruption during the event, the empty hand after Back,
  fast switching, reduced motion and a second launch with and without return enabled.

### León preview

- Santuario now uses a model inspired by the six León cathedral references. The 4 × 4 transparent sheet
  has 256 px cells and turns monotonically from left to right. The 24-second portrait film has its own
  stereo score, bell, roof, opening doors, nave and twilight plaza. The YavayaGo selection cue and district soundtrack now use the owner’s recorded motorcycle idle.
- A single tap on the held object triggers two rings during the existing zoom. Android gives one brief
  tactile cue when sound and motion are enabled. Reduced motion keeps the controls available.
- The stars in Mercadito let people save up to six searches or listings per profile in local
  SecureStore. Removing the last star removes the stored list. Opening a pin queries the live shop
  or listing again. Check account changes, expired listings and slow requests on Android.

## Automatic updates

The preview build publishes each push's JavaScript to the `mercadito-preview` channel.
Phones check on launch and apply it on the next launch. Packages, `modules/` or native
config change the runtime version, and then only a new APK carries the change.

## Guardian and feather

Distritos → El Guardián plays the black-and-gold Guardian.
The 960 × 1280 entrance keeps its 686 frames at 30 fps and leaves the daily greeting at 18.5 s.
The three new 720 × 1280 takes share the original camera, left palm and district scale.

Once the miniature settles, tap the feather at screen left. The closest of three right-index
poses responds. The light starts at the user's tap, contact is at frame 45 of 163 (60 fps)
and the selected district lights up at frame 101. A second player only exists during that
interaction. The main-stage idle events, direct district navigation and voice stay independent.
On Android, verify fast switching, Back, voice, backgrounding, a muted tap and a muted replay.
Reduced motion bypasses the feather and full entrance. The character is rendered ahead of
time. These three targets do not provide free-form hand tracking.

## Mirador on the district stage

The first visit and a deliberate replay use the Guardian, the district catch, then a 139-frame right-hand reach.
Frames 41 to 89 control the opening edge of the glass on the viewer's left. Relaunches and district switches
use the short entrance. Reduced motion uses a dissolve and waits for Play. The video plays with sound: it is the main sound while it
plays. It waits at the first frame while Roxi's greeting is playing, then starts with the opening audio intact.
The presentation soundtrack and ignition yield when the glass opens. An explicit mute or screen reader
keeps playback quiet until the member turns it up. Muting it is remembered across districts until the member
unmutes; Roxi's call, the district film and the district pages close the screen, and it comes back with sound.
The original district film still opens from the object in Roxi's other hand.

The first reel uses the home endpoint. An explicit district choice or remembered district asks for its own
reel. The app currently knows only a display name for the member's place, so it omits the optional place code.
The server supplies order, signed-in contact drafts, actions, AI labels and captions. A disabled or unavailable
feed falls back to the selected bundled film. Android's optional MiradorLight module reads just two RGB values
from a tiny sample of the tagged video texture. The base lighting works without the module.

On device, try switching districts during the reach, opening a video and swiping, going back without a seek,
a call, backgrounding, an offline launch and signing out. Back or × on the small screen restores the feather.
The power mark on the small screen (Apagar pantalla) turns it off and the phone remembers: it stays off on the
next launch, and the hardware back button only puts it away for the moment. Encender pantalla turns it on and
performs the full reach again. The screen maintains one mounted playback view during expansion.


## Audio handoff check

On Android, start once with the daily greeting and once without it. Listen at the first spoken
word of the reel and after a swipe. Check mute, unmute, full screen, background, a call and Back.
The district selection cue should stop when the reel takes over. Tap the held motorcycle to enter
its film. The recorded idle starts as the light comes on. A return to the reel must stop the film.
Both motorcycle edits use only the engine sound from the supplied recording. The picture is the
original 1080 × 1080 track and the music was rebuilt from the original score without the old engine.

## Home stage and Atlas

A landed Mirador docks above the district list on taller screens. It pauses behind Atlas, account pages and calls. A district zoom hands off to its own film. Explicit spoken shortcuts during a voice session include “Abre el Mirador”, “Abre el Atlas” and “Enfoca a Roxi”. These end the call. The last command plays Vínculo inline.

Atlas uses the platform settlement catalogue (6,531 rows, adapted from [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Coordinates are rounded to four decimals. Country outlines are from Natural Earth via QGIS. No GPS permission is needed. Applying a place sends the selected public code to the existing Mirador endpoint. Remembering it is an optional local SecureStore preference, separated by account. The Mercadito sample compares town names on page one, so duplicates in different regions are possible.

Run npm test for the sequence, audio policy, voice, map and existing behavior checks. On a phone, check pause mid-sentence, sound off, manual pause, screen off, background/foreground, Back, screen reader, reduced motion and rapid switching. Confirm the previous member's place is gone after switching accounts.

## Vínculo on Android

The encounter plays on the main stage. The 340-frame shot runs at 30 fps.
The selected district and Mirador player survive an idle scene.

- Vínculo uses the original actor with articulated arms, a projected black-and-gold wing rig and a sculpted turning head. Corazón de luz follows the index tip. Gracias, Brisa, Constelación and Eclipse have their own motion and stereo tracks. La pluma and Tu distrito use the original timed palm take. All eight are offline clips. The lighting, stereo movement and feather strokes are authored ahead of time. They do not use a device camera.
- Tu distrito displays the current supported miniature, defaulting to Mercadito. The same 36-angle assets appear above her palm at home and in interactive replays. The rail and picker keep their smaller sheets. Original YavayaGo media, recorded engine and León film are unchanged.
- Distritos → Ajustes shows the loaded update identifier, checks for compatible Android updates and offers separate download and restart actions. Automatic launch checks stay enabled. Directo keeps the home presenter on a still and videos start paused. Automático reduces background effects for sustained slow JS frames. This measurement does not report display FPS.
- Atlas uses town centers from its local catalog. Distances are straight-line approximations. Selecting a pin edits a draft. Usar lugar applies the public code to Mirador. Remembering a new town requires opting in for that town. The app requests no GPS permission.
- On device, test the transition back to the selected district while a reel is paused or muted, a screen lock during a wing beat, quick manual changes, a failed update check, a stored location followed by sign-out, reduced motion and 320 dp width. Confirm that a second session in Directo does not start a district movie automatically.

## Presencia on Android

Open Presencia from Distritos → Alma. Touch the gold light and drag across the stage. The hand on that side takes the first reach. The Guardian crosses behind the head and perches opposite the emerging miniature. Tap the Guardian to call it into flight, move a finger over the miniature to turn it, or tap the model to inspect its district. The cloud button cycles through local time, rain and breeze. Rain and breeze are scene effects, independent of actual weather. The time tint reads the phone clock. Atlas keeps its existing place and consent controls.

The voice command “Roxi, abre Presencia” also reaches Alma. Reduced motion and Directo keep the ordinary stage. A screen reader bypasses automatic entry. If the system WebView provider cannot run the local scene, Vínculo and the ordinary districts remain available. The old Guardian intro is still in the directory. The Presencia line is a separate recording for this scene. It suppresses the automatic greeting for that launch.

The native module in modules/presencia is Android-only and changes the preview runtime. Install the new APK once. The local WebView loads only from an intercepted, fixed origin. It receives a display name, optional Atlas label, district key and presentation flags. The session and shop remain native. No camera, voice recording, location permission or remote script is used by the scene. The shader deforms the supplied 60-bone rig and keyed face surface. Hand targets outside the reachable volume use light to finish the gesture. The Guardian uses a textured wing surface and separate sculpted mesh. District sprites are turntables. The scene is designed for the front camera.

From the showroom a person can open the district page, replay its film, or view a post. Mercadito, Trabajo, Animales and Comunidad read the public or signed-in first page using the normal mobile API. The search field filters Mercadito through the server. Place matching only reorders that page by town name. Other districts keep their page and film. Suggestions are local Spanish word matches. No post, payment or message is submitted.

Run npm run check. Check the APK on a phone for the first touch, drag, gesture release, mute, intro interruption, lock and resume, airplane mode, a rejected session, a new Atlas town, opening a post and Back. Verify no simultaneous audio from Mirador, a call or a film and repeat with Directo and reduced motion. The locally rendered motion is adaptive and device frame rates will vary.

Atlas also lights a town when it can match a Mercadito post on the current feed page to exactly one name in the settlement catalog. Its town strip opens a draft pin. The counts cover distinct listings in this sample only. Use the existing confirmation button to apply the new place.

## Vitrina

Enter from Distritos → Vitrina or tap the object over Roxi’s hand. The arrows and a horizontal swipe on the silent scene follow the same 16 districts as the home strip. Girar modelo gives the horizontal gesture to the turntable. Ver escena gives it back. The preview decoder is released when the hero leaves the screen, a listing opens, the full film starts or the app goes into the background. Directo, reduced motion and a scaled-down session use the miniature and leave film playback to a deliberate tap.

Mercadito offers explicit search, a two-item comparison and a route to the real listing. Comparison keeps the original localized price text, including different currencies. The selection lives in memory only within this district and account. Switching the district or account clears it. Back from the film or the shop restores the gallery. The other supported feeds are Trabajo, Animales and Comunidad. The latter signals when sign-in is required. Other districts provide their existing page and film. There is no example inventory.

This change uses the existing Presencia runtime, Expo video support and packaged media. Use Distritos → Ajustes to check for a compatible update. An already installed Presencia should receive it through the preview channel. Avoid installing a differently signed APK over an existing preview. On Android, check the hardware Back button, muted film handoffs, two profiles, airplane mode, resuming a suspended request, comparison across pages, 320 dp width and large fonts.

## Alma on Android

Distritos → Alma opens the upgraded Presencia stage. Existing Presencia voice commands still work. A signed-in first name and an installed offline Spanish system voice enable a personalized greeting. The original recording remains the fallback. Tap the Guardian to see its banking flight or change the weather to see the hair and light respond. The miniature opens Vitrina.

Use Buscar to bring up Mercadito beside Roxi. Dictar invokes the phone's speech recognition activity on demand. Offline recognition is preferred, but the selected Android service controls processing. Review the transcript before searching. For example, try “moto en Managua por menos de 1500 dólares”. The feed gets the product term. The app matches the displayed town and whole-unit prices on returned pages. Unlabelled dollar amounts cannot satisfy a currency filter. Results are a sample of up to three pages per request, with more available by tapping. Use Comparar twice to open a comparison. Changing the search resets that choice.

Saving a search is optional for signed-in members. The current query and a timestamp are stored locally with SecureStore. Entering Alma with that account checks a bounded sample for matching publication timestamps since saving. The prompt reports matches found in that sample only. Retomar runs it again. Borrar removes the saved record. No background polling, push messages or server-side subscription. The WebView gets neither search strings nor listing data.

The native module changed. This release needs a matching APK. Verify physical-device voice availability, mute and background interruption, back navigation, account switching and real listings before any production release.

## Nexus 8.4 on Android

The studio uses the original full-height photograph. The sides are trimmed to keep both
chairs and the desk, with the picture and screen scaled together. On a local film the wall
speaker starts off. A horizontal drag silences the wall immediately, even if it snaps
back. Switching districts, leaving the studio or backgrounding also resets it.
The speaker takes over from the greeting on request. Expanded playback respects the app
sound setting. Back fades active audio over 160 ms in cinema, Santuario and Mirador.
Ajustes has independent switches for swipe feedback and the opening impact.

The wall primes a paused local film from 7 s of decoded intro time. The curtain starts
to lift at frame 230. The full soundtrack finishes before touch, speech and playback
are enabled. The Mercadito preview starts on the illuminated bag. Expanded cinema
starts at zero. Check both swipe seams, the empty Aprender page and the single book
poster on slow loads, with Directo, after Back and without a connection.


The automatic opening plays once every 12 elapsed hours per member on this device. Guests
have their own clock. The primary administrator sees it on every eligible launch. The phone
recognizes the existing owner-only flag from the account response and keeps that preference
bound to the signed-in session. No network request blocks the opening. The timer starts
when the first frame appears in the foreground and keeps the previous timestamp on upgrade.
Reopening early or resuming a paused film leaves the timestamp unchanged.

A final Android Back followed by reopening uses the same policy as a cold start. A lock or
app switch resumes the existing session. Directo, reduced motion, a screen reader and direct
links bypass automatic playback. Distritos still offers Obsidiana and El Guardián as separate
replays. The spoken greeting retains its independent daily limit.

Mirador now has a fixed power switch next to Cine. Tap the picture for fullscreen. On small
screens, the controls and listing link take precedence over the description. District switches
fade the outgoing audio over 160 ms. Test with a narrated clip, rapid taps, mute and lock.
Check the whole YavayaGo rider at the start, near the end, and on the replay screen.

The 240-frame, 24 fps Panama Canal studio opening fills tall phone screens. Keep the original stereo
track and final fade through playToEnd. The home screen is already laid out below it.
The only haptic is a light impact at the sound of Roxi tapping the lens at frame 221 (9.21 s).
Leave the footsteps and speech quiet. On Android, test Back, lock and resume just before
contact. Check that Ajustes → Vibración de la intro persists independently of sound
after restart, and test reduced motion and an unavailable motor. A replacement film
needs its own timing tests.

The fade to black reveals home directly. Search, the header and the rail are laid out under the cover. Mirador,
gestures and the daily spoken greeting wait for home. Back during the film skips the greeting.
Obsidiana is a local replay only. It dissolves onto the ready pose. Search stays still on home.
Examples appear inside the search tool.

The left-side reach plays inside the presenter's body plate, below the room, floor and lighting.
Keep the second hand clear. The poster and its live video share the same caption and byline.
Try opening the grid and switching districts during the reach, muting during the greeting,
entering search as soon as the film ends, and watching a post with and without a caption.
Check the illuminated rider and text at small widths and large font sizes.

Check with `npm run check`. On a phone, verify first launch after updating Alma, a later cold start,
early district taps, sound and mute, background and return, Android Back, both replays, Directo and
reduced motion. The runtime and signing configuration are unchanged. Existing compatible Android
installs can use Distritos → Ajustes to fetch the update and restart.


### Automatic performances

The room, floor, opening and short performances are local. The main presenter gives up its
hand object on the 20-second check, then takes the same district back on interaction. Its
pose determines which of two full-body check-in takes plays. Both contain the same synthesized
Spanish voice recording and use a caption. No microphone is opened. The Sonido switch controls
the line. A timer starts at the end of the greeting, if any. The first uninterrupted absence runs
a butterfly at 30 seconds, Vínculo at 60, the chair at 90, miniature orbits at 120 and rain at 150.
At 180 seconds the room rests. A later absence rotates the five performances.

A touch cancels all unfinished cues. Calls, intentional Mirador viewing, navigation, account
screens, the district list, full-screen films, notices, blur and background suspend the clock.
Autoplay on the small screen pauses and dims during an absence. The same player resumes on
interaction unless it was manually paused. The video surfaces, gestures and timers should
also be tested on a physical Android phone with reduced motion, large text and slow connectivity.
The Play application uses its own package, runtime and channel.

### Nexus 8.4 · Estudio vivo

This preview connects existing Android capabilities. The table describes the mobile
code inspected for this change. It does not certify the backend, live inventory,
provider accounts, operational costs or a complete OMNI implementation.

| Evidence before the change | Decision and expected outcome | Limits and checks |
| --- | --- | --- |
| HomeStudio, PortalFilm and DistrictCinema already share the film library. A tap on the wall and Ampliar opened the same player. | CONNECT the wall clock to studioActions. Tap the wall for relevant actions or Ampliar for the full edit. | Only the checked 29 s Mercadito edit has product cues. The sheet keeps the selected clip in motion. Covers from 5.37 s and 13.63 s bridge the initial seek. Recheck the stills, timing and film hash before replacing it. A poster or unknown duration uses general options. |
| The original photograph, district art, gestures and quality controls are in studioLayout, DistrictRail, interiors and aurora. | EXTEND the room with a directional reflection, a single opening seam and selection arcs. Reuse the existing film texture and SVG library. | Check a fast reverse swipe, the sound switch, Directo, reduced motion and a background interruption on hardware. |
| The native driver, ROOMS and registry already expose district-specific tools. Aprender is intentionally empty. | REUSE the same authorized destinations from 15 films and keep Aprender clear. Return through the native history. | Check every target against the registry and excluded build features. Tapping a suggestion must never publish or enroll anyone. |
| Ask, listen and answers already handle common requests and direct answers. A leak could lead to a calculator and C$ could trigger Celsius. | EXTEND local Spanish matching for repair, motorcycle buying, job search and lost pets. Preserve direct answers. | These are deterministic suggestions. Test negative phrases, sensitive queries, changing one's mind, currency and the full Ask priority order. |
| The existing shop, trade desk, places index and YavayaGo already handle searches, quotations and travel. | CONNECT an unsuccessful search to nearby towns and a reviewable Lo Busco draft. Preserve explicit limits, currency and the request text. | Town names require confirmation. A strict upper bound stays in text. Check sign-in, changed currency and failure versus empty response. |
| Session history, SecureStore and account state already exist. A goal had no explicit resume control. | EXTEND with one optional query per member on this device for up to seven days. Home shows a neutral label. | Rebuild choices from the query. No step history. Exclude jobs and lost pets from saving. Check replacement, deletion, expiry and sign-out. Expired data is removed on access. |
| Mirador, /api/mirador/screen and saved search counts already exist. A preview could stay unchanged while open. | OPTIMIZE foreground refresh after five minutes, retry failures after one minute, and link only an explicit accessible listing. | Check that active viewing continues, account and place changes drop old items, and a local fallback never looks like a new post. |
| The current Roxi presentation, voice integration points, Guardian, Nexus, Atlas and Directo already exist. | PRESERVE the identity, provider settings and navigation. | No new voice, avatar, background automation, model training, pricing or production configuration. |

### Estudio en movimiento

The studio now shows a shortcut to a reviewed destination under each active district.
Ver opciones opens the full list. A tap on the projection inherits its mute and pause
state. The sheet shares transport with the player, so opening or closing the list
does not pause playback. Product options hold the chosen subject until dismissal.
Ampliar still opens the full film. The Studio loops district models while active.
Santuario and embedded, showroom and reduced-motion films retain explicit replay.

Inside the districts, turntables resume 600 ms after a release or cancellation.
Automático can lower decorative effects independently of the single foreground
model. The pause control, reduced motion, screen readers, Directo and background
state still take priority. In phone-check, inspect motion.txt and problems.txt.
Compare the center of the frame after the first loop, after closing the panel,
during explicit pause and on releasing the Trabajo model. The phone test uses
the locked pngjs dependency and Android screenshots without recording user input.

The GL renderer keeps its frame budget local to each scene. Under sustained
pressure it reduces the pixel count, then spaces out expensive frames until the
device recovers. In the emulator logs, check the 3D pacing messages and compare
the later street frames. On the same device, return to another scene, pause
and resume a model, and verify reduced motion. Lighting stops use an explicit
leading zero because the SVG parser otherwise replaces the offset with zero.

Run npm run check and export Android. The virtual phone tour covers both cinema entries,
Back, district changes, two example plans and the empty room. Exercise signed-in flows with
a test account before any production rollout. Review time to first relevant action and
correctly retained constraints against the old flow using the same prompts and device.
No private search text is added to analytics. Roll back with a reviewed revert on the
preview branch and republish for the same runtime. No server migration is needed.
