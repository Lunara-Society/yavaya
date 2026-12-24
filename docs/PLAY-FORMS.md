# Answers for Google Play's forms

For the store app `yavaya.lat`, version 1.0.0, version code 6 (see `PLAY-STORE.md`, "The candidate"). Every line was read in the code of that build
and of the server on 23 December 2026. If a later build adds a feature, this page changes with it. Google's definitions:
<https://support.google.com/googleplay/android-developer/answer/10787469>.

## 1. Data safety

**First questions.** Does the app collect or share any of the required types? **Yes.** Is all of it encrypted in transit? **Yes** (HTTPS/WSS only).
Can people ask for deletion? **Yes**: in the app (Mis anuncios → Eliminar mi cuenta) and at <https://yavaya.lat/account/delete>.
Accounts: email and password, or Google (OAuth).

**Shared with third parties: No, for every row.** ElevenLabs (Roxi's voice, with the language models of OpenAI and Google that it uses), Expo (updates),
Railway (server), the file storage, Resend (email) and Google (ML Kit, sign-in) work *for* Yavaya. Google does not count a service provider as sharing.
Yavaya sells no data and has no advertising network or advertising ID.

"Optional" means that the app works without it. What needs an account is collected only from people who make one.

| Google's type | Collected | What it is here | Required / optional | Purpose | Kept until |
|---|---|---|---|---|---|
| Personal info: name | Yes | Display name | Required for an account | App functionality, account management | Account deletion |
| Personal info: email | Yes | Sign-in | Required for an account | Account management, security, communications | Account deletion |
| Personal info: user IDs | Yes | YAY number | Required for an account | Account management, app functionality | Kept as a bare number, never used again |
| Personal info: phone | Yes | WhatsApp for the contact button; phones of trusted contacts and of people in the credit notebook, typed by hand | Optional | App functionality | Account deletion |
| Personal info: address | Yes | A meeting place; the delivery point on the YavayaGo web page | Optional | App functionality | Delivery points: a day after the order. The rest: account deletion |
| Personal info: political or religious beliefs | Yes | Churches followed, candles and prayers in Santuario; what somebody lets Roxi remember about their faith | Optional | App functionality | Account deletion |
| Personal info: other | Yes | What somebody writes about themselves in a district (work, services, rescue) or lets Roxi remember | Optional | App functionality | Account deletion |
| Financial info: other | Yes | Credit notebook (fiado) and what was sold and spent; what somebody lets Roxi remember about their money | Optional | App functionality | Account deletion |
| Financial info: purchase history | Yes | Movements of Yavaya tokens. **Nothing is bought in the app** | Optional | App functionality, fraud prevention | Kept without a name (financial record) |
| Financial info: payment info | **No** | Cards are never seen: no payment happens in the app | | | |
| Health info | Yes | "No vas solo": that somebody wants company for an appointment, an operation or a hospital stay, and what they write; what somebody lets Roxi remember about their health | Optional | App functionality | Account deletion, or when they delete it. Encrypted in the database |
| Fitness info | **No** | | | | |
| Messages: other in-app messages | Yes | The text of a conversation with Roxi; messages of Espacio Violeta (web page) | Optional | App functionality; quality and abuse (Roxi) | Roxi: 30 days at ElevenLabs. Violeta: 30 days (room), 90 days (private) |
| Messages: emails, SMS | **No** | The app does not read them | | | |
| Photos | Yes | Photos of an ad, of a pet, or shown to Roxi | Optional | App functionality | Account deletion or when the ad is removed. Location data in photos is taken out |
| Videos | Yes | Films made to sell something | Optional | App functionality | Account deletion |
| Audio: voice recordings | Yes, **processed ephemerally** | The voice while talking with Roxi. It is not recorded | Optional | App functionality | Not kept |
| Audio: music, other | **No** | | | | |
| Files and docs | **No** | A PDF (poster, CV) is made on the phone and shared by the person | | | |
| Calendar, contacts | **No** | No permission for either. Names and phones are typed, never read from the address book | | | |
| Location: approximate | Yes | The town somebody chooses. The app has no location permission | Optional | App functionality | Account deletion |
| Location: precise | Yes | Only on YavayaGo's web pages: a delivery point, or where a delivery rider is, when they allow it in the browser | Optional | App functionality | A day after the order; the rider's, when it ends |
| App activity: interactions | Yes | Counts such as "a tool was opened". **Without any identifier** | Required | Analytics | 395 days |
| App activity: in-app search history | Yes | "Lo busco": what somebody asks to be told about | Optional | App functionality | Account deletion |
| App activity: other user-generated content | Yes | Ads, posts, reviews, comments, reports | Optional | App functionality, fraud prevention and safety | Account deletion, except what somebody reported |
| App activity: other actions | Yes | "Buenos días": the hour of the last morning only, for the people one chose | Optional | App functionality | Account deletion |
| Web browsing history, installed apps | **No** | | | | |
| App info and performance: crash logs, diagnostics | Yes | What failed and in which part, without an identifier; ML Kit's performance data (Google) | Required | Analytics, app functionality | 395 days |
| Device or other IDs | Yes | Random installation number of Expo's updates; ML Kit's; a keyed summary of the device and network at sign-in | Required | App functionality, fraud prevention and security | Sign-in ones: account deletion, except what fraud prevention keeps |

**Never leaves the phone:** the papers read by "Leeme este papel" and their words, the CV, harvest and trip sums, the motorcycle's and the pets' notebooks, the phrases of
"Hablá por mí", the letters and exam practice. Voice typing is the phone's own service; Yavaya gets only the text.

### Account deletion, checked on 23 December 2026

- **At once:** name, email, phone, password, every session on every device, recovery codes, profile, all of Roxi's data, the credit notebook, what was said in
  each district (work, applications, adoption, rescue, services, deliveries, Espacio Violeta), and the words and photos of everything published.
- **Files:** written down with the deletion, erased right after, and **tried again every 15 minutes, then more slowly, until they are gone**. After five tries the team gets an email.
- **Kept without a name** (only the YAY number): token and payment records, reputation, moderation and audit records, and the text of a post that somebody had
  **reported**. Reviews written about somebody belong to whoever wrote them. Reason: fraud, disputes, law. *How many years is not decided yet; the privacy page says so.*
- **How it was checked:** `platform/tests/integration/account-deletion.test.ts`. One test asks the database for every column that points at a member and fails if one is forgotten.

## 2. Health apps declaration

Tick only **Stress Management, Relaxation, Mental Acuity** ("Un momento de calma"). The bundle has no first aid, blood pressure or sugar, medicines, or sheet for the doctor: the build
stops if their instructions are inside. Two of their names are still in the menu's word list, attached to nothing, and "Primeros auxilios" is also a skill that a volunteer can tick. They are not on the website either. No update has ever been sent over the air to the store app (channel `production`), and the rule is that these tools come back only in a new version that Google reviews.
"No vas solo" is neighbours keeping each other company, "Buenos días" tells one's people that one got up, and "Emergencias" is a list of phone numbers.

## 3. Content rating (IARC questionnaire)

Category: **Social / communication / marketplace** (not a game).

| Question | Answer | Why |
|---|---|---|
| Violence, blood, fear | No | 65 films looked at, four scenes of each: Roxi, golden birds, motorcycles, houses, a church. No fights, weapons or wounds |
| Sexual content, nudity | No | Roxi is always in the same closed leather jacket and trousers |
| Strong language | No | The scam checker knows examples of threats ("we know where you live") in order to warn about them |
| Alcohol, tobacco, drugs, gambling | No | None shown, sold by Yavaya or simulated |
| People can interact or share content | **Yes** | Ads, posts, comments and messages |
| Content is moderated; people can report and block | **Yes** | Report and block in the app (Seguridad y privacidad, and on each post, person and Roxi's words); a person reviews |
| Shares the user's precise location with other users | **Yes** | Only a YavayaGo rider with the customer of that order, on the web page. The app itself has no location permission |
| Digital purchases | **No** | |
| Generative AI | **Yes** | Roxi says that she is an AI, and what she says can be reported in the app |

## 4. Target audience

**18 and over**, and "not designed to appeal to children". This is an audience, not a lock: **Yavaya does not check age today**, so do not declare that access is restricted by age.
The first letters and exam practice are for adults who learn.

## 5. Ads

**Yes, contains ads** (as Dot declared): promoted ads of members inside Yavaya. No advertising network, no advertising ID.

## 6. Payments

- The app sells nothing digital and shows no price of tokens. "Renovar" uses tokens that somebody already has; without enough of them it says only how many are missing.
- "Editar" and every other page of yavaya.lat that the store app opens carries a mark, and for those visits the site has no way to buy tokens, Roxi's plans or credits, or the game's
  gems: the pages are closed, the buttons are not drawn, and the checkouts refuse (`platform/docs/STORE-VISIT.md`). Checked in a phone browser on 15 pages.
- Physical goods, services and deliveries are agreed and paid between people, outside the app. Google Play Billing is not for those.

## 7. Sign-in for Google's reviewers

"Entrar con mi correo" is under the Google button in every place that needs an account, and opens yavaya.lat's sign-in with email and password. No code is sent on a normal sign-in.

**The owner makes the account (no new Gmail needed):**

1. At <https://yavaya.lat/register>: the address you can already open, with `+google` before the @ (name`+google`@gmail.com). Its mail arrives in the same inbox. A new password, used nowhere else.
2. Confirm the email with the code that arrives. Leave "dos pasos" off. It is a plain member: never give it a role.
3. Type both in Play Console → App content → Sign-in details. Not in a chat, not in this repository.

Text for "Any other instructions":

> Open the Salud district, then "Buenos días", and tap "Entrar con mi correo". Enter the email and password. The browser returns to the app signed in, and the same session works
> everywhere (sell, Mis anuncios, Fiado, No vas solo). No code or second step is asked. Most of the app opens without an account. The app is in Spanish. Account deletion: Mercadito →
> Mis anuncios → bottom of the page, "Eliminar mi cuenta" (please do not delete this review account).

## 8. Financial features (24 December 2026)

Google support (Play Console help, 24 December): this form is what may be asking for an organization account, and the way out for a personal account is
to make it say exactly what the app does. **The answer: "My app doesn't provide any financial features". No other box.**

Google's options (<https://support.google.com/googleplay/android-developer/answer/13849271>) against version 6 and the pages it opens. Google means
"the management or investment of money and cryptocurrencies, including personalized advice" (<https://support.google.com/googleplay/android-developer/answer/9876821>).

| Google's option | In Yavaya | Why it is not one |
|---|---|---|
| Personal loans, loan facilitator, payday, line of credit, wage advances, microfinance | No | Nobody is lent anything or sent to a lender. In the app "préstamo" appears only among the signs of a scam ("¿Será verdad?"). The website's sum of what a loan costs is on Roxi's pages, which do not open from this app |
| Banking | No | No accounts, no balance of money, no connection to a bank |
| Mobile payments, digital wallets, money transfer | No | The app has no payment code at all. Buyers and sellers pay each other outside it. "Trato" only writes down that a sale happened, so that each can rate the other |
| Rewards, points and other incentives | No, **since the website change of 24 December** | Before it, the page "Invita a tus amigos y gana tokens" could be reached from the app. It is closed to it now (`platform/docs/STORE-VISIT.md`) |
| Buy now, pay later | No | "Libreta del fiado" is a notebook: the shopkeeper types who owes how much. Yavaya lends, charges and collects nothing; the reminder is a WhatsApp message that the person reads and sends |
| Crypto wallet or exchange, tokenized assets, stocks | No | "Tokens Yavaya" are credits for using Yavaya itself, such as lifting one's own ad. They are not on a blockchain, cannot be sent to anybody, sold or turned into money (yavaya.lat/terms, 6), and are not sold in the app |
| Crowdfunding and chit funds | No | Raising money does not exist in Yavaya. The section that tells about it is not shown to this app |
| Credit monitoring, financial advice, insurance, other | No | "¿A cuánto lo vendo?", the harvest notebook, the electricity bill and the trip are sums with the person's own numbers |

- **The notebook, honestly:** it is the closest one. Google's text does not name notebooks. A Google Product Expert says that an app that only writes amounts down has no
  financial features, and that "rewards" are one (<https://support.google.com/googleplay/android-developer/thread/229472521>). That is the community, not a ruling, so the
  answer to Google support below names the notebook and asks. If they say that it counts, it comes out of the store version (version code 7); it is not declared away.
- **When it changes:** paying inside the app, sending money or tokens to somebody, raising money, a loan calculator or advice about loans inside the app (Roxi's voice included), a
  reward for inviting. Any of these first needs this form changed, and an organization account.

### The steps (Dot or the owner, in Play Console)

The website of 24 December is live (21:17 UTC, commit 1082db0, checked on yavaya.lat with the store app's mark), so this can be done now.

1. Yavaya → **Monitor and improve → Policy and programs → App content** → *Actioned* → **Financial features** → *Manage*.
2. Write down which boxes are ticked now (a screenshot is enough). Untick all of them, tick **My app doesn't provide any financial features**, *Next*, *Save*.
3. On the same page, look at the others that can ask for an organization: **Health apps**: only *Stress Management, Relaxation, Mental Acuity* (section 2). **Government apps**: *No*.
   VPN: there is nothing to declare, the app has no VPN.
4. **Grow users → Store presence → Store settings**: the category must not be *Finance* or *Medical*. *Shopping* is true for Yavaya.
5. **Test and release**: only **version code 6** in every track that is active, internal testing included. Versions 2 and 3, uploaded before, were never checked against these forms
   (3 does not mark the pages it opens, so the shops and rewards of the website are open from it). Version 6 needs no new number: this form is not in the file.
6. **Publishing overview → Send for review.**

### The answer to Google support

> Hello Albert, thank you, this is very helpful.
>
> We checked our app yavaya.lat (version code 6) against each option of the Financial features declaration. It is a community marketplace: neighbours publish ads and agree on payment between
> themselves, outside the app. The app takes no payments, holds or transfers no money, and offers no loans, banking, investments, crypto, insurance, crowdfunding or rewards. We have corrected the
> declaration to "My app doesn't provide any financial features", and we are sending it for review from our personal account.
>
> Two things we want to describe openly, so that you can tell us if you see them differently:
> 1. "Libreta del fiado" is a private notebook where a shopkeeper types who owes them and how much. The app does not lend, charge or collect; it only stores what the person writes.
> 2. "Tokens Yavaya" are in-app credits used to move one's own ad back to the top; new members get a few for free. They are not a cryptocurrency, cannot be transferred or exchanged for money, and are not sold in the app.
>
> If either one counts as a financial feature, please tell us which option applies and we will remove it from the build. The app has no medical, VPN or government functions.
>
> Thank you.

