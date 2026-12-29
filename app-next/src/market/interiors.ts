import { showcases } from './showcase.ts';

// Each cut is the left part of an architectural engraving. The other side
// reflects it across the centre, leaving the product or the model unobstructed.
type Finish = { light: string; edge: string; stone: string; cut: string };
const finishes: Record<string, Finish> = {
  mercado: { light:'#FFE0A5', edge:'#E4AE58', stone:'#291C12',
    cut:'M8 150V44Q8 18 36 18T64 44V150 M19 150V50Q19 31 36 31T53 50V150 M0 61H73M0 66H73M0 145H81' },
  salud: { light:'#BCE9FF', edge:'#4DAAFF', stone:'#0C2747',
    cut:'M58 24H34V166H58M31 48H44M31 67H40M31 88H44M31 109H40M31 131H44M4 105H30L41 79L52 122L60 105H90' },
  yavayago: { light:'#FFDBAC', edge:'#FF9B44', stone:'#1C232C',
    cut:'M-3 138L27 108H67L83 92M-3 145L30 112H68L90 90M0 66H34L64 36H95M50 174L74 150H106L135 121M25 108a3 3 0 1 0 6 0a3 3 0 1 0-6 0' },
  aprender: { light:'#FFE8BF', edge:'#E5B975', stone:'#25222F',
    cut:'M10 154V51Q32 39 62 54V154M19 149V60L32 57V146M38 146V57H46V146M53 146L50 59L65 62L68 149ZM0 150H81M0 155H81M11 80L64 81M12 130H65' },
  trabajo: { light:'#DFECFF', edge:'#A1B6D5', stone:'#172635',
    cut:'M15 145V72L64 26V145M25 145V78L57 48V145M38 145V87L50 77V145M5 52H90M6 145H96M10 30L79 99M35 36V152' },
  santuario: { light:'#FFE4B6', edge:'#FFAB58', stone:'#2B1A10',
    cut:'M10 151V14H65V151M16 145V20H59V145M0 152H86M0 157H94M32 127V96H44V127ZM38 92Q26 86 40 70Q38 77 43 82Q47 88 38 92Z' },
  campo: { light:'#E1F3B6', edge:'#B6D775', stone:'#21321C',
    cut:'M16 149Q48 113 57 40M38 116Q17 108 18 84Q40 94 38 116M46 95Q70 89 75 65Q54 70 46 95M52 72Q37 64 36 40Q55 54 52 72M0 127Q51 125 92 164M0 136Q40 136 66 166M0 147Q25 149 43 166' },
  violeta: { light:'#E5D1FF', edge:'#BF90F4', stone:'#2A193D',
    cut:'M0 99Q36 38 71 26Q58 85 9 139ZM0 71Q43 98 57 160Q17 147 0 119M0 110Q34 85 59 47M8 100L48 150' },
  servicios: { light:'#B1EBED', edge:'#6DCAD4', stone:'#0D2931',
    cut:'M11 65L40 48L69 65V99L40 116L11 99ZM24 72L40 63L56 72V91L40 100L24 91ZM40 116V151M40 48V10' },
  movilidad: { light:'#FFD7BE', edge:'#FB8A66', stone:'#321A19',
    cut:'M0 149L87 60M0 135L78 55M23 154L94 69M32 129L48 111M59 99L77 80' },
  hogar: { light:'#FFE0C6', edge:'#E1A16C', stone:'#2D211E',
    cut:'M9 152V69L42 39L75 69V152M0 64L42 26L88 64M25 150V86H56V150M41 86V150M26 110H56' },
  negocios: { light:'#B0EADC', edge:'#77C7B3', stone:'#112D2F',
    cut:'M8 149H79M16 140V93H28V140M37 140V73H49V140M58 140V49H70V140M0 89L81 20' },
  barrio: { light:'#FFDD9B', edge:'#F4B55E', stone:'#302015',
    cut:'M0 157H87M35 157V83M25 82H45L51 54H19ZM12 52L35 34L58 52ZM35 33V22M0 111L21 95L32 105M43 112L64 89L82 103' },
  comunidad: { light:'#C4F3EC', edge:'#70D6BB', stone:'#15302E',
    cut:'M0 56Q47 56 47 104T85 152M0 152Q36 152 36 104T85 56M0 104H85M36 98A6 6 0 1 0 36 110A6 6 0 1 0 36 98' },
  animales: { light:'#FDE9BB', edge:'#DEB57B', stone:'#32281D',
    cut:'M12 117Q43 59 63 117Q67 129 42 122Q8 133 12 117M15 84a6 10 0 1 0 .1 0M37 68a7 11 0 1 0 .1 0M60 83a6 10 0 1 0 .1 0' },
  diaspora: { light:'#C4DCFF', edge:'#86ABEC', stone:'#13223D',
    cut:'M0 47Q73 75 73 147M0 66Q57 83 57 147M0 82Q39 91 39 147M7 137Q38 53 103 35M10 120L26 129L7 138Z' },
};
export function finishFor(key: string): Finish {
  return Object.hasOwn(finishes, key) ? finishes[key]! : finishes.mercado!;
}

export function districtSize(width:number, height:number, fontScale:number, lite:boolean) {
  const short = height < 650 || fontScale > 1.25;
  const frame = Math.min(width - 36, Math.round(height * (short ? .27 : .32)), 270);
  return Math.max(84, Math.min(lite ? 128 : 270, frame));
}

export function districtId(key:string) {
  return showcases.findIndex(s => s.key === key);
}
