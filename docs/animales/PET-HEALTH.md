# What "El carné de tu mascota" says, and where it comes from

The rules are in `app-next/src/animals/petFacts.ts` (tested in `petFacts.test.ts`), the sentences in `app-next/src/words/pets.ts`.
They tell a family when to ask a vet. They never say which product to give, or how much.

| What the app says | Source, read on 22 December 2026 |
|---|---|
| Dogs: first vaccine at 6 to 8 weeks, another every 3 or 4 weeks until one is given at 16 weeks or later, one more at 26 weeks. Cats: the same. | World Small Animal Veterinary Association, guidelines of 2024: https://wsava.org/wp-content/uploads/2024/04/WSAVA-Vaccination-guidelines-2024.pdf (tables for 3 or 4 weeks apart; the test follows the published examples for a start at 6, 7, 8 and 9 weeks) |
| A grown animal that never had any: one now, a second 3 or 4 weeks later | The same guidelines ("two doses 2 to 4 weeks apart are recommended by some manufacturers") |
| Then once a year, "because of leptospirosis; the others may last up to three" | WSAVA's table for dogs, 2025: leptospirosis "annually", the core ones "no more frequently than every 3 years": https://wsava.org/wp-content/uploads/2025/06/Dogs-Vaccination-Table.pdf |
| Rabies from 3 months old and every year; one given before 3 months has to be repeated | Same table ("not given before 12 weeks of age", again at one year); health ministries of El Salvador and Honduras vaccinate from 3 months; Costa Rica's Senasa asks for one a year: https://crprensa.com/2026/09/28/senasa-intensifica-acciones-contra-la-rabia-y-refuerza-la-prevencion-mediante-la-vacunacion |
| Worms: puppies from 2 weeks old, every 2 weeks until 8; kittens from 3, every 2 until 10; then every month | Tropical Council for Companion Animal Parasites: https://troccap.com/canine-guidelines/general-considerations-canine and https://sciencedirect.com/science/article/pii/S0304401720301473 |
| "Every 3 months" can be chosen for a grown one, with the note that every month is better where it is hot | Four times a year is the least the European council asks for when the risk is not known (ESCCAP, guideline 1); the tropical council asks for every month |
| Dogs' and cats' worms can pass to children | https://cdc.gov/toxocariasis/about |
| Blood in vomit or stool, no appetite, no strength: to the vet today | https://avma.org/resources-tools/pet-owners/petcare/canine-parvovirus |
| A bite or a scratch: wash 15 minutes with soap and water, and to the health centre the same day | https://who.int/news-room/fact-sheets/detail/rabies |
| Acetaminophen kills cats; ibuprofen poisons dogs and cats | https://fda.gov/animal-veterinary/animal-health-literacy/get-facts-about-pain-relievers-pets and https://vet.cornell.edu/hospitals/pharmacy/consumer-clinical-care-guidelines-animals/small-animal-toxins |

## Rabies vaccines without cost, by country

**Look at these again every January**: each ministry announces its own dates.

- Guatemala: 20 October to 21 November 2026, dogs and cats. https://agn.gt/salud-impulsa-jornada-nacional-de-vacunacion-antirrabica-gratuita
- El Salvador: 2 February to 27 March 2026, dogs and cats. https://elsalvador.com/noticias/nacional/vacunacion-gratis-de-la-rabia-para-mascotas-el-salvador/1261269/2026
- Honduras: from 18 March 2025, dogs and cats; and any day of the week at health centres. https://powerfm.hn/nacional/salud-inicia-con-la-campana-nacional-de-vacunacion-contra-rabia-en-perros-y-gatos-a-nivel-nacional (no page for 2026 was found)
- Nicaragua: 3 to 28 August 2026, dogs; the rest of the year at health centres. https://nicaraguainformate.com/noticias/minsa-vacuna-contra-la-rabia-a-1-75-millones-de-perros
- Costa Rica, Panamá, Belice: nothing official was found, so the app only says to ask.

## How the rest works

- **The medal** (`engine/medalScene.ts`): what it says is drawn white on black (`Marks` in `animals/Medal.tsx`), turned into a picture on
  the phone and read by the 3D scene, so any name can be raised in gold with the phone's own letters. The photo goes under the glass.
- **The collar's tag** (`animals/tagPaper.ts`): three sizes on one sheet. Its code opens WhatsApp with the family's number (`linkFor`),
  or a call when the country is not known. Nothing of it passes through Yavaya.
- **"Se me perdió"** writes the poster's draft (`cartel`) from the card and opens it.
- Everything stays on the phone (`yavaya-mascotas.json` and the photos beside it), and deleting a card deletes its photos and reminders.
