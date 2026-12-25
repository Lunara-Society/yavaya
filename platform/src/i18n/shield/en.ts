import type { ShieldWords } from './index';

export const shieldEn: ShieldWords = {
  title: 'Everybody’s shield',
  lead: 'Did you get a strange message? Paste it here. Roxi tells you which signs of a scam it has and, if others got it too, she says so.',
  description: 'Paste a suspicious message and Roxi tells you whether it looks like a scam and whether other people are getting it. Free, without an account.',
  paste: 'The message you were sent', placeholder: 'Paste it here, just as it came. Do not touch the link.', send: 'Let Roxi read it', free: 'Free, without an account.',
  drawn: 'A shield with ten plates: one for each trap on this page. The ones that go around this week are golden.',
  around: 'What goes around this week', quiet: 'This week Roxi has not seen the same message in the hands of several people. The more people show them to her, the sooner she can warn.',
  looks: 'Ten traps, and what gives them away', looksLead: 'We wrote these examples. The real ones change the name and the amount, but the same things give them away.',
  example: 'Example', why: 'What gives it away', what: 'What to do', goes: 'Goes around this week',
  tell: 'Warn my family', tellText: 'Before you answer a strange message, check it here. It is free and tells you whether it looks like a scam:',
  how: 'Roxi does not keep your message', howText: 'She keeps a mark that cannot be read, to recognise it if somebody else gets it, and another one to count you only once without knowing who you are. After 30 days all of it is erased.',
  never: 'She never says that a message is safe', neverText: 'If she sees no signs, she says so and asks what they want from you. Money, a code or your details: that is nearly always where the trap is.',
  sources: 'Where the signs come from',
  news: (about) => `Careful: this week ${about} is going around. If you get it, show it to me before you answer.`,
  kinds: {
    code: { name: 'The code “sent by mistake”', about: 'a message that asks for a code', message: ['Hi, sorry. By mistake ', ['I sent you a code of 6 numbers. Can you send me the code?', 'code'], ' It is ', ['urgent', 'hurry'], '.'] },
    new_number: { name: 'The relative with a new number', about: 'a message from a relative who “changed numbers”', message: ['Hi auntie, ', ['this is my new number', 'new_number'], ', my phone fell in the water. ', ['Can you send me money?', 'asks_money'], ' I will pay you back tomorrow.'] },
    prize: { name: 'The prize that you have to pay', about: 'a message about a prize', message: ['Congratulations! ', ['You have won a car', 'prize'], '. ', ['Pay the shipping', 'asks_money'], ' today to receive it.'] },
    parcel: { name: 'The parcel that is held', about: 'a message about a parcel that is held', message: [['Your package is held at customs', 'parcel'], '. You must ', ['pay', 'asks_money'], ' the taxes at this link to receive it.'] },
    problem: { name: 'The account “about to be blocked”', about: 'a message that says that your account will be blocked', message: ['BANK: ', ['your account has been suspended', 'problem'], '. Verify your details at this link ', ['immediately', 'hurry'], '.'] },
    job: { name: 'The job that is too easy', about: 'a message about a job that is too easy', message: ['Earn 50 ', ['dollars a day working from home', 'job'], ' liking videos, without experience. ', ['Urgent', 'hurry'], ': last places.'] },
    loan: { name: 'The loan that approves itself', about: 'a message about an approved loan', message: [['Loan approved', 'loan'], ' without a guarantor. You only have to ', ['pay', 'asks_money'], ' the insurance first.'] },
    unseen: { name: 'The bargain you cannot see', about: 'a message about something very cheap that you cannot see', message: ['You can have the motorbike for 8,000, ', ['I am abroad', 'unseen'], '. ', ['Send me money', 'asks_money'], ' to keep it for you and my cousin will hand it over.'] },
    sure_gain: { name: 'The sure profit', about: 'a message that promises sure profits', message: [['Invest', 'invest'], ' 1,000 and in a week we ', ['double your money. Guaranteed profits', 'sure_gain'], '.'] },
    threat: { name: 'The threat', about: 'a message that threatens', message: [['There is a warrant for your arrest', 'threat'], '. Pay the fine ', ['immediately', 'hurry'], ' to avoid jail.'] },
  },
};
