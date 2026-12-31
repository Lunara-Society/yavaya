import { plain } from '../guides/listen';
import { firstOf, words } from './text';

/** "¿Cómo paso unas fotos a PDF?", "quiero escanear mi cédula", "me piden los papeles en un solo archivo" (docs/roxi/PAPERS.md). */
const SCAN = ['escanear', 'escaneo', 'escanearlo', 'escanearla', 'escanearlos', 'escaneado', 'escaneada', 'escaneados', 'escaner', 'scan', 'scanner', 'digitalizar'];
const PAPER = ['foto', 'fotos', 'fotografia', 'fotografias', 'imagen', 'imagenes', 'papel', 'papeles', 'documento', 'documentos', 'hoja', 'hojas', 'pagina', 'paginas', 'cedula', 'dpi', 'dui', 'dni', 'pasaporte', 'recibo', 'recibos', 'factura', 'facturas', 'titulo', 'titulos', 'diploma', 'diplomas', 'constancia', 'constancias', 'contrato', 'certificado', 'certificados', 'partida', 'licencia', 'photo', 'photos', 'picture', 'pictures', 'paper', 'papers', 'document', 'documents', 'id'];
const MAKES = ['pasar', 'paso', 'pasarlo', 'pasarlos', 'pasarla', 'pasarlas', 'convertir', 'convierto', 'convertirlo', 'convertirlas', 'convertirlos', 'juntar', 'junto', 'juntarlos', 'juntarlas', 'unir', 'uno', 'unirlos', 'hacer', 'hago', 'hacerlo', 'poner', 'pongo', 'meter', 'sacar', 'mandar', 'mando', 'enviar', 'envio', 'subir', 'subo', 'necesito', 'quiero', 'piden', 'pide', 'pidieron', 'turn', 'convert', 'make', 'put', 'merge', 'join', 'need', 'want', 'como'];
const ONE_FILE = ['un solo archivo', 'un mismo archivo', 'en un archivo', 'solo archivo', 'un solo documento', 'un solo pdf', 'one file', 'a single file'];
/** What is already a PDF, and what she writes herself, is another thing. */
const NOT_IT = ['necesito el pdf', 'quiero el pdf', 'dame el pdf', 'busco el pdf', 'bajar', 'bajo', 'abrir', 'abro', 'firmar', 'firmo', 'editar', 'edito', 'leer', 'traducir', 'traduce', 'pdf a word', 'word a pdf', 'excel a pdf', 'contrasena', 'imprimir un pdf', 'imprimo un pdf', 'descargar', 'descargo', 'vendo', 'escaner de', 'comprar un escaner', 'qr', 'open', 'sign', 'edit', 'recordame', 'recuerdame', 'libro', 'libros', 'reducir', 'comprimir'];

export function papersIn(text: string): boolean {
  const said = words(text).map((word) => plain(word));
  const has = (phrases: readonly string[]) => firstOf(said, phrases) !== null;
  if (has(NOT_IT)) return false;
  if (has(SCAN)) return has(PAPER) || said.includes('pdf') || (said.length <= 5 && has(['como', 'quiero', 'necesito', 'puedo', 'how', 'i']));
  if (said.includes('pdf')) return has(PAPER) ? has(MAKES) || said.length <= 4 : false;
  return has(ONE_FILE) && has(PAPER) && has(MAKES);
}
