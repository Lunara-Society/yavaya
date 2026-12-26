# Yavaya and Roxi: the roadmap

One place for the big picture: where Yavaya and Roxi are going, what comes next, and every tool, skill and
product we have looked at, with a verdict. It is kept by Claude and the owner. ChatGPT reads it too.

Last updated 22 Dec 2026. Details live in the documents linked from each section. This page is the map.

---

## 1. The vision (owner, 20 Dec 2026)

- **Yavaya becomes part app, part game.** Today it is a community app for Central America: buying and selling,
  services, jobs, delivery, community support. Later it will mix all of that with an open-world game set in the
  Yavaya world: "like GTA 6, but our world".
- **Roxi keeps getting better, without limit.** Her identity is locked: her face, hair, clothes, the original
  Guardian and the YAVAYA lettering. Her *quality* is not. As tools arrive (3D face, lip sync with emotion,
  natural movement, voice, real intelligence), she should improve "to an insane level", until people feel a real
  person is inside the phone. Improve her, never redesign or replace her.
- **Her freedom grows step by step.** The goal is a Roxi who moves, decides and acts on her own. "For now she is
  limited for good reason": she prepares, and the member confirms anything that publishes, pays or sends.
  Two things keep trust while she grows: members stay in charge of their money and messages, and she is
  lifelike but still known as an AI when someone sincerely asks (app stores and more and more laws require it).

- **What matters most right now (owner, 21 Dec 2026):** the app must be "extremely super ultra high level of visual
  high tech", with cool interaction and intelligent ideas "that will significantly help people around Central
  America", extending what people can do inside each district, "constantly moving, creating, evolving". Listings
  will come; they are not the worry now. In Salud: nobody should have to go to the hospital alone.

---

## 2. Where we are now

| Area | State |
|---|---|
| New app ("Yavaya", app-next/) | On the owner's phone, built in GitHub, updates itself over the air (Expo free plan). ChatGPT: Roxi's movement and the district visuals. Claude: selling, plumbing, Roxi doing things. |
| The big wave (section 3.0) | Built on 21–22 Dec and checked here. It reaches the phone with the next installation file, and its server part with the next deploy. |
| Website yavaya.lat | Live on Railway, deploys from `main`. |
| Mirador home screen | Plays the district films and members' videos, with sound, on/off and mute. Open question: keep the wide films or make lighter upright copies. LTX Reframe may answer it (section 5). |
| "Por dentro" (Hogar) | A toilet, a tap and a gas cylinder in 3D: open them, take them apart, find what is wrong and mend it step by step. On the phone since 22 Dec, over the air. |
| Film studio | Ours and free (section 5). |
| Selling tools | Mis anuncios, Trae tus anuncios, Libreta del fiado, Encuentro seguro, the weekly "Lo nuevo" roundup (Fridays). |
| YouTube @yavaya-t7r | Guide film plus 10 Shorts, all public, in the playlist "Guía de Yavaya". |
| Discord | Yavaya server with a bot. Announcements go out from scheduled tasks. |
| Google Play | Store build ready (docs/PLAY-STORE.md). Account deletion done (20 Dec). Blockers left: a check for older uploads, no token sales in the app, a 12-tester closed test for 14 days. |
| ElevenLabs | Past due. Roxi's live voice and new generations wait on the payment. |

---

## 3. Next, in order

### 0. The big wave: 17 ideas the owner approved on 21 Dec ("Make everything you said"), plus Salud
Everything below is built. How each was checked, and what has only been seen on a computer and not yet on a phone, is in
docs/HANDOFF.md ("The big wave").

