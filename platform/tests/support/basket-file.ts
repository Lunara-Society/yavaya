import { deflateRawSync } from 'node:zlib';

/** A zip like those of Excel, made here: nobody's file is kept in the project. */
export function zip(files: Record<string, string>): Buffer {
  const [parts, index]: [Buffer[], Buffer[]] = [[], []];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const [body, title] = [deflateRawSync(Buffer.from(text)), Buffer.from(name)];
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(body.length, 18); local.writeUInt16LE(title.length, 26);
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(body.length, 20); entry.writeUInt16LE(title.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(local, title, body); index.push(entry, title); at += 30 + title.length + body.length;
  }
  const central = Buffer.concat(index);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, central, end]);
}
export type Line = [name: string, unit: string, price: number, whole?: number];
const NOVEMBER_2026 = 46_327;
export function basketFile(lines: readonly Line[], serial = NOVEMBER_2026): Buffer {
  const texts = [...new Set(lines.flatMap(([name, unit]) => [name, unit]))];
  const cell = (at: string, value: string | number) => (typeof value === 'string' ? `<c r="${at}" s="1" t="s"><v>${texts.indexOf(value)}</v></c>` : `<c r="${at}" s="4"><v>${value}</v></c>`);
  const rows = lines.map(([name, unit, price, whole], i) => `<row r="${i + 7}">${cell(`B${i + 7}`, name)}${unit ? cell(`C${i + 7}`, unit) : ''}${price ? cell(`E${i + 7}`, price) : `<c r="E${i + 7}" s="4"/>`}${whole ? `<c r="F${i + 7}"><f>D7*E7</f><v>${whole}</v></c>` : ''}</row>`);
  return zip({ 'xl/sharedStrings.xml': `<sst>${texts.map((text) => `<si><t xml:space="preserve">${text.replace('&', '&amp;')}</t></si>`).join('')}</sst>`, 'xl/worksheets/sheet1.xml': `<worksheet><sheetData><row r="4"><c r="E4" s="2"><v>${serial}</v></c></row>${rows.join('')}</sheetData></worksheet>` });
}
export const BASKET: readonly Line[] = [
  ['Arroz ', 'Libra', 22.13], ['Frijol ', 'Libra', 33.22], ['Azúcar ', 'Libra', 16.41], ['Aceite ', 'Litro', 65.77], ['Posta de res', 'Libra', 164.89], ['Posta de cerdo', 'Libra', 93.03], ['Carne de aves', 'Libra', 65.75], ['Chuleta de pescado', 'Libra', 122.6],
  ['Leche ', 'Litro', 42.92], ['Huevos', 'Docena', 89.27], ['Queso seco', 'Libra', 114.03], ['Tortilla ', 'Libra', 30.23], ['Pinolillo', 'Libra', 48.47], ['Pastas alimenticias  ', 'Libra', 47.48], ['Pan ', 'Libra', 35.16], ['Tomate de cocinar', 'Libra', 26.62], ['Cebolla blanca', 'Libra', 54.28], ['Papas', 'Libra', 54.59],
  ['Jabón de lavar ropa', 'Unidad', 28.92], ['Gas butano ', ' 25 libras', 436], ['Alquiler', 'Valor (C$) mensual', 900], ['TOTAL CANASTA BÁSICA', '', 0, 21855.951440004468],
];
