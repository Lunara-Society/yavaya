import type { PapersWords } from './index';

export const papersEn: PapersWords = {
  page: {
    title: 'Photos to PDF, free, without uploading them', description: 'Take a photo of your papers: they are straightened, their shadows go, and they come out together in one clean PDF. Free, and the photos never leave your phone.',
    h1: 'Your papers in one PDF', lead: 'Take the photo, even if it comes out crooked and with a shadow. I find the paper, straighten it, clean it and put it all in one PDF.', before: 'A crooked sheet with a shadow on a table, and the same sheet straight and clean.',
    take: 'Take a photo', choose: 'Choose photos', more: 'Add another sheet', working: 'Looking for the paper…', pages: 'Your sheets', pageOf: 'Sheet {n} of {all}', fix: 'Correct', back: 'Move before', forward: 'Move after', remove: 'Remove',
    corners: 'The four corners of the paper', cornersHint: 'If one is not in its place, drag it with your finger.', corner: 'Corner {n}. Move it with the arrows.', whole: 'Use the whole photo', turn: 'Turn', isCard: 'It is an ID or a card', look: 'How you want it', done: 'Done',
    name: 'Name of the file', nameHint: 'id-and-receipt', size: 'Size', together: 'Both sides of the ID on one sheet', togetherHint: 'In their real size, as offices ask for them.',
    send: 'Send the PDF', save: 'Save the PDF', saved: 'Saved on your phone: {n}, {size}.', making: 'Making sheet {n} of {all}…', weighs: '{n} sheets', clear: 'Start again',
    private: 'The photos never leave your phone: the PDF is made right here. If you close this page, they are lost.', official: 'It is a plain copy. If they ask for a certified one, ask them who can make it.',
  },
  looks: { clean: { button: 'Clean', hint: 'White paper, with its colours' }, ink: { button: 'Ink only', hint: 'Black on white, to print' }, photo: { button: 'As in the photo', hint: 'For IDs and papers with a photo' } },
  sizes: { good: { button: 'Easy to read', hint: 'To print or hand in' }, light: { button: 'Light', hint: 'For forms that refuse heavy files' } },
  trouble: { photo: 'I could not open that photo. Try another.', full: 'Each PDF has room for {n} sheets.', failed: 'I could not make the PDF. Remove a sheet and try again.' },
  chat: { line: 'We can do that right now, for free: you take a photo of each paper, I straighten and clean it, and it all comes out in one PDF.', how: 'If it is an ID, both sides come out on one sheet. The photos never leave your phone.', button: 'Turn my photos into a PDF' },
};