| # | Idea | Where in the app |
|---|---|---|
| Salud | **No vas solo:** ask for somebody to go with you to the hospital, or offer to go. A follow link for the family, a word to recognise each other, community members and not medical staff. Also a 3D body to show where it hurts, a sheet for the doctor, the phone's voice for who cannot speak, medicines and appointments, breathing, emergency numbers | Salud |
| 1 | Google safety pack: report and block everywhere, a flag for what Roxi says, community rules | everywhere |
| 2 | **Roxi presents your product:** the phone makes a 9-second video of her holding it, for WhatsApp or the Mirador | Mercadito, your own advert |
| 3 | **Light up your town:** Central America in relief, towns light up when somebody sells there | Barrio, Comunidad |
| 4 | Sell in 20 seconds: photos shared from WhatsApp open the form already filled in | Vender |
| 5 | Neighbourhood godparent: publish for a neighbour who does not use a phone | Mercadito, Comunidad |
| 6 | Credit notebook up front, works without signal | home bar |
| 7 | My stall: page, QR code and a poster to print | Mercadito |
| 8 | Gifts from far away | Diáspora |
| 9 | Phone alerts | Avisos |
| 10 | "Lo busco": told when somebody sells it | Mercadito |
| 11 | La Hora Yavaya, Saturdays 18:00–19:00 | Mercadito, Comunidad |
| 12 | "Trato hecho": a real deal proved by a QR code between two phones | Mercadito |
| 13 | Lighter app: the store's build leaves the district films out and brings them later on Wi-Fi. The whole opening plays once a day | store build |
| 14 | yavaya.lat links open the app | everywhere |
| 15 | **Film and sell:** the camera says what to show, shot by shot; one press puts it in the Mirador with a button to buy | Mercadito, Servicios, Negocios, Campo |
| 16 | Panel of how the app is doing, for the test period | yavaya.lat/admin/app |
| 17 | **The living market:** a street at dusk where every stall is a real seller; the free ones light up when you stand before them | Mercadito |

More, one for each district: bricks and paint calculator (Hogar), land measures, the harvest account and the real moon of
every night, with when people sow, the tides and a reminder (Campo), fair price (Negocios), quotes (Servicios), CV
(Trabajo), English cards (Aprender), shared trips (Movilidad), lost-pet poster (Animales), a candle for somebody
(Santuario), a call that gets you out of a bad place (Violeta), hours between countries (Diáspora).

**"¿Qué necesitás?"** ties all of it together. On the home, under the name, there is one question. People write (or dictate
with their keyboard) what they need in their own words: "me duele la rodilla izquierda", "vendo mi bici a 1500", "se fue la
luz". A gold compass swings to the district that helps and the right tool opens with what they said already filled in.
What has an answer is answered there: pounds in a quintal, blocks for a wall, percentages, when the moon is full, the hour
in Madrid, days to Christmas, and in an emergency their own country's number with a button to call. It reads words by their
sound, so misspellings work, and nothing leaves the phone. When Roxi's voice is back, she can use the same door.

**For who does not write, does not read, or does not see well** (22 Dec):
- **Say it instead of writing it.** A microphone on the home, in the question and in every text box. It is the phone's own
  voice typing, free and without ElevenLabs.
- **"Leeme este papel"** (Salud, Aprender, Diáspora). Point the camera at a prescription, a letter or a box, and the phone
  reads it out loud. The paper comes closer and a marker slides from word to word with the voice, so it also teaches to
  read. A letter in English goes into Spanish. From a prescription, the medicine and the appointment go into "Mis medicinas
  y citas" with one press, to be checked before saving. It works without signal and nothing leaves the phone.
- **Light that follows the hand.** Tip the phone and the light runs over the gold and the glass, and what is in 3D has depth.

- **"¿Será verdad?"** (Barrio, Comunidad, Negocios, Diáspora). Somebody gets a message saying they won a prize, or that their
  account will be blocked. They paste it or pick its screenshot; a needle swings to how much it looks like a trick, the signs
  are marked on the message itself, and it says what to do. For a threat it gives their country's number. For older people
  above all, and for sellers who get a picture of a payment that never arrived. Sources: docs/barrio/SCAM-SIGNS.md.
- **"Hablá inglés"** (Aprender, Trabajo). The phone says a phrase from work, the person repeats it, and each word turns to gold
  when it was understood; one that was not can be touched to hear it slowly. For hotels, restaurants, building sites, call
  centres and the job interview. Nobody else hears it, so nobody is ashamed. *Next:* a whole job interview in English.
- **"Practicá la entrevista"** (Trabajo). The phone asks what employers ask, the person answers out loud, and sees what helped
  and what to change. Before going: how to stay safe, and what the law of each country says nobody may ask for (a pregnancy
  test, money, an age). Sources: docs/trabajo/HIRING-RIGHTS.md.
- **"¿Qué gasta tanta luz?"** (Hogar, Barrio, Negocios). Tap what is at home and a brass meter turns faster; see what each
  thing costs a month, try "¿y si…?" and watch the bill come down, check it against the real bill, and find a leak. *Next:* point
  the camera at the bill and have it read. Sources: docs/hogar/ELECTRICITY.md.
- **"El carné de tu mascota"** (Animales). What each dog or cat needs next, with the phone's reminder; a gold medal in 3D with its
  photo and name; and a collar tag to print, whose code writes to the family. Built 22 Dec 2026.
