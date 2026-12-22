# What "Primeros auxilios" says, and where it comes from

The sentences are in `app-next/src/words/aid.ts`, how one leads to the next in `app-next/src/salud/aidFacts.ts` (tested in
`aidFacts.test.ts`), and what the two people of glass do in `app-next/src/engine/aidActs.ts`.

**A wrong sentence here can cost a life.** Nothing is added that is not in a source below, read and not remembered; nothing is
taken out because a page looks full. It helps until somebody who knows arrives, and says so. No doctor has reviewed it yet: before
the app is announced as a health tool, one should.

## The guide

International Federation of Red Cross and Red Crescent Societies, *International First Aid, Resuscitation and Education
Guidelines 2025*, read on 22 December 2026:
https://www.ifrc.org/sites/default/files/2026-03/IFRC%20International%20First%20Aid%2C%20Resuscitation%20and%20Education%20Guidelines%202025.pdf

The words are ours, and shorter. It may be copied for non-commercial use naming the source, which the list does. The Red Cross's
sign is protected by law: the app never draws it (the tool's icon is a box with a gold plus).

| In the app | Page of the PDF | What the app keeps |
|---|---|---|
| No respira | 159 (adult), 186 (child and baby) | Up to 10 seconds to look; gasping is not breathing; with any doubt, it is not breathing. 100 to 120 pushes a minute, 5 cm, letting it rise, lower half of the breastbone. A child 5 cm, a baby 4 cm with two thumbs. 30 and 2 for a child and a baby. Somebody else every 2 minutes. A defibrillator, if there is one near |
| Se ahoga con algo | 238 | Coughing first; 5 blows, 5 pulls, call, and again. A baby: 5 blows, 5 pushes on the chest, never on the belly. A finger only for what is seen. A doctor afterwards |
| Sangra mucho | 256 | Pressing, a second cloth over the first, a tourniquet on a limb when pressing is not enough, lying down and warm |
| Dolor en el pecho | 358 | Sitting, calling, 150 to 500 mg of aspirin chewed unless allergic, bleeding easily or already taken, and their own medicine |
| Cara torcida o no puede hablar | 366 | Face, arm, speech, and the time it began |
| Convulsiona | 396 | Clearing the place, something soft, nothing held down, when to call, on their side afterwards |
| Se desmayó | 152, 401 | On their side with the head back (left side when pregnant); legs up for who has woken |
| Viene el bebé | 418 to 420 | A clean and private place, upright if she wants, clean hands, the head held and never pulled, dried and on her chest, no hurry with the cord, the afterbirth kept, how much she bleeds. Around the neck: eased over the head. Not breathing: rubbed dry, the soles tapped, and then its chest |
| Alergia fuerte | 376 | The pen in the outer thigh, a second one after 5 to 10 minutes, lying down, or sitting if it is hard to breathe |
| Azúcar baja | 391 | 15 to 20 g of sugar (3 teaspoons, 3 sweets, a drink), again after 15 minutes, only if they can swallow |
| Choque o caída fuerte | 307, 312 | Not moved, the head held as it is, the chin lifted with care, when a blow to the head needs a hospital |
| Quemadura | 288 | Running water 10 minutes and ideally 20, jewellery off, no ice, cling film or a wet cloth, when to go to a hospital |
| Se ahogó en el agua | 215 | Nobody goes in: something that floats is thrown. Breaths are part of it |
| Tomó veneno | 346 | Calling whoever knows, nothing to vomit or drink, on the left side, the bottle kept |
| Lo picó una culebra | 340 | Lying still, jewellery off, the hour, the swelling marked; nothing tied, cut, sucked or cooled |
| Alacrán o abeja | 326 | Water, the sting scraped and not squeezed, cold, rings off |
| Lo mordió un perro | 323 | Washing at once |
| Fiebre: puede ser dengue | 406 | Paracetamol, light clothes, liquids |
| Golpe de calor | 446 | Shade, cold water, wet cloths on neck and groin, calling if confused |
| Diarrea o vómitos | 454 | 1 litre of clean water, 6 level teaspoons of sugar, half a teaspoon of salt |

## What the guide leaves to each country, or says less about

- **Choking when heavily pregnant**, chest instead of belly: American Heart Association 2025,
  https://cpr.heart.org/-/media/CPR-Files/2025-documents-for-cpr-heart-edits-posting/Resuscitation-Science/252500_Hghlghts_2025ECCGuidelines.pdf
- **Tourniquet**: 5 to 7 cm above, not over a joint, the hour written, never loosened by us.
  https://redcross.org/take-a-class/resources/articles/how-to-apply-a-tourniquet, https://stopthebleed.org
- **Helmet** stays on unless they do not breathe: DGT, manual of first aid 2024, https://dgt.es/muevete-con-seguridad/que-hacer-ante-un-accidente-de-trafico
- **Stroke while waiting**: on their side with the head a little up, no food, drink or aspirin.
  https://strokefoundation.org.au/about-stroke/learn/signs-of-stroke/what-to-do-while-you-wait-for-an-ambulance
- **Snakes here**: carried and not walking, no alcohol, herbs or ice, no need to bring the snake, ask where the antivenom is.
  Instituto Clodomiro Picado, https://icp.ucr.ac.cr/es/informacion-y-materiales/primeros-auxilios and
  https://ucr.ac.cr/noticias/2022/5/26/en-caso-de-mordedura-de-serpiente-esta-es-la-informacion-que-usted-debe-tener-presente.html
- **Scorpions**: small children and older people to a hospital; tingling, drooling, trouble swallowing, breathing or moving the eyes.
  https://www.gob.mx/salud/acciones-y-programas/intoxicacion-por-picadura-de-alacran-ippa, NOM-033-SSA2-2011; cold, and nothing tied, cut or
  sucked: https://www.argentina.gob.ar/noticias/prevencion-ante-la-exposicion-escorpiones-o-alacranes
- **Rabies**: 15 minutes with soap and water, the health centre the same day, the dog watched for 10 days.
  http://who.int/mediacentre/factsheets/fs099/es, https://salud.gob.ec/la-rabia
- **Dengue**: when the fever goes down is when it turns dangerous; the signs; never aspirin, ibuprofen, naproxen or diclofenac, nor injections.
  PAHO, https://paho.org/sites/default/files/2025-10/recomendaciones-dengue.pdf and
  https://paho.org/sites/default/files/2019-09/2019-cde-afiche-dengue-clasificacion-riesgo.pdf
- **Serum by age**: under 2, 50 to 100 ml after each loose stool; from 2 to 10, 100 to 200 ml; older, as much as they want.
  WHO's plan A, https://medicalguidelines.msf.org/es/viewport/CG/spanish/deshidratacion-62194211.html
- **Electricity**: https://medlineplus.gov/spanish/ency/article/000053.htm; 15 metres from a cable of the street,
  https://mayoclinic.org/es/first-aid/first-aid-burns/basics/art-20056687
- **Who to call**: `EMERGENCY-NUMBERS.md`, poison lines included.

## What was decided here

- An adult is pushed without stopping unless whoever helps says they know how to give breaths: the guide asks for breaths only from who is
  able and willing. For a child, a baby and somebody taken out of the water, 30 and 2 comes chosen, because there the air matters most.
- The beat is 110 a minute, and the rest for two breaths is 6 seconds, under the guide's 10 (`src/engine/rhythm.ts` and `tools/sound/beat.py`,
  which have to agree).
- Every step is said out loud by the phone's own voice, numbers one digit after another. The screen stays on.
- The hours it writes down stay on the phone, are shown for 12 hours, and are only sent by whoever sends them.
- It works without signal and without an account.

Checked on **22 December 2026**. The next edition of the guide: about 2030. Look again when it comes, and when any of these pages changes.
