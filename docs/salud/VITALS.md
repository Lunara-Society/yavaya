# What "Presión y azúcar" says, and where it comes from

The limits are in `app-next/src/vitals/vitalsFacts.ts` (each one tested, on both sides, in `vitalsFacts.test.ts`), the sentences
in `app-next/src/words/vitals.ts`. The dial's coloured stretches are made from the same limits: what is seen and what is said
cannot differ (there is a test for that too).

**A wrong number here can do harm.** Nothing is added that is not in a source below, read and not remembered (all of them on
22 December 2026). It names no illness as a fact, changes no medicine, and says on every page that a doctor's own limits win. No
doctor has reviewed it yet: before the app is announced as a health tool, one should. Nothing leaves the phone.

What was heard is always asked back before it is kept, and nothing is told before the person said whose reading it is (age,
expecting, diabetes, heart or kidneys): 146/92 is "measure it for a week" for one and "talk to them today" for another.

## Blood pressure (mmHg)

| For whom | What the app does | Source |
|---|---|---|
| 13 and older | Low under 90/60 · well under 120/80 · a little high up to 139/89 · high from 140/90 · very high over 180 or over 120 | High from 140/90 in every adult: PAHO, HEARTS 2.0 clinical pathway, 2026 [1]. Under 120/80, 120–129, 130–139 or 80–89, and over 180/120: American Heart Association [2]. Low, under 90/60, usually harmless without dizziness, nausea, confusion or fainting: AHA [3] |
| With diabetes, heart or kidney disease | High from 130/80 | PAHO [1] ("alto riesgo") |
| Expecting, or gave birth within the year | Well under 140/90 · high from 140/90, talk to them today · from 160 or 110, an emergency | AHA, table for pregnancy [4]; over 160/110 is an emergency also after birth, Office on Women's Health [5] |
| Up to 12 | Written down, never judged | What is normal changes with age, sex and height: MedlinePlus [6]. From 13 on, as in adults: Merck Manual [7] |

- **Over 180/120:** rest, measure again after a minute; if it goes on without signs, a doctor today; with chest or back pain, short breath, numbness or weakness, change in vision or trouble speaking, the emergency number [2].
- **Step by step:** bathroom first; 30 minutes without coffee, tobacco, alcohol or exercise; back supported, feet on the floor, legs not crossed; bare arm on a table at the height of the heart; 5 minutes of rest without talking; two readings a minute apart; their average is kept [1][2].
- **A week for the doctor:** 3 days at least and better 7 before the appointment, two readings each morning (before medicines and breakfast) and two at bedtime: AHA, "Mi registro de presión arterial" [8].
- Medicines for the pressure are not left or changed without the doctor [9].

## Blood sugar (mg/dL)

| For whom | What the app does | Source |
|---|---|---|
| Anyone | Under 70 low · under 55 an emergency · 300 or more very high, and an emergency when it stays | CDC, low sugar [10]; CDC, ketoacidosis [11] |
| With diabetes | Before eating, well up to 130 · two hours after, under 180 · high from 180 before eating and from 240 after | CDC [12] (240 or more and ill: talk to the doctor) |
| Without diabetes | Before eating, well up to 99 · 100 to 125, ask for the test · 126 or more, may be diabetes · at any time, 200 or more, may be diabetes | CDC, tests [13]; PAHO [1] |
| Expecting | Before eating, up to 95 · two hours after, up to 120 · at another time, up to 140 (one hour after) | NIDDK [14] |
| Under a year | Under 70, their doctor at once; anything else is written down | Small children need another amount: CDC [10] |

- **Low:** half a cup of juice or of a regular soft drink, or a spoonful (3 teaspoons) of sugar or honey; 15 minutes; measure again; the same until it is 70 or more [10]. The same amounts as in "Primeros auxilios" (`FIRST-AID.md`).
- **Very high, and nobody waits:** vomiting without keeping anything down, trouble breathing, breath that smells of fruit [11].
- **How it is measured:** washed and well dried hands, a shaken hand, blood on the strip: CDC [15]; the side of the fingertip, and a lancet that is never shared or used twice: Kaiser Permanente [16].
- A meter that shows "HI" is over 600 and "LO" under 10 or 20: Accu-Chek [17], OneTouch [18]. Both are asked for by the page of sugar.

## Fever (°C)

Fever from 37.2 in the armpit, 37.5 in the mouth and 38 rectal: MedlinePlus [19]. An ear reads as high as rectal, and a forehead
as low as an armpit: MedlinePlus [20].