- **"Tu moto al día"** (Movilidad, YavayaGo). A 3D motorcycle that rides in, parks, and lights up what it needs: chain, oil, brakes, tyres…
  Touch a part to see when it is due and how it is done, with each maker's own numbers. A 30-second look before riding, what each
  kilometre costs (so that errands are not charged below cost), and the list for the mechanic. For delivery riders above all. Built
  22 Dec 2026. *Next:* cars; its name raised in gold on the tank; a card for a stolen one. Sources: docs/movilidad/MOTO-CARE.md.
- **"Primeros auxilios"** (Salud, Barrio, Campo, Movilidad). What to do right now, in 21 emergencies: one short sentence at a time, said out
  loud, and done over and over by two people of glass in 3D; the golden one is you. A beat for the chest that is heard, seen and
  counted (30 and 2 breaths too), 20 minutes of water counted while the next step is read, how long a fit lasts, and the hours a
  doctor will ask for, sent by WhatsApp. Say "se quemó con aceite" and its page opens. No signal, no account. Built 22 Dec 2026.
  *Next:* a doctor or the Red Cross of one country to review it; a card to print for the wall; a short course with practice.
  Sources: docs/salud/FIRST-AID.md.
- **"Aprendé a leer"** (Aprender). For grown people who cannot read or write. They say their name, and pour it in gold with a finger into
  black stone, letter by letter, until they write it alone; then 28 short lessons with words of every day, read out loud to the phone,
  and the signs of the street. Nothing has to be read to use it. No signal, no account. Built 22 Dec 2026. *Next:* a teacher of adults
  to review it (CONALFA in Guatemala first: the order of the letters is theirs); numbers and money the same way; reading a real bill
  with the camera as the last lesson. Sources: docs/aprender/READING.md.
- **"Buenos días"** (Salud, Diáspora). For people who live alone, and for whoever worries about them from far away. Each morning they raise
  the sun in their window with a finger, to the notes of a marimba, and the people they chose see that they woke up well: a street with a
  house for each one, whose window lights up. If a sun does not come up, the family is told and led through what to do. A hug flies to
  the other window as a guardabarranco. The phone says good morning, the date, and what there is to take and where there is to go. Built
  22 Dec 2026. *Next:* instant alerts (needs Firebase), "avisá que llegaste" for the way home, a photo that arrives with the hug.
- **"Presión y azúcar"** (Salud). The nurse's notebook, to talk to. Somebody measures their pressure, sugar, fever or oxygen and says the
  number out loud; a brass gauge swings to it, asks if it heard well, and says in plain words what it means for that person (a woman
  expecting, somebody with diabetes, a child) and what to do now, with the ambulance under the thumb when nobody should wait. It
  shows how to measure properly, waits the five minutes with them, keeps the week the doctor asks for, and makes the sheet to print
  or to send by WhatsApp. No signal, no account, nothing leaves the phone. Built 22 Dec 2026. *Next:* a doctor or a nurse to
  review it; reading the number off the meter with the camera; the family abroad seeing the week, if the person wants. Sources:
  docs/salud/VITALS.md.

### A. Start as soon as the owner says ElevenLabs works (details in docs/HANDOFF.md)
1. **Roxi's live agents.** Teach the site and WhatsApp agents the new tools in platform/docs/roxi/ROADMAP.md, run
   their tests, then test live (app Foto, Preguntar a Roxi, WhatsApp voice and photos).
2. **Daily list of people asking, all of Central America.** Only public posts, 10–15 people a day, a draft reply
   in their words, and the owner sends each one by hand. No bots on social apps, no phone numbers collected.
3. **"Roxi does it for you."** She starts working while the member talks (opens Vender and fills it in). A live
   strip shows what she heard and is doing, with Stop. The member taps to publish, pay or send. Outside Yavaya
   only through official hand-offs (WhatsApp ready to send, maps, calls).
4. **Documentary-style Shorts.** Check the "cinematic-film" skill, then make one 60-second Spanish test Short (for
   example the Mercado Oriental) with a source for every fact and no glow effects. Candidate for its music: ACE-Step.

### B. Google Play release (docs/PLAY-STORE.md)
- Done: account deletion in the app and on the web (20 Dec).
- Owner: check Play Console for any earlier upload.
- ChatGPT: store texts, screenshots, Data safety form, permissions.
- Then: closed test with 12+ testers for 14 days, then production.

### C. Growth and money
- **LinkedIn Premium:** 15 InMails a month to investors, partners and press, written by Claude and sent by the
  owner. Weekly "who viewed your profile" follow-ups. A sharp "About" section.
