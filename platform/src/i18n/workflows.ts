import type { Locale } from '@/i18n/config';

const es = {
  title: 'Roxi · Taller de trabajo', lead: 'Prepara, comprueba y descarga. Tú decides qué compartes.',
  business: 'Informe de mi negocio', businessLead: 'Descarga los totales reales de tu libreta por moneda, sin mezclar monedas ni confundir efectivo con utilidad.',
  account: 'Inicia sesión para consultar tu propia libreta.', unavailable: 'La libreta no está disponible ahora.', openLedger: 'Abrir mi libreta', report: 'Descargar CSV', period: 'Período', day: 'Hoy', week: 'Esta semana', month: 'Este mes', empty: 'No hay movimientos en este período.',
  document: 'Crear documento profesional', documentLead: 'Completa los datos reales para preparar una carta, propuesta o informe en un archivo editable.', docType: 'Tipo', letter: 'Carta', proposal: 'Propuesta', summary: 'Informe', heading: 'Título', author: 'De / empresa', recipient: 'Para', date: 'Fecha', body: 'Contenido', downloadDoc: 'Descargar RTF editable', preview: 'Vista previa', required: 'Completa todos los datos obligatorios.',
  media: 'Crear pieza gráfica', mediaLead: 'Tu foto y tu texto se convierten en una tarjeta cuadrada de 1080 × 1080 píxeles, sin subir archivos.', photo: 'Foto (opcional)', headline: 'Titular', subtitle: 'Detalle', contact: 'Contacto o llamada a la acción', generate: 'Crear vista previa', downloadImage: 'Descargar PNG', photoError: 'No se pudo abrir la foto. Usa JPEG, PNG o WebP de hasta 10 MB.', mediaHelp: 'La imagen se procesa en tu navegador. Comprueba los datos antes de publicarla.', generateError: 'No se pudo crear la imagen. Revisa los datos.',
  cash: 'Diferencia de efectivo', costCoverage: 'Ventas con costo conocido', bookedSales: 'Ventas registradas', reviewCash: 'Las salidas registradas superan las entradas de ventas hoy; revisa los movimientos antes de decidir.', reviewCosts: 'Faltan costos de algunas ventas; la utilidad completa todavía no se puede estimar.', reportTitle: 'Informe de negocio', range: 'Período', columns: ['Moneda','Ventas','Cantidad de ventas','Ventas con costo conocido','Costo conocido','Utilidad bruta estimada sobre ventas con costo conocido','Compras de inventario','Otros gastos','Diferencia de efectivo (no es utilidad)','Me deben al cierre','Debo al cierre'],
  commands: { business: 'Descargar informe de negocio', document: 'Crear documento profesional', media: 'Crear pieza gráfica' },
  replies: { business: 'Puedo preparar el CSV con los datos de tu libreta. Elige el período en el taller.', document: 'Puedo preparar un documento editable con tus datos. Abre el taller y completa los campos.', media: 'Puedo convertir tu foto y texto en una tarjeta PNG. Abre el taller para revisarla y descargarla.' },
  ready: 'Archivo listo para descargar.', reset: 'Limpiar formulario', quoteNote: 'Borrador. Revisa las condiciones antes de enviarlo.', private: 'No se publica ni se envía nada automáticamente.'
};
type Words = typeof es;
const en: Words = {
  title: 'Roxi · Workbench', lead: 'Prepare, review and download. You decide what to share.',
  business: 'My business report', businessLead: 'Download actual ledger totals by currency, without mixing currencies or mistaking cash flow for profit.',
  account: 'Sign in to view your own ledger.', unavailable: 'The ledger is currently unavailable.', openLedger: 'Open my ledger', report: 'Download CSV', period: 'Period', day: 'Today', week: 'This week', month: 'This month', empty: 'There are no entries for this period.',
  document: 'Create a professional document', documentLead: 'Enter real details to prepare an editable letter, proposal or report.', docType: 'Type', letter: 'Letter', proposal: 'Proposal', summary: 'Report', heading: 'Title', author: 'From / company', recipient: 'To', date: 'Date', body: 'Content', downloadDoc: 'Download editable RTF', preview: 'Preview', required: 'Complete all required fields.',
  media: 'Create a graphic', mediaLead: 'Turn your photo and text into a square 1080 × 1080 card without uploading files.', photo: 'Photo (optional)', headline: 'Headline', subtitle: 'Details', contact: 'Contact or call to action', generate: 'Create preview', downloadImage: 'Download PNG', photoError: 'Could not open the photo. Use JPEG, PNG or WebP up to 10 MB.', mediaHelp: 'Your browser processes the image. Check the details before publishing.', generateError: 'Could not create the image. Check the details.',
  cash: 'Cash difference', costCoverage: 'Sales with known cost', bookedSales: 'Recorded sales', reviewCash: 'Recorded outgoings exceed sales income today; review the entries before deciding.', reviewCosts: 'Some sales have no recorded cost; full profit cannot yet be estimated.', reportTitle: 'Business report', range: 'Period', columns: ['Currency','Sales','Sales count','Sales with known cost','Known cost','Estimated gross profit on sales with known cost','Inventory purchases','Other expenses','Cash difference (not profit)','Owed to me at closing','I owe at closing'],
  commands: { business: 'Download business report', document: 'Create a professional document', media: 'Create a graphic' },
  replies: { business: 'I can prepare a CSV from your ledger data. Choose a period in the workbench.', document: 'I can prepare an editable document with your details. Open the workbench and fill in the fields.', media: 'I can turn your photo and text into a PNG card. Open the workbench to review and download it.' },
  ready: 'File ready to download.', reset: 'Clear form', quoteNote: 'Draft. Review the terms before sending.', private: 'Nothing is published or sent automatically.'
};
export const workflowWords = (locale: Locale): Words => locale === 'en' ? en : es;
export type WorkflowWords = Words;
export type Workflow = keyof Words['commands'];
export function workflowCommand(text: string): Workflow | null {
  const clean = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[.!?¿¡]+$/g, '');
  return (Object.keys(es.commands) as Workflow[]).find(key => [es.commands[key], en.commands[key]].some(value => clean(value) === clean(text))) ?? null;
}
