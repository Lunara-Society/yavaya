import type { PayCountry } from './pay';

/**
 * What a paper costs, who to complain to, and who can cross which border, by
 * country. Every figure was read on `READ` in the pages listed beside it
 * (docs/roxi/GUIDES.md says how to read them again). Prices change: each
 * answer carries the day it was read and the page to check. What could not be
 * confirmed is missing here on purpose, and said as "not confirmed".
 */
export const READ = '2026-12-24';

export const PAPERS = ['id', 'birth', 'passport', 'record'] as const;
export type Paper = (typeof PAPERS)[number];
/** The countries whose papers were read. Mexico and Belize were not. */
export const PAPER_COUNTRIES = ['ni', 'gt', 'sv', 'hn', 'cr', 'pa'] as const;
export type PaperCountry = (typeof PAPER_COUNTRIES)[number];
export const isPaperCountry = (value: unknown): value is PaperCountry => (PAPER_COUNTRIES as readonly unknown[]).includes(value);

/** What each price is for; its words are in src/i18n/guides. */
export type PriceKey =
  | 'first' | 'renewal' | 'replacement' | 'replacement_online' | 'over60' | 'from_us' | 'at_consulate' | 'juvenile'
  | 'certificate' | 'literal' | 'online'
  | 'adult' | 'under16' | 'retired' | 'years5' | 'years10' | 'express24' | 'express48' | 'express72' | 'emergency'
  | 'court' | 'police' | 'digital' | 'stamps';
export type Price = { key: PriceKey; amount: number; currency: string };
export type PaperFact = { prices: readonly Price[]; /** Where it is asked for, on the web. */ web?: string; sources: readonly string[] };

const nio = (key: PriceKey, amount: number): Price => ({ key, amount, currency: 'NIO' });
const usd = (key: PriceKey, amount: number): Price => ({ key, amount, currency: 'USD' });
const gtq = (key: PriceKey, amount: number): Price => ({ key, amount, currency: 'GTQ' });
const hnl = (key: PriceKey, amount: number): Price => ({ key, amount, currency: 'HNL' });
const crc = (key: PriceKey, amount: number): Price => ({ key, amount, currency: 'CRC' });

