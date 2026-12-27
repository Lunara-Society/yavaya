import type { PosterWords } from '.';

export const posterEn: PosterWords = {
  kinds: {
    sell: { button: 'Sell something', example: { title: 'Nacatamales', line: 'Freshly made, with pork or chicken', price: 80, rows: [], foot: 'Write to me on WhatsApp · I deliver' } },
    menu: { button: 'Price list', example: { title: 'Today’s kitchen', line: '', price: '', rows: [['Gallo pinto with egg', 60], ['Beef soup', 120], ['Vigorón', 90], ['Cocoa with milk', 35]], foot: 'From 11 to 3 · Across from the park' } },
    service: { button: 'Offer a service', example: { title: 'I fix washing machines', line: 'I come to your home and tell you the price before I begin.', price: '', rows: [], foot: 'Write to me on WhatsApp' } },
    notice: { button: 'Give notice', example: { title: 'Closed for today', line: 'We are back tomorrow at 8. Thank you for waiting.', price: '', rows: [], foot: '' } },
    event: { button: 'Invite people', example: { title: 'Fair on Sunday', line: 'Food, music and games for the children', price: 'Free entrance', rows: [], foot: 'At 4 in the afternoon · In front of the church' } },
  },
  shapes: {
    status: { button: 'WhatsApp status', hint: 'Tall, for statuses and stories.' },
    post: { button: 'Post', hint: 'For Facebook, Instagram and groups.' },
    page: { button: 'Sheet to print', hint: 'Letter size, as a PDF.' },
  },
  layouts: { arch: 'Doorway', full: 'Edge to edge', frame: 'With a frame', block: 'Big letters' },
  palettes: { mango: 'Mango', achiote: 'Achiote', selva: 'Forest', lago: 'Lake', jamaica: 'Hibiscus', noche: 'Night', masa: 'Masa', papel: 'Paper' },
  credit: 'Made with Roxi · yavaya.lat',
  page: {
    title: 'Roxi makes your picture', description: 'Write what you sell, add your photo and get a picture ready for WhatsApp, Facebook or printing. Free and without an account.',
    h1: 'Roxi makes your picture', lead: 'Write, add your photo if you like, and take it ready for WhatsApp, Facebook or the wall. Free and without an account.',
    kind: 'What is it for?', titleLabel: 'In big letters', line: 'Under it, smaller', price: 'Price', rows: 'Your list', rowsHint: 'One thing on each line, with its price at the end.', foot: 'How or where to find you',
    photo: 'Your photo', photoHint: 'Daylight and close up look best. Without a photo it looks good too.', choose: 'Add a photo', change: 'Change the photo', remove: 'Remove the photo', light: 'Make it brighter', move: 'Move the photo',
    layout: 'Design', palette: 'Colour', shape: 'Where will you put it?', ink: 'A light colour uses less ink.',
    send: 'Send', save: 'Save the picture', savePdf: 'Save as PDF', saved: 'Saved on your telephone.', creditLabel: 'Leave “Made with Roxi” at the foot',
    private: 'It is made on your telephone. Neither your photo nor what you write reaches Yavaya.', seen: 'How it looks: {text}',
  },
  trouble: { title: 'The main thing is missing: what goes in big letters.', photo: 'I could not open that photo. Try another one.', failed: 'I could not save it. Try again.' },
  chat: { ready: 'Your picture is almost ready, with “{title}” in big letters. Open it, add your photo if you like and choose the colour.', plain: 'I will make the picture. Write what goes in big letters, add your photo if you like, and it is ready for WhatsApp, Facebook or printing.', button: 'Make my picture' },
  door: 'Turn it into a picture',
};