- **Volcano Summit** (Antigua, Guatemala): apply to Startup Avenue when the next round opens.
- **Vadim Danko / LATAM Commerce:** connected. A possible guest spot on the podcast.
- **HeyGen credits:** Ambassador application (5,000 credits) and Discord posts, drafted in docs/HEYGEN-CREDITS.md.
  A Monday task watches for new contests.
- **"Roxi te encuentra clientes":** Roxi matches sellers with what members ask for inside Yavaya, and the seller
  taps send. A possible paid feature; the owner sets the price.

### D. Later
- **A slow phone without the dark moment.** When a phone cannot keep up, a 3D scene is made again with fewer pixels, and the window is black for a
  second or two meanwhile. Better: draw into a smaller picture and stretch it, so nothing is made twice (`app-next/src/engine/Stage3D.tsx`).
- **Rebuild the district worlds in 3D** (paused by the owner). Toolkit in section 5.
- **Testing on a real phone** with Phone Harness (needs a computer plus a spare Android phone, or a paid cloud phone).
- **The game world** (vision): Blender and Unreal pipelines, game-studio agents, 3D Roxi with real lip sync.

---

## 4. Rules that do not change without the owner
Kept in full in docs/HANDOFF.md ("Standing rules"). The short version: publish nothing without the owner's yes;
never commit secrets; no paid services without approval; Roxi prepares and the member confirms; no invented
numbers, users or reviews; Yavaya never imitates other apps; the design standard (no particles, glitter, neon or
constant glow); Classic view stays one switch away.

---

## 5. Tools, skills and products we checked

Verdicts: ✅ use, 🟡 later / with conditions, ❌ not for us. "Video" means a YouTube Short the owner sent.

### 3D, the game world and Roxi's future
| Product | What it is | Verdict |
|---|---|---|
| **Sculta** (npm `sculta-3d`, GPL-3.0) | Tiny 3D modelling engine for AI agents; makes models and previews in milliseconds, no GPU | ✅ Quick layouts and simple props. Checked clean. Run on demand with `npx -y sculta-3d`. |
| **Blender** (`bpy`, GPL) | Full 3D program with real light, also as a Python module that needs no screen | ✅ In use since 22 Dec: the big camera of our film studio (`app-next/tools/studio/blender`). Free. Also the build tool for the worlds. |
| **Blender MCP** | Lets an AI drive a desktop Blender | ❌ Not needed: our studio drives Blender directly. |
| **Poly Haven** | Free (CC0) textures, materials, HDRI lighting | ✅ The final look of the worlds. |
| **Hunyuan 3D** (Tencent) | One photo to a detailed 3D model | 🟡 Needs a 16 GB GPU (paid service) and a licence check. Idea: product photos as 3D spins. |
| **UniRig** | Adds a skeleton to a 3D model so it can move | 🟡 For a future 3D Roxi and game characters. Must keep her exact look. |
| **NVIDIA Audio2Face** | Lip sync and facial emotion from a voice | 🟡 Roadmap for a 3D Roxi who talks like a real person. Needs an NVIDIA GPU. |
| **MapAnything** (Meta) | Photos or video of a place to a 3D scene | 🟡 Not now. Maybe later to capture real Central American streets for the game world. |
| **Unreal Engine plugin** | AI builds in Unreal Engine | 🟡 For the game world later. Yavaya is not built in Unreal today. |
| **Claude Code Game Studios** | 49 AI agents acting as a game studio | 🟡 For the game world later. |
| **Teardown** (MIT) | Skill: a machine that works and comes apart, in 3D | ✅ Idea used for "Por dentro" (22 Dec). |
| **Anatomy Reveal** (MIT) | Skill: opens something in layers to show what is inside | ✅ Idea used for "Por dentro". |
| **img2threejs** (Apache-2.0) | One photo to an editable 3D model written as code | 🟡 Its free path is good for props. Its detailed path needs a paid service. |
| **Spark** (MIT) | Real places as 3D photographs (Gaussian splats) on the web | 🟡 For walking a real street later. Heavy for cheap phones today. |
| **WebGL Fluid Simulation** (MIT) | Ink and smoke that follow the finger | 🟡 Pretty, but it has to serve something first. |
| **three.quarks** (MIT) | Particle effects for three.js | ❌ Particles are against our design standard. |
| **Rhubarb Lip Sync** | Finds the mouth shapes in a recorded voice, free, on our own machine | 🟡 For Roxi when her voice is back. Dot owns her look; check its licence first. |
| **ACE-Step** | Original music made on your own computer | 🟡 Music for Shorts, films and the game. Test one song and check the licence first. |

