# Emergency and support numbers in the app

Shown by "Emergencias" in the app (`app-next/src/salud/emergencyNumbers.ts`), without signal and
without an account. A wrong number here can cost a life, so:

- a number is added only with a source below that was read, not remembered;
- when two sources disagree, both numbers are shown, the official one first;
- where no support line could be confirmed, the app says so instead of guessing.

Checked on **21 December 2026**. Check again every six months, and after any news of a change.

| Country | Number | What it is | Source |
| --- | --- | --- | --- |
| Nicaragua | 118 | Police | Policía Nacional, 2026 bulletins on policia.gob.ni ("Línea de Emergencia 118", 24 hours) |
| Nicaragua | 102 | Ambulances, Ministry of Health | minsa.gob.ni, home page: "Central de ambulancias, línea directa y gratuita 102" |
| Nicaragua | 128 | Ambulance (formerly the Red Cross line) | smartraveller.gov.au. The Nicaraguan Red Cross was dissolved in 2023, so 102 goes first |
| Nicaragua | 115 | Fire | smartraveller.gov.au; La Prensa, 2015: one number for all fire brigades |
| Guatemala | 110 | Police | UNHCR Guatemala; smartraveller.gov.au |
| Guatemala | 122 | Bomberos Voluntarios: ambulance, fire, rescue | UNHCR Guatemala; smartraveller.gov.au |
| Guatemala | 123 | Bomberos Municipales: ambulance and fire | UNHCR Guatemala; smartraveller.gov.au |
| Guatemala | 1572 | Violence against women, 24 hours | Ministry of Economy guide (mineco.gob.gt), UNHCR Guatemala, La Hora |
| Guatemala | 1582 | Emotional crisis, Mon to Fri 7:00 to 19:00 | Emisoras Unidas, 9 Sep 2026 (ALMA, FUNDEGUA) |
| Guatemala | 1574 | Extortion ("¿Será verdad?") | guatemala.gob.gt, 13 Apr 2023; PNC's list in Publinews, 31 Jul 2026 |
| El Salvador | 911 | Police | UNHCR El Salvador; PNC |
| El Salvador | 132 | Ambulance (SEM) | UNHCR El Salvador; Ministry of Health through El Mundo |
| El Salvador | 913 | Fire | UNHCR El Salvador; Bomberos |
| El Salvador | 126 | Violence against women, 24 hours (ISDEMU) | UNHCR El Salvador |
| Honduras | 911 | Everything | 911.gob.hn, read on 21 Dec 2026 |
| Honduras | 114 | Violence against women, 24 hours (National Police) | UNDP; UN Women; La Tribuna, Aug 2026 |
| Honduras | 150 | Emotional support (Teléfono de la Esperanza) | La Prensa Honduras; findahelpline.com |
| Honduras | 143 | Extortion, anonymous and free ("¿Será verdad?") | tramites.diger.gob.hn and dnii.gob.hn, read on 22 Dec 2026 |
| Costa Rica | 911 | Everything | 911.go.cr |
| Costa Rica | 800-2737869 | Emotional support ("Aquí Estoy", Psychologists' College). Sources disagree on the hours | UCR directory, Aug 2026; findahelpline.com |
| Costa Rica | 1147 | Children (PANI) | findahelpline.com |
| Costa Rica | 800-8000645 | OIJ's confidential line, also for extortion ("¿Será verdad?") | PZ Actual, 13 Sep 2025, quoting the OIJ |
| Panama | 911 | Ambulance and emergencies | smartraveller.gov.au; Ministry of Health (SUME) |
| Panama | 104 | Police | smartraveller.gov.au; Cruz Roja Panameña directory |
| Panama | 103 | Fire | bomberos.gob.pa |
| Panama | 182 | Violence against women, 24 hours (Ministry of Women) | Telemetro, 16 Jun 2026, quoting the Ministry |
| Panama | 147 | Emotional support, 24 hours (MIDES) | TVN, Sep 2024; Telemetro, 16 Jan 2026 |
| Belize | 911 | Everything | US State Department; smartraveller.gov.au |
| United States | 911 / 988 (press 2 for Spanish) | Everything / emotional crisis | 988lifeline.org; SAMHSA; Washington State guide |
| Spain | 112 / 024 | Everything / suicidal crisis | sanidad.gob.es |
| Mexico | 911 / 800 911 2000 | Everything / Línea de la Vida | several guides agree; one lists the second number differently |

Poison lines, for "Tomó veneno" in "Primeros auxilios". Read on 22 December 2026 in PAHO's directory of poison centres
(https://paho.org/sites/default/files/2021-cde-directorio-centros-toxicologicos-lac_0.pdf) and REDCIATOX (redciatox.org), unless it says otherwise:

| Country | Number | Hours |
| --- | --- | --- |
| Nicaragua | 8755-0983 | 24 h |
| Guatemala | 1-801-0029832 (free) | 24 h |
| El Salvador | 6027-1459 | 24 h |
| Honduras | 3392-4403 | 24 h |
| Costa Rica | 800-4686-9422 (free) | 24 h |
| Panama | 523-4948 | 8:00 to 17:00 |
| United States | 1-800-222-1222 (free, with interpreters) | 24 h. https://poisonhelp.hrsa.gov/es/faq |
| Spain | 915 620 420 | 24 h. https://www.mjusticia.gob.es/es/institucional/organismos/instituto-nacional/servicios/servicio-informacion/servicio-informacion1 |

Mexico and Belize: no national line could be confirmed, so the app gives the ambulance.

Not found, so not shown: a confirmed emotional support line in Nicaragua, El Salvador or Belize.