export const PAPER_FACTS: Record<PaperCountry, Record<Paper, PaperFact>> = {
  ni: {
    id: {
      prices: [nio('first', 0), nio('renewal', 300), nio('replacement', 300)],
      sources: ['https://radiolaprimerisima.com/2026/02/23/no-es-obligatorio-hacer-cambio-de-nuevo-formato-de-cedula', 'https://laprensani.com/2026/02/19/nacionales/3632580-cse-emite-nuevo-formato-de-cedula-de-identidad-que-pasara-con-el-anterior'],
    },
    birth: { prices: [nio('certificate', 120), nio('literal', 300)], sources: ['https://migrantusa.com/es/consulados/tramites-por-pais/nicaragua/certificado-de-nacimiento'] },
    passport: { prices: [usd('adult', 21.56), usd('under16', 10.77), usd('retired', 10.77), usd('express24', 8.62), usd('express48', 7.18), usd('express72', 5.74)], sources: ['https://leybook.com/doc/24865/pdf'] },
    record: { prices: [nio('police', 80)], sources: ['https://laprensani.com/2026/07/14/nacionales/3734980-como-solicitar-record-de-policia-nicaragua'] },
  },
  gt: {
    id: { prices: [gtq('first', 100), gtq('replacement', 100), gtq('replacement_online', 119), gtq('over60', 0)], web: 'https://eportal.renap.gob.gt', sources: ['https://www.renap.gob.gt/servicios/requisitos-para-solicitud-de-dpi', 'https://www.renap.gob.gt/noticias/reposicion-del-dpi-por-perdida-o-robo'] },
    birth: { prices: [gtq('certificate', 15)], web: 'https://eportal.renap.gob.gt', sources: ['https://www.renap.gob.gt/servicios/requisitos-para-solicitud-de-dpi'] },
    passport: { prices: [usd('years5', 50), usd('years10', 85)], web: 'https://pasaportes.igm.gob.gt', sources: ['https://pasaportes.igm.gob.gt/index.php/requisitos/requisitos-mayores-de-edad'] },
    record: { prices: [gtq('court', 30), gtq('police', 30)], web: 'https://portal.oj.gob.gt', sources: ['https://lahora.gt/nacionales/hloarca/2026/01/17/los-pasos-para-tramitar-la-carencia-de-antecedentes-penales-y-policiales', 'https://publinews.gt/noticias/2026/01/09/como-tramitar-tus-antecedentes-policiales-y-penales-en-linea'] },
  },
  sv: {
    id: { prices: [usd('renewal', 10.31), usd('replacement', 10.31), usd('from_us', 55), usd('at_consulate', 35)], web: 'https://dui.sv', sources: ['https://diario1.com/nacionales/2026/07/dui-en-linea-lo-que-necesitas-saber-para-reponer-o-renovar-tu-documento', 'https://dui.sv/exterior/'] },
    birth: { prices: [usd('certificate', 5), usd('at_consulate', 35)], web: 'https://simple.sv', sources: ['https://documentos.me/sv/guias/tarifario', 'https://guiaconsularsv.com/tramites/partida-de-nacimiento'] },
    passport: { prices: [usd('adult', 25), usd('at_consulate', 60)], sources: ['https://documentos.me/sv/guias/tarifario'] },
    record: { prices: [usd('court', 3)], web: 'https://simple.sv', sources: ['https://documentos.me/sv/guias/tarifario'] },
  },
  hn: {
    id: { prices: [hnl('first', 0), hnl('renewal', 0), hnl('replacement', 200)], sources: ['https://tramiteshonduras.hn/identidad-registro-civil/partida-nacimiento-honduras'] },
    birth: { prices: [hnl('literal', 200)], sources: ['https://tramiteshonduras.hn/identidad-registro-civil/partida-nacimiento-honduras'] },
    passport: { prices: [usd('years5', 35), usd('years10', 50), usd('emergency', 20)], sources: ['https://tramiteshonduras.hn/migracion-pasaporte/reponer-pasaporte-hondureno'] },
    record: { prices: [hnl('court', 200), hnl('police', 200)], sources: ['https://lapulpehn.com/antecedentes-penales', 'https://lapulpehn.com/antecedentes-policiales/'] },
  },
  cr: {
    id: { prices: [usd('replacement', 11.92)], web: 'https://www.tse.go.cr', sources: ['https://tse.go.cr/pdf/requisitosytramites/Lineamientos_Gestion_de_pago_por_reposicion_de_cedulas.pdf'] },
    birth: { prices: [crc('literal', 0)], web: 'https://www.tse.go.cr', sources: ['https://tse.go.cr/pdf/requisitosytramites/Expedicion-de-certificaciones-literales.pdf'] },
    passport: { prices: [usd('adult', 75), crc('stamps', 250)], web: 'https://migracion.go.cr', sources: ['https://migracion.go.cr/pasaportes-permisos-de-salida'] },
    record: { prices: [crc('digital', 0)], web: 'https://pj.poder-judicial.go.cr', sources: ['https://panoramadigital.co.cr/necesita-solicitar-su-hoja-de-delincuencia'] },
  },
  pa: {
    id: { prices: [usd('replacement', 35), usd('juvenile', 4)], web: 'https://tribunal-electoral.com/citas/', sources: ['https://tribunal-electoral.com/cedula-perdida'] },
    birth: { prices: [usd('certificate', 5)], sources: ['https://tribunal-electoral.com/certificado-nacimiento'] },
    passport: { prices: [usd('adult', 100), usd('retired', 50)], sources: ['https://radarpanama.com/pasaporte-panameno-requisitos-cita-y-costo'] },
    record: { prices: [], sources: [] },
  },
};