### Video and content
| Product | What it is | Verdict |
|---|---|---|
| **LTX Reframe** (LTX) | Turns wide video into vertical or square by generating the missing edges, up to 60 s, with an API | ✅ Strong candidate for the Mirador screen and Shorts: wide district films to upright without cropping. Likely paid, so check the price first. Every result must keep Roxi exactly as she is. |
| **cinematic-film** skill | Topic to narrated documentary from free archive photos | ✅ On the list (A4). |
| **HeyGen** | AI avatar and video tool, connected | 🟡 Free plan. Credits through the Ambassador program. |
| **ElevenLabs** | Roxi's voice and live agents, sound, video | ✅ Core. Waiting on payment. |
| **vidIQ** | YouTube tools, posting | ✅ In use (3 uploads a day on the free plan). |
| **Reanimate** | Copies any animation frame by frame | ❌ Built for copying. Against "never imitate". |
| **Our own film studio** (`app-next/tools/studio`, skill `yavaya-film`) | Films our own 3D scenes with real light, and makes titles, music and sound. Free, on GitHub's machines | ✅ Built 22 Dec from what the 20 tools of the owner's video taught us. First film: "La gota". |
| **Motionmaxxing** (Apache-2.0) | Rules of motion measured in real films | ✅ The best of the twenty for making films. Its numbers are in our skill. |
| **LottieFiles motion-design-skill** (MIT) | Rules of timing and easing | ✅ In our skill. |
| **Cinetic** (MIT), **Anidoodle** (Apache-2.0), **Huashu Motion** (MIT) | Make films from code | ✅ As teachers: proof before slogans, a picture depends only on its number, many exposures for one picture. Their looks are not ours, so we don't use them to make films. |
| **GSAP skills** (MIT) | Rules for a web animation library | 🟡 Only if the website needs it. |
| **Motion Canvas** (MIT), **Manim** (MIT) | Drawn explanations from code (Manim: mathematics) | 🟡 For a lesson in Aprender one day. |
| **OpenFilm** (MIT) | A video editor that an AI can use | 🟡 If we ever edit footage that people filmed. |
| **MG Styles 15** (MIT), **Huashu Art Motion** (MIT) | Ready-made looks for motion graphics | ❌ Our films have one look: ours. |
| **Real-ESRGAN** (BSD-3) | Makes small pictures large by guessing detail | ❌ for Roxi's face and sellers' photos: it invents. 🟡 for backgrounds. |
| **REA Video** | Remakes other people's videos | ❌ Against "never imitate". |

| **LTX Shot Edit** (video, 22 Dec) | Change one picture and the change follows through a whole clip of about 10 s | 🟡 Small repairs in district films, asking the owner first: US$0.12 to 0.17 a second (docs.ltx.io/pricing, read 22 Dec). Never Roxi's face. Our own films do not need it: we change the scene. |
| **Deepstash ad** (video, 22 Dec) | Two people in a small comic scene, one useful idea, and only then the app | ✅ The format, for Shorts with people. In the film skill. |

### Roxi's abilities
| Product | What it is | Verdict |
|---|---|---|
| **Stardive** (iPhone voice control of other apps) | Taps through other apps by voice | ❌ iPhone-only lab project; Google Play bans it on Android. We took the idea: "Roxi does it for you" (A3). |
| **OCRia-nano-1** (LlamaIndex) | Tiny model that reads PDFs and scans | 🟡 Later: printed price lists or menus to listings, supplier invoices. Not for handwriting. Free under US$2M revenue. |

