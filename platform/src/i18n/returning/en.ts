import type { ReturnWords } from './index';

export const returningEn: ReturnWords = {
  steps: {
    gt_centre: { name: 'When you get off the plane', what: 'You are received at the Centro de Recepción de Retornados, in zone 13 of the capital: a doctor, food, internet and calls. Ask to join the Plan Retorno al Hogar, which is free and voluntary, and they take you to the centre in zone 1 (FEGUA). If you came by land, call or write to these numbers.' },
    gt_dpi: { name: 'Your DPI, free and first in line', what: 'With the slip (contraseña) that Migration gives you when you arrive, RENAP makes it without charging you.' },
    gt_papers: { name: 'Records and licence', what: 'At the centre in zone 1 they help you get your criminal and police records and your driving licence, for free. You will be asked for them to work.' },
    gt_work: { name: 'Make what you learned count', what: 'The same plan certifies what you can do, connects you with companies and explains temporary work in another country, with papers.' },
    gt_school: { name: 'Your children, to school', what: 'The school has to enrol them even if papers are missing, while you complete them. If they were born there, register them at RENAP too.' },

    hn_centre: { name: 'When you arrive', what: 'You are received at the Centro de Atención al Migrante Retornado: at San Pedro Sula airport or in Omoa, and families in Belén. By law they give you food, health care, a call and transport, and up to two nights of shelter if you need them. Leave your telephone and address well written: they are used for the bonus.' },
    hn_bonus: { name: 'The L 2,500 bonus', what: 'It is approved for whoever came back since 27 January 2026 and was registered by Migration. It is given on a card, and nobody may charge you for arranging it: whoever does is scamming you.', know: 'On 15 December 2026 it was not being given yet, and they had not said at which bank or when.' },
    hn_dni: { name: 'Your DNI', what: 'Without it you cannot sign a contract or be paid. The first one is free; if you lost it, a new one costs L 200. You get it at the Registro Nacional de las Personas.' },
    hn_work: { name: 'Look for work', what: 'Sign up for free at Empléate, the government’s job board, or go to an office of the Servicio Nacional de Empleo.' },
    hn_school: { name: 'Your children', what: 'Register them at the Registro Civil and at school as soon as you can.' },
    hn_things: { name: 'Bring your things without taxes', what: 'A law of 2026 lets in without taxes the tools, household goods and cars of whoever comes back, with a certificate from Migration. Ask how before you send anything.' },

    sv_centre: { name: 'When you arrive', what: 'You are received by the Gerencia de Atención al Migrante. They give you food, calls and money for the bus, and take you to one of the four bus terminals. If you cannot get home that day, there is somewhere to sleep. Your family can call that number to know what day and time you arrive.' },
    sv_dui: { name: 'Your DUI', what: 'The first one is free; renewing or replacing it costs $10.31. It is done with an appointment at a DUICentro.' },
    sv_start: { name: 'Start again', what: 'The Foreign Ministry has desks for whoever came back, all over the country: they certify what you can do, give courses, help you look for work and support small businesses with seed money.' },
    sv_records: { name: 'Criminal record certificate', what: 'You will be asked for it to work. It is done online and costs $3.' },

    mx_letter: { name: 'Your repatriation certificate', what: 'Migration gives it to you at the border or the airport, for free. Everything else is asked for with it: take photos of it and do not leave it with anybody.' },
    mx_centre: { name: 'México te abraza', what: 'At the centre they give you food, up to three days of shelter, the trip to your state and the Bienestar Paisano card, with 2,000 pesos, once. The card is given there: ask for it before you leave. 079 answers 24 hours.' },
    mx_late: { name: 'If you already went home', what: 'If you came back after 20 January 2025 and did not register, go to a repatriation office of Migration with something that proves the date and a letter that says why you ask for the certificate.' },
    mx_health: { name: 'Doctor', what: 'Up to three months of care at the IMSS for you and your family. So says the decree of 2026, which ends on 31 December: ask whether the next one is out.' },
    mx_curp: { name: 'CURP and birth certificate', what: 'They print your CURP and help you with the certificate. If you were never registered, you get a temporary CURP for a year: register before it runs out.' },
    mx_work: { name: 'Look for work', what: 'The Servicio Nacional de Empleo has its job board online and on 079.' },
    mx_school: { name: 'Your children, to school', what: 'The school takes them at once, at any time of the year, even without papers.' },

    us_find: { name: 'Find somebody who is detained', what: 'You search with their first and last names, written just as they were there, and the country where they were born; or with their A-number. It does not work for anybody under 18.' },
    us_wages: { name: 'The work you were not paid for', what: 'If you worked in the United States, what you already worked is owed to you, with papers or without. You claim it from the Wage and Hour Division, which speaks Spanish. On its page you can see whether they already collected money for you: they keep it for three years. From another country that number may not go through.' },
    us_things: { name: 'The bag and papers they took from you', what: 'Ask for them first at the centre where you are received. If they stayed there, write to the ICE office in charge of that detention centre, with your name, your A-number and a copy of the receipt for your things.' },
    us_children: { name: 'Children who were born there', what: 'Bring their birth certificate from there, and ask at the civil registry of your country how to register them.' },
    us_back: { name: 'Going back', what: 'After a deportation from the United States, the law sets 5, 10 or 20 years before you may enter, and sometimes it is for ever. Entering before that without permission makes it worse. Permission is asked for with form I-212: talk to an immigration lawyer first. Whoever offers you quick papers wants to scam you.' },
  },
  when: { today: 'Today', week: 'This week', month: 'This month', there: 'What you left in the United States' },
  welcome: 'I am here with you. Let’s go step by step.', waits: 'This is what they will need when they arrive.', askCountry: 'To which country?',
  none: (country) => `I looked and found no government programme or telephone for whoever comes back to ${country}. This does help you:`,
  unread: (country) => `I have not read yet what there is for whoever comes back to ${country}, and I do not want to make it up. This does help you:`,
  notThis: (country) => `I found nothing about that for ${country}. This does help you:`,
  care: 'Do not tell just anybody that you have just arrived, and do not use a stranger’s telephone.', careMore: 'Some people look for those who come back, to rob or scam them. Keep your money, papers and your people’s numbers on you, not in the bag.',
  free: 'None of this is paid for, except the documents that say their price. If somebody charges you for arranging help, it is a scam.', read: (day) => `I read it on ${day}. Call before you go: this changes.`,
  all: (country) => `Everything for ${country}, step by step`,
  ask: { papers: 'My papers', work: 'Look for work', wages: 'They did not pay me there', things: 'My things stayed there', find: 'Somebody of mine is detained' },
  page: {
    title: 'I am back in my country', lead: 'You were deported or you came back. Here is what to do today, this week and this month, and how to get back what you left in the United States.', description: 'What to do when you come back, deported or on your own, to Guatemala, Honduras, El Salvador, Mexico or Nicaragua: who receives you, your papers, work, and the wages and things you left there.',
    country: 'Which country did you come back to?', call: 'Call', web: 'Open the page', done: 'I did it', kept: 'What you tick stays on this telephone. Yavaya does not receive it.', sources: 'Where it comes from', papers: 'How to get your identity document', work: 'Work for today near you', tell: 'Tell them I arrived', talk: 'Ask Roxi', careTitle: 'Take care when you arrive', freeTitle: 'It is free',
    drawn: 'A street at nightfall. A backpack on the ground, by the open door of a house with its light on.', changed: 'Careful', lights: 'Each step you do turns on a light in the street.', finished: 'You did every step. The whole street has light.',
    here: (country) => `I am in ${country}. I arrived well. These are the steps I am going to follow:`, count: (done, all) => (done ? `You have done ${done} of ${all}` : `${all} steps, one at a time`),
  },
};
