import type { GreetingWords } from './index';

export const greetingEn: GreetingWords = {
  occasions: {
    birthday: {
      button: 'Birthday', rows: [{ text: 'Happy', size: 'small' }, { text: 'birthday', size: 'small' }], who: 'Whose birthday is it?', example: 'María', file: 'happy-birthday',
      messages: ['May this year bring you all the good that you give.', 'I love you. Spend the day just as you like it.', 'May God give you health and many more years.', 'Today we celebrate that you were born.'],
    },
    newyear: {
      button: 'New Year', rows: [{ text: 'Happy', size: 'small' }, { text: '{year}', size: 'large' }], who: 'For whom? A person or a family', example: 'López family', file: 'happy-new-year',
      messages: ['Health, work and a full table.', 'May this year find us together.', 'May God bless your home this year.', 'Thank you for all we lived. Here’s to more.'],
    },
    congrats: {
      button: 'Congratulations', rows: [{ text: 'Congrats', size: 'small' }], who: 'Who are you congratulating?', example: 'Carlos', file: 'congratulations',
      messages: ['You earned it. What a joy to see you get there.', 'So proud. This is only the beginning.', 'The news made me so happy.', 'May everything good that follows come soon.'],
    },
  },
  from: 'From {name}', made: 'Made free with Roxi · yavaya.lat/felicita',
  page: {
    title: 'Roxi sends your wishes: a video with their name', description: 'Write a name and send on WhatsApp a video with it cut out of papel picado, with marimba and your own voice. For birthdays, New Year and good news. Free, without an account.',
    h1: 'A video with their name', lead: 'Write what they are called and send it on WhatsApp. Free, without an account.',
    occasion: 'What are you celebrating?', message: 'What do you want to tell them?', own: 'In my own words', ownHint: 'Write it here', from: 'Who is it from?', fromExample: 'Rosa and the kids',
    more: 'Add more, if you like', voice: 'Your voice', voiceHint: 'Up to {n} seconds. The marimba goes down while you speak.', record: 'Record', recording: 'Listening: {n} s', stop: 'I’m done', again: 'Record again', remove: 'Remove', voiceReady: 'Your voice is ready: {n} seconds.',
    photo: 'A photo', photoHint: 'It hangs from the string, under the name.', choose: 'Choose a photo', make: 'Make the video', making: 'Making the video: {n}%', stay: 'It is made on your telephone. Do not close this page.', cancel: 'Stop', ready: 'It is ready. Send it.',
    send: 'Send on WhatsApp', save: 'Save the video', link: 'Send only the link', linkHint: 'It uses less data. It looks and sounds the same, but without your voice or the photo, and with one of the messages on the list.', copied: 'Link copied. Paste it in the chat.', another: 'Make another', hear: 'Watch it with music', hush: 'Stop',
    private: 'The photo, your voice and the video stay on your telephone. Yavaya does not receive them.', seen: 'A street at dawn with papel picado. It reads: {text}',
  },
  trouble: { name: 'Write a name first, with letters.', microphone: 'I could not use the microphone. Allow it in your browser and try again.', silence: 'Nothing was heard. Come closer to the telephone and try again.', photo: 'I could not open that photo. Try another one.', cannot: 'This browser cannot write videos. Send the link: it looks and sounds the same.', failed: 'The video was not finished. Try again, or send the link.' },
  open: { title: '{name}, this is for you', plain: 'This is for you', lead: 'From {name}. Turn up the volume.', button: 'Open', again: 'Watch it again', mine: 'Make one for somebody' },
  sent: { birthday: 'Happy birthday, {name}!', newyear: 'Happy New Year, {name}!', congrats: 'Congratulations, {name}!' },
  chat: { ready: 'I can make a video with the name {name} cut out of papel picado, with marimba. You can add your voice and a photo, and send it on WhatsApp.', plain: 'I can make a video with their name cut out of papel picado, with marimba. You can add your voice and a photo, and send it on WhatsApp.', button: 'Make the video', today: (name) => (name ? `Make a video for ${name}` : 'Make them a video') },
};
