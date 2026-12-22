import { useRef, useState, type RefObject } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { wrong } from '../hub/feel';
import { Choice, Gold, Note, Quiet, Room, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { sharePdf } from '../hub/paper';
import { sharePicture } from '../hub/picture';
import { qrPath } from '../hub/qrCode';
import { COUNTRIES } from '../salud/emergencyNumbers';
import { H } from '../words/hubs';
import { PET as W } from '../words/pets';
import { Paw } from './Medal';
import { hasHome, linkFor } from './petFacts';
import type { Animal } from './pets';
import { linesOf } from './posterPaper';
import { tagHtml } from './tagPaper';

/** The collar's tag: printed at the corner shop, folded in half and covered with tape. Whoever finds the animal points a camera at it. */
const SHEET = { width: 1040, height: 340 };
const SENT = 2;
const HALF = SHEET.width / 2;
const CODE = 236;
/** So many fit on a line beside the code. */
const LETTERS = 16;
const PAPER_EDGE = 36;
const NEARBY = COUNTRIES.filter(({ code }) => hasHome(code)).map(({ code, name }) => ({ value: code, label: name }));

function TagDrawing({ animal, link, width, drawing }: { animal: Animal; link: string; width: number; drawing: RefObject<Svg | null> }) {
  const said = animal.name.trim().toUpperCase();
  const phone = animal.phone.trim();
  const { size, path } = qrPath(link);
  return (
    <Svg ref={drawing} width={width} height={(width * SHEET.height) / SHEET.width} viewBox={`0 0 ${SHEET.width} ${SHEET.height}`}>
      <Rect width={SHEET.width} height={SHEET.height} fill="#F7F2E6" />
      <Rect x={10} y={10} width={SHEET.width - 20} height={SHEET.height - 20} rx={34} fill="#FFFFFF" stroke="#15110A" strokeWidth={2} strokeDasharray="12 10" />
      <Line x1={HALF} y1={14} x2={HALF} y2={SHEET.height - 14} stroke="#8A8070" strokeWidth={2} strokeDasharray="3 9" />
      <Paw x={HALF / 2} y={96} size={0.9} fill="#15110A" />
      <SvgText x={HALF / 2} y={190} fontFamily="sans-serif" fontSize={30} fill="#15110A" textAnchor="middle">{W.tagFront}</SvgText>
      <SvgText x={HALF / 2} y={274} fontFamily="serif" fontWeight="bold" fontSize={Math.min(84, 430 / Math.max(1, said.length * 0.76))} fill="#15110A" textAnchor="middle">{said}</SvgText>
      <G x={HALF + 34} y={(SHEET.height - CODE) / 2} scale={CODE / size}><Path d={path} fill="#15110A" /></G>
      {linesOf(W.tagBack, LETTERS, 3).map((line, i) => <SvgText key={line} x={HALF + 288} y={108 + i * 32} fontFamily="sans-serif" fontSize={25} fill="#15110A">{line}</SvgText>)}
      <SvgText x={HALF + 288} y={246} fontFamily="sans-serif" fontWeight="bold" fontSize={Math.min(44, 200 / Math.max(1, phone.length * 0.58))} fill="#15110A">{phone}</SvgText>
    </Svg>
  );
}

export function PetTag({ animal, country, onCountry, onBack }: { animal: Animal; country: string | null; onCountry: (code: string) => void; onBack: () => void }) {
  const { width } = useWindowDimensions();
  const drawing = useRef<Svg | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const link = linkFor(animal.phone, country);
  const send = async (work: () => Promise<boolean>) => {
    if (!animal.phone.trim()) { wrong(); return setProblem(W.tagNeeds); }
    setBusy(true);
    const worked = await work();
    setBusy(false);
    return setProblem(worked ? null : H.failed);
  };
  const title = W.tagSheet(animal.name);
  const wide = Math.min(width - PAPER_EDGE, 560);
  return (
    <Room title={W.tagTitle(animal.name)} line={W.tagLine} onBack={onBack} footer={<Gold label={W.tagPrint} icon="page" busy={busy} onPress={() => void send(() => sharePdf(tagHtml({ name: animal.name, phone: animal.phone, link }, W), title))} />}
      stage={<View style={styles.paper}><TagDrawing animal={animal} link={link} width={wide} drawing={drawing} /></View>}>
      {link.startsWith('tel:') ? <Choice label={W.tagCountry} options={NEARBY} value={country} onChange={onCountry} /> : null}
      {animal.phone.trim() ? null : <Note tone="warn">{W.tagNeeds}</Note>}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {W.tagHow.map((step, i) => <View key={step} style={styles.step}><Text style={[words.heading, styles.count]}>{i + 1}</Text><Text style={[words.body, kit.grow]}>{step}</Text></View>)}
      <Note>{W.tagTry}</Note>
      <Quiet label={W.tagSend} icon="share" disabled={busy} onPress={() => void send(() => sharePicture(drawing, 'placa', title, SHEET.width * SENT, SHEET.height * SENT))} />
    </Room>
  );
}

const styles = StyleSheet.create({
  paper: { alignSelf: 'center', borderRadius: 6, overflow: 'hidden', boxShadow: '0 22px 34px rgba(0,0,0,0.6)', marginVertical: 8 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'baseline' },
  count: { color: ink.gold, width: 18 },
});