### Growth, research and business
| Product | What it is | Verdict |
|---|---|---|
| **marketplace-skill** (maverickmaltin, MIT; video "Claude just killed Facebook Marketplace") | 13 skills for selling second-hand: title, price, photos, haggling, scams. It writes; it does not post | ✅ Ideas: name it as buyers type it, say each flaw, a lowest price only you see, answers to scams. ❌ A program that reads Marketplace or writes to its sellers: Meta's terms forbid automatic access without its permission, and the owner could lose his account. **Our way, built 22 Dec: "Traé a quien vende"** (docs/HANDOFF.md). |
| **Local lead sites** (Chris Koerner, video) | A site for "service in town" where many search and few answer; sells the calls | ✅ The idea, honestly: pages on yavaya.lat for a service in a town, saying so when nobody offers it yet. ❌ Made-up local businesses. |
| **Sellbird** (AGPL-3.0, video) | Finds businesses on OpenStreetMap, reads their site, writes each a letter, sends after a yes | 🟡 The idea: a short list of shops per town for the owner to visit or call. ❌ Mass mail, and its code (its licence would reach ours). |
| **lead-finder** skill (first video) | AI finds people with a need on social apps and messages them | 🟡 Idea kept, method changed: our safe daily list (A2). No bots, no auto-messages. |
| **Hire Your McK** | Strategy decks (PowerPoint and Excel) from public data, with a source for every number, and says when data is missing | ✅ Fits "no invented numbers". For the investor deck, Volcano Summit, market research. Check its code before use. |
| **LinkedIn Premium** | InMails, profile viewers | ✅ The owner subscribed 20 Dec. |
| **Craft Anything** | Clones any app, website or game | ❌ Against "never imitate"; legal and Play Store risk. |
| **Open Generative AI** (Anil-matcha, MIT) | Free app that puts image, video, lip-sync and music models in one place | ❌ Not now. Free only for open models run on your own computer with a strong NVIDIA/AMD graphics card; Kling, Veo, Sora still cost pay-per-use credits through a third party (muapi.ai). Sold as "uncensored, no content filters", which is wrong for Roxi and Play. Its models cannot hold Roxi's exact look. We already have Kling, HeyGen, Higgsfield and ElevenLabs connected. Revisit only if we get a GPU computer. |
| **VoiceStudio** (debpalash, AGPL-3.0, ~131K stars) | Free voice studio that runs on your own machine: voice cloning, voice design, dubbing, transcription | 🟡 Plan B for voice if ElevenLabs stays unpaid; not a drop-in replacement. It makes voice files well, but Roxi's live agents need a real-time talking service (ElevenLabs Agents does that), which we would have to build ourselves on a machine with a strong graphics card. Its default voice model is non-commercial, so we would need a commercially licensed model or its paid Pro/Cloud. AGPL means any changes we make to it and serve to people must be published. Never clone a real person's voice without their written consent. Possible later use: dubbing Yavaya films into other languages. |
| **OpenJarvis** (Stanford, free, video of 26 Dec) | A helper that lives on your own computer and reads your day out loud each morning, with the free voice Kokoro | 🟡 The program is for one person's computer, not for our members. Two ideas: a morning greeting said out loud (Roxi already writes what each member has today), and **Kokoro**, a free voice with Spanish, to try while ElevenLabs is off. Its sound and whether it runs on a cheap telephone are not tried. |
| **Reverse API Engineer** (video of 26 Dec) | Takes data out of sites that do not want it taken, with an AI | ❌ It goes around other companies' rules. We do not go behind a login or a block. |
| **Higgsfield Anime Studio and Skydive** (paid ad, 26 Dec) | Anime videos from a prompt, and a hands-free helper for Mac, US$300 a month | ❌ Not now: it costs money, and an anime of Roxi would change her face, which is locked. |

### Making things
| Product | What it is | Verdict |
|---|---|---|
| **3D Builds** (Claude, video) | A sketch becomes furniture in 3D: taken apart, tried for weight and tipping, with a cut list and steps | ✅ The idea, built 23 Dec in Hogar as **"Hacé tu mueble"**: with the boards sold here, by the vara. Sources: docs/hogar/FURNITURE.md. |

### Testing and building
| Product | What it is | Verdict |
|---|---|---|
| **Phone Harness** | AI uses a real phone (Android over USB or Wi-Fi) | ✅ For testing Yavaya on a real phone. Needs the owner's computer plus a spare phone, or a paid cloud phone. Never for social posting. |
| **Expo / EAS** | App builds and over-the-air updates | ✅ In use. Store build profile ready. |
| **BLA (Blind LLM Agents)** | Plants fake keys and decoy code in an app so AI copiers waste effort | ❌ Fake keys can trip secret scanners (GitHub, Google Play), and a stranger's tool would rewrite the build right before release. Yavaya's value sits on the server (members, Roxi, data), which a copier never gets. Instead use the standard protection: Hermes bytecode (already on), code shrinking in the store build, secrets only on the server (already a rule), and Google Play Integrity later. |

---

## 6. Open questions for the owner
- Mirador: wide films, or upright copies (possibly made with LTX Reframe)?
- Play Console: was a bundle ever uploaded to "yavaya.lat"?
- Phone testing: a spare Android phone plus a computer, or a cloud phone?
- ACE-Step music test: add it to the documentary Shorts work?