/** Where a buyer complains. No telephone was confirmed for Nicaragua and Mexico, and none is made up. */
export type ComplaintLine = { office: string; phone?: string; whatsapp?: { number: string; link: string }; web?: string; source: string };
export const CONSUMER_LINES: Partial<Record<PayCountry, ComplaintLine>> = {
  ni: { office: 'DIPRODEC (MIFIC)', source: 'https://leyesdenicaragua.com/codigos/consumidor/articulo-88' },
  gt: { office: 'DIACO', phone: '1544', web: 'https://diaco.gob.gt', source: 'https://agn.gt/diaco-vigila-ofertas-y-alerta-sobre-estafas-de-fin-de-ano' },
  sv: { office: 'Defensoría del Consumidor', phone: '910', whatsapp: { number: '7844-1482', link: 'https://wa.me/50378441482' }, web: 'https://enlinea.defensoria.gob.sv', source: 'https://defensoria.gob.sv/recientes/la-defensoria-del-consumidor-lanza-el-plan-defensoria-navidena-para-proteger-a-los-consumidores-en-el-salvador' },
  hn: { office: 'Dirección General de Protección al Consumidor', phone: '115', whatsapp: { number: '8863-1086', link: 'https://wa.me/50488631086' }, source: 'https://tramiteshonduras.hn/consumidor-reclamos/dpc-honduras' },
  cr: { office: 'MEIC', phone: '800-266-7866', web: 'https://www.meic.go.cr', source: 'https://teletica.com/nacional/comercios-no-pueden-exigir-empaques-originales-para-aplicar-garantias-recuerda-el-meic_423526' },
  // Its WhatsApp was impersonated in March 2026, so the page is given and not the number.
  pa: { office: 'ACODECO', web: 'https://acodeco.gob.pa', source: 'https://acodeco.gob.pa/inicio/noticias-panama-141' },
};

/** Countries whose people cross each other's borders by land with a national identity card (the CA-4). */
export const CA4 = ['gt', 'hn', 'sv', 'ni'] as const;
export const TRAVEL_SOURCES = ['https://tramiteshonduras.hn/turismo-deportes-cultura/ca-4-honduras', 'https://canal6.com.ni/migracion-informa-requisitos-para-la-visa-de-salida-de-menores-nicaraguenses', 'https://kolayseyahat.net/es/nicaragua-para-costa-rica-visa'] as const;
/** What a Nicaraguan pays for a visa to Costa Rica as a tourist, with the appointment. */
export const NI_TO_CR_VISA = [usd('adult', 30), usd('certificate', 7.3)] as const;

export const STORM_SOURCES = ['https://conred.gob.gt/recomendaciones-ante-crecidas-de-rios-y-emergencias-generadas-por-lluvias', 'https://www.gob.mx/inpi/articulos/sabes-que-hacer-antes-durante-y-despues-de-una-lluvia-intensa-o-inundacion'] as const;
export const SCAM_SOURCES = ['https://agn.gt/pnc-fortalece-acciones-de-prevencion-ante-alertas-por-estafas-digitales/', 'https://consumidor.ftc.gov/articulos/como-evitar-una-estafa', 'https://faq.whatsapp.com/1131652977717250', 'https://tramiteshonduras.hn/consumidor-reclamos/estafas-comunes-honduras', 'https://diario.elmundo.sv/nacionales/te-piden-prestado-dinero-por-whatsapp-cuidado-puede-ser-una-estafa', 'https://radarpanama.com/estafas-por-whatsapp-yappy-y-compras-en-linea-panama'] as const;

/**
 * Who to call in an emergency. The app has the same list with its sources
 * (app-next/src/salud/emergencyNumbers.ts); tests/unit/roxi-guides.test.ts
 * fails if the two ever differ.
 */
export const EMERGENCY: Record<string, { ambulance: string; police: string; fire: string }> = {
  ni: { ambulance: '102', police: '118', fire: '115' },
  gt: { ambulance: '122', police: '110', fire: '122' },
  sv: { ambulance: '132', police: '911', fire: '913' },
  hn: { ambulance: '911', police: '911', fire: '911' },
  cr: { ambulance: '911', police: '911', fire: '911' },
  pa: { ambulance: '911', police: '104', fire: '103' },
  bz: { ambulance: '911', police: '911', fire: '911' },
  mx: { ambulance: '911', police: '911', fire: '911' },
  us: { ambulance: '911', police: '911', fire: '911' },
  es: { ambulance: '112', police: '112', fire: '112' },
};