| For whom | What the app does | Source |
|---|---|---|
| Up to 3 months | Any fever, to the doctor at once; no medicine before talking to them | [19] |
| 3 to 12 months | From 39, at once; longer than a day, the doctor | [19] (2 years or less: 24 to 48 hours) |
| 1 to 12 | If they play, eat and smile it is hardly ever serious; longer than 2 days, the doctor; from 40.5, at once | [19] |
| 13 and older | Liquids and rest; longer than 2 days, the doctor; over 39.4 that does not go down, today; from 40.5, at once | [19] |
| Expecting, or gave birth within the year | From 38, at once | CDC, "Hear Her" [21] |
| Anyone | Under 35, an emergency: dry blankets, warmth on the chest, no alcohol | CDC [22] |

- **Nobody waits** with confusion or who cannot be woken, trouble breathing, purple lips or nails, a stiff neck or a very bad headache, a seizure [19].
- **Dengue:** acetaminophen only, never aspirin or ibuprofen; the dangerous days begin when the fever goes: belly pain, vomiting, bleeding nose or gums, tired or restless: CDC [23].
- **How it is measured** [20].

## Oxygen (%)

95 to 100 normal; 92 or less, talk to a doctor; 88 or less, care at once; lower with lung disease or at altitude: MedlinePlus [24].
Warm, still hand below the heart, no nail polish, wait until the number is steady; bluish lips, short breath, chest pain and a fast
pulse count more than the number: FDA [25]. 93 and 94 are only measured again.

## Sources

1. https://paho.org/sites/default/files/2026/09/hearts-20-clinica-esp.pdf and https://paho.org/es/hearts-americas/hearts-americas-medicion-presion-arterial
2. https://www.heart.org/-/media/Files/Health-Topics/High-Blood-Pressure/How-To-Measure-BP-Spanish.pdf
3. https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/low-blood-pressure-when-blood-pressure-is-too-low
4. https://www.goredforwomen.org/es/know-your-risk/pregnancy-and-maternal-health/pregnancy-and-common-heart-conditions/blood-pressure-and-pregnancy
5. https://espanol.womenshealth.gov/nwbpaw/pregnancy-and-postpartum-blood-pressure-considerations
6. https://medlineplus.gov/spanish/ency/article/007696.htm
7. https://www.merckmanuals.com/es-us/hogar/salud-infantil/hipertensi%C3%B3n-arterial-en-ni%C3%B1os/hipertensi%C3%B3n-arterial-en-ni%C3%B1os
8. https://www.heart.org/-/media/Files/Health-Topics/High-Blood-Pressure/My-BP-Log-Spanish.pdf
9. https://www.stroke.org/es/health-topics/high-blood-pressure/understanding-blood-pressure-readings/monitoring-your-blood-pressure-at-home
10. https://www.cdc.gov/diabetes/es/treatment/tratamiento-de-los-niveles-bajos-de-azucar-en-la-sangre-hipoglucemia.html
11. https://www.cdc.gov/diabetes/es/about/acerca-de-la-cetoacidosis-diabetica.html
12. https://www.cdc.gov/diabetes/es/treatment/manejo-de-los-niveles-de-azucar-en-la-sangre.html
13. https://www.cdc.gov/diabetes/es/diabetes-testing/pruebas-de-diabetes.html
14. https://www.niddk.nih.gov/health-information/informacion-de-la-salud/diabetes/informacion-general/que-es/gestacional/control-tratamiento
15. https://www.cdc.gov/diabetes/es/diabetes-testing/monitoreo-del-nivel-de-azucar-en-la-sangre.html
16. https://espanol.kaiserpermanente.org/es/health-wellness/healtharticle.how-to-check-your-blood-sugar-and-record-results
17. https://www.accu-chek.com.mx/basicos-para-comenzar/como-usar-de-manera-segura-mi-glucometro-y-tiras-reactivas
18. https://support.onetouch.com/s/article/OneTouch-Ultra-Plus-Flex-Interpreting-Unexpected-Results
19. https://medlineplus.gov/spanish/ency/article/003090.htm
20. https://medlineplus.gov/spanish/ency/article/003400.htm
21. https://www.cdc.gov/hearher/es/maternal-warning-signs
22. https://www.cdc.gov/winter-weather/es/prevention/como-prevenir-la-hipotermia.html
23. https://www.cdc.gov/dengue/es/treatment/manejo-del-dengue.html
24. https://medlineplus.gov/spanish/pruebas-de-laboratorio/pulsioximetria
25. https://www.fda.gov/consumers/consumer-updates/pulse-oximeter-basics
