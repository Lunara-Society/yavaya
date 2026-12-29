import { hasMedical } from '../hub/medical.ts';
import { AID_CUES } from './aid.ts';
import type { Lookup } from './lookup';

/** "¿Qué necesitás?": what is said, and how people say what they need. The rules that read it are in src/ask/askFacts.ts. */
export const ASK = {
  title: '¿Qué necesitás?',
  line: 'Escribilo con tus palabras, o tocá el micrófono y decilo.',
  lineWritten: 'Contámelo con tus palabras, o dictalo con el micrófono de tu teclado.',
  hear: 'Escuchar',
  ownWritten: 'Lo que escribís no sale de tu teléfono y funciona sin internet.',
  own: 'Lo que escribís no sale de tu teléfono y funciona sin internet. Tu voz la pasa a letras el servicio de voz de tu teléfono.',
  placeholder: 'Escribí aquí',
  go: 'Ir',
  clear: 'Borrar',
  compass: (district: string) => `Una brújula de oro. Señala: ${district}`,
  examplesTitle: 'Por ejemplo',
  examples: [
    { said: 'Busco una moto', district: 'mercado' },
    { said: 'Vendo mi bici', district: 'mercado' },
    { said: 'Busco trabajo', district: 'trabajo' },
    { said: 'Busco electricista', district: 'servicios' },
    { said: 'Enviar un paquete', district: 'yavayago' },
    { said: 'Busco un cuarto', district: 'hogar' },
    { said: 'Hacer mi CV', district: 'trabajo' },
    { said: '¿Cuánto me deben?', district: 'mercado' },
  ],
  none: 'Eso no lo entendí. Probá con otras palabras, o buscalo así:',
  search: (what: string) => `Buscar «${what}»`,
  searchLine: 'En lo que la gente vende hoy en el Mercadito',
  sell: (what: string) => `Vender: ${what}`,
  sellLine: (price: string) => (price ? `Con el precio puesto: ${price}. Solo falta la foto` : 'Con el nombre ya escrito'),
  marked: (part: string) => `Ya queda marcado: ${part.toLowerCase()}`,
  boardOf: { hogar: 'Casas, cuartos y quien ayude en casa', aprender: 'Clases y maestros cerca de vos', movilidad: 'Quién va para allá', campo: 'Quién compra y quién vende cosecha', barrio: 'Lo que cuentan tus vecinos' } as Lookup,
  roomOf: { animales: 'Animales', yavayago: 'YavayaGo', servicios: 'Servicios', trabajo: 'Trabajo', comunidad: 'Comunidad' } as Lookup,
  call: (number: string) => `Llamar al ${number}`,
  meanwhile: 'Qué hacer ya',
  aidLine: 'Paso a paso y en voz alta, mientras llega la ayuda',
  vitalsLine: (what: string) => `Ya con lo que dijiste: ${what}`,
  // Said to somebody in danger: short, and first what to do.
  danger: { ambulance: 'Si es grave, llamá ya. No esperés.', police: 'Si hay peligro, llamá ya desde un lugar seguro.', fire: 'Salí primero y llamá desde afuera.', hurt: 'No es tu culpa y no estás sola. Aquí te pueden ayudar.', alone: 'Lo que sentís importa. Hablá con alguien ahora mismo, y quedate cerca de una persona de confianza.' } as Lookup,
  same: (many: string, value: string) => `${many} = ${value}`,
  also: (values: string[]) => `También: ${values.join(', ')}`,
  percent: (part: string, whole: string) => `El ${part} % de ${whole}`,
  less: (part: string, whole: string) => `${whole} menos el ${part} %`,
  more: (part: string, whole: string) => `${whole} más el ${part} %`,
  wall: (wide: string, high: string) => `Pared de ${wide} por ${high} metros, con 5 % por lo que se quiebra`,
  room: (wide: string, long: string) => `Cuarto de ${wide} por ${long} metros, sin contar puerta y dos ventanas`,
  blocks: (count: string) => `${count} bloques`,
  bags: (count: number) => `${count} ${count === 1 ? 'bolsa' : 'bolsas'} de cemento`,
  sunrise: 'Hoy amanece',
  sunset: 'Hoy anochece',
  seenFrom: (town: string) => `Visto desde ${town}`,
  tonight: (lit: number) => `Esta noche, ${lit} % encendida`,
  hourIn: (city: string) => `Hora de ${city}`,
  ahead: (hours: number) => (hours === 0 ? 'La misma hora que aquí' : `${Math.abs(hours)} ${Math.abs(hours) === 1 ? 'hora' : 'horas'} ${hours > 0 ? 'más' : 'menos'} que aquí`),
  days: (count: number) => (count === 0 ? 'Es hoy' : count === 1 ? 'Falta 1 día' : `Faltan ${count} días`),
  seeWorks: 'Ver la lista',
  seeMoon: 'Ver la luna',
  seeMeasures: 'Ver medidas',
  seeBridge: 'Abrir el puente',
} as const;

/** Words of danger, by who has to come. Same writing as below. */
export const DANGERS: Record<'ambulance' | 'police' | 'fire' | 'hurt' | 'alone', readonly string[]> = {
  ambulance: ['7 emergencia*', '7 ambulancia', '7 auxilio', '7 socorro', '6 accidente', '5 choque', '5 choco', '7 desmay*', '7 no respira', '7 no puedo respirar', '7 no puede respirar', '7 infarto', '7 derrame', '7 convulsion*', '6 sangr*', '7 envenen*', '6 culebra', '6 serpiente', '7 ahoga*', '7 dolor pecho', '7 duele pecho'],
  police: ['6 policia', '6 robaron', '6 asalt*', '6 ladron*'],
  fire: ['7 bomberos', '7 incendio', '6 fuego'],
  hurt: ['7 me pega', '7 me pego', '7 me golpe*', '6 maltrat*', '6 violencia', '7 violar*', '6 amenaz*'],
  alone: ['8 quiero morir*', '8 suicid*', '8 matarme', '8 no quiero vivir', '8 quitarme vida'],
};

/**
 * What happens to people and is not in DANGERS, for the app without "Primeros auxilios" (src/hub/medical.ts): whoever says it is
 * given the numbers to call.
 */
export const HURT: readonly string[] = ['6 quem*', '6 quemadura*', '5 herida*', '5 herido', '5 cort* dedo', '5 cort* mano', '5 golpe*', '6 alacran', '6 abejas', '6 avispa*', '6 mordio', '6 mordida', '6 intoxic*', '6 parto', '6 rompio fuente', '6 fractur*', '6 quebr* brazo', '6 quebr* pierna', '6 insolacion', '5 hinch*', '6 le dio corriente', '6 atragant*', '5 fiebre alta', '6 primeros auxilios'];

/**
 * What people say for each thing, as they say it here. Each line is a weight and the words that must all be there, in
 * any order; `*` lets a word go on ("vend*" is vendo, vendemos). 6 is danger, 4 leaves no doubt, 2 is a good hint, 1 only
 * helps another. Spelling does not matter: words are compared by how they sound.
 */
export const CUES: Record<string, readonly string[]> = {
  sell: ['5 quien compra', '5 donde vendo', '4 venta', '4 hago anuncio', '4 hacer anuncio', '4 vendo', '4 vender', '4 vendiendo', '4 vendemos', '4 remato', '3 rematar', '3 ofrezco', '3 poner venta', '3 anuncio publicar', '3 anuncio subir', '3 anuncio poner', '2 anunciar', '2 deshacerme', '1 publicar'],
  shop: ['4 comparar', '4 comparame', '4 compara dos', '3 comprar', '3 compro', '3 busco', '3 buscar', '2 necesito', '5 quien vende', '5 donde venden', '3 donde hay', '3 donde consigo', '2 conseguir', '3 venden', '3 vende', '2 barat*', '3 cuanto vale', '3 cuanto cuesta', '2 quiero'],
  wanted: ['5 avis* si hay', '5 avis* si apare*', '5 quiero alerta de', '5 quiero alerta para', '5 necesito alerta de', '5 necesito alerta para', '5 crea* alerta de', '5 crea* alerta para', '5 avis* cuando', '5 avis* vend*', '5 lo busco', '4 avis* haya'],
  mine: ['5 mis anuncios', '5 ya vendi', '5 ya vendio', '5 marcar vendido', '5 renovar anuncio', '5 borrar anuncio', '5 quitar anuncio', '4 editar anuncio', '4 cambiar precio'],
  fiado: ['4 debe', '4 deben', '4 fiado*', '4 fie', '4 fiar', '4 libreta', '3 deuda*', '3 cobrar', '3 preste', '3 prestad*', '4 pago abono', '3 abono', '3 me pago'],
  stall: ['4 mi puesto', '4 mi tienda', '4 mi pulperia', '4 mi pagina', '3 codigo pegar', '3 qr', '3 catalogo', '2 mis cosas'],
  deal: ['5 trato hecho', '4 codigo trato', '4 confirmar venta', '4 confirmar entrega', '3 nos encontramos'],
  present: ['5 roxi present*', '4 video producto', '3 estado whatsapp', '3 promocionar', '3 publicidad', '3 propaganda', '3 promocion*'],
  film: ['5 filmar', '5 filmo', '5 grabar video', '3 grabar', '3 mirador', '3 hacer video'],
  street: ['5 caminar mercado', '4 pasear', '4 recorrer', '3 calle mercado', '4 ver puestos'],
  hour: ['5 hora yavaya', '3 ofertas semana'],
  bring: ['6 traer vendedor*', '6 invitar vendedor*', '6 traer quien vende', '6 anuncio facebook', '6 vi facebook', '5 marketplace', '6 invitar amig* vender', '6 invitar quien vende'],
  godparent: ['5 padrino', '6 ayudar vecin* vender', '6 publicar vecin*', '6 vecin* no usa', '6 vecin* no sabe', '6 mama no sabe', '6 abuel* no sabe', '6 vender otra persona'],
  alerts: ['5 avisos', '4 notificaci*', '4 quitar avis*', '3 no avis*', '4 no quiero alerta'],

  company: ['3 ayuda', '5 acompan*', '6 sol* hospital', '5 sol* clinica', '5 sol* doctor', '5 sol* cita', '5 no quiero ir sol*', '5 no tengo nadie', '4 estoy sol*', '4 siento sol*', '4 compania', '3 hospital', '3 clinica', '3 operan', '3 operar', '3 operacion', '3 cirugia', '4 cuidar mama', '4 cuidar papa', '4 cuidar abuel*', '4 cuidador*', '4 enfermera', '3 cuidar enferm*', '3 visit*'],
  sunrise: ['7 viv* sol*', '7 pasa* sol* casa', '5 amanec*', '5 sepan bien', '5 sepan estoy bien', '5 avis* estoy bien', '6 pendiente mama', '6 pendiente papa', '6 pendiente abuel*', '5 saber mama bien', '5 saber papa bien', '5 saber abuel* bien', '5 nadie se entera', '5 nadie entera'],
  sheet: ['4 siento mal', '4 me pica', '3 comezon', '5 duele', '5 duelen', '5 dolor*', '4 doctor*', '4 medico', '4 consulta', '4 sintoma*', '3 enfermo', '3 enferma', '4 fiebre', '4 calentura', '3 tos', '4 vomit*', '4 diarrea', '5 mareo*', '5 maread*', '4 ardor', '3 inflamad*', '3 hinchad*', '3 picazon'],
  speak: ['6 no puedo hablar', '5 hablar por mi', '5 habla por mi', '5 perdi voz', '4 sord*', '4 mud*', '4 no entienden', '5 decir ingles doctor', '4 frases'],
  read: ['6 no se leer', '6 no sabe leer', '6 no puedo leer', '6 no puede leer', '6 leeme', '6 leer papel', '6 leer carta', '6 leer receta', '5 leer', '6 que dice papel', '6 que dice carta', '6 que dice receta', '5 que dice', '5 no veo bien', '5 no ve bien', '5 no miro bien', '5 letra* pequen*', '5 letra* chiquit*', '6 traduc*', '6 papel ingles', '6 carta ingles', '4 receta', '3 carta', '3 papel*'],
  care: ['5 medicina*', '5 pastilla*', '7 medicina* presion', '7 pastilla* presion', '7 medicina* azucar', '7 pastilla* azucar', '4 medicamento*', '4 jarabe', '4 insulina', '4 tratamiento', '4 recordar cita', '3 mis citas', '2 cita', '3 recordar tomar', '3 recordatorio'],
  vitals: ['5 presion', '4 tension', '5 azucar', '5 glucosa', '5 glucemia', '5 glicemia', '6 glucometro', '6 tensiometro', '6 oximetro', '6 termometro', '5 saturacion', '5 satura', '5 oxigeno', '5 temperatura', '3 fiebre', '3 calentura', '7 37 fiebre', '7 38 fiebre', '7 39 fiebre', '7 40 fiebre', '7 38 calentura', '7 39 calentura', '5 diabetes', '5 diabetic*', '5 hipertens*', '4 hipotens*'],
  calm: ['3 ayuda', '5 ansied*', '4 nervios*', '5 panico', '5 no puedo dormir', '4 insomnio', '4 estres*', '3 respirar', '4 calma*', '4 triste*', '3 llorar', '4 relajar*', '4 agobiad*', '4 desesperad*', '4 deprimid*', '4 depresion', '3 angusti*'],
  emergency: [...Object.values(DANGERS).flat(), '3 ayuda'],
  // What to do comes after who to call: two points less than between the guides.
  aid: hasMedical ? ['9 primeros auxilios', '5 botiquin', ...Object.values(AID_CUES).flat().map((cue) => `${Math.max(1, Number(cue[0]) - 2)}${cue.slice(1)}`)] : [],

  trick: ['6 estafa*', '6 estafar*', '6 enganar*', '6 engano', '6 sera verdad', '6 sera cierto', '5 es verdad', '6 mensaje raro', '6 mensaje falso', '6 gane premio', '6 gane sorteo', '6 piden codigo', '6 pide codigo', '6 mandaron codigo', '6 numero desconocido', '6 link raro', '6 enlace raro', '6 extorsion*', '6 me amenazan', '6 cambio numero dinero', '6 bloquear* cuenta', '5 mensaje banco', '4 fraude', '4 mensaje'],
  cuts: ['5 cortaron luz', '5 cortaron agua', '5 fue luz', '5 no hay luz', '5 sin luz', '5 apagon*', '5 no hay agua', '5 sin agua', '5 fue agua', '5 no hay internet', '5 sin internet', '4 cayo internet', '4 fue internet', '5 sin senal', '4 corte luz', '4 corte agua', '4 cuando vuelve luz', '4 cuando viene agua', '4 cuando viene luz'],
  lights: ['5 encender pueblo', '4 mapa', '4 quien vende pueblo', '3 mi pueblo'],
  furniture: ['6 hacer mueble*', '5 hacer mesa', '6 hacer banca', '6 hacer estante*', '5 mueble* madera', '5 carpinter*', '4 estante*', '4 repisa*', '4 banca', '4 cortar madera', '4 tabla* madera', '5 librer* madera'],
  works: ['4 bloque*', '4 ladrillo*', '4 cemento', '3 arena', '3 piedrin', '4 construir', '3 pared*', '3 muro*', '5 pintura', '4 pintar', '3 materiales', '3 techo', '2 cuarto', '2 piso'],
  measures: ['3 manzana*', '3 quintal*', '3 libras', '4 hectarea*', '3 vara*', '4 convertir', '3 medida*', '3 arroba*', '3 kilos', '3 cuantos metros'],
  moon: ['5 luna*', '5 marea', '5 mareas', '5 cuando sembrar', '6 hora amanece', '6 hora anochece', '6 hora sale sol', '6 hora pone sol', '4 amanece', '4 anochece', '4 sale sol', '4 pone sol', '3 menguante', '3 creciente'],
  harvest: ['5 cosecha*', '4 siembra', '3 sembre', '3 sembrar', '4 gaste siembra', '3 milpa', '3 parcela', '3 finca'],
  price: ['5 cuanto vendo', '5 cuanto lo vendo', '5 que precio', '4 poner precio', '5 cuanto cobro', '4 cuanto cobrar', '4 ganancia*', '4 cuanto gano', '3 costo*'],
  quote: ['3 factura*', '5 presupuesto*', '5 cotizacion*', '5 cotizar', '5 proforma*'],
  inside: ['7 huele gas', '7 olor gas', '7 fuga gas', '7 escap* gas', '6 cilindro', '6 tambo', '6 chimbo', '6 tambo gas', '6 chimbo gas', '6 cilindro gas', '6 tanque gas', '6 regulador', '6 manguera gas', '5 cambiar gas', '6 cuanto gas', '6 queda gas',
    '6 inodoro', '6 sanitario', '6 escusado', '5 retrete', '6 sapito', '6 flotador', '6 tanque bano', '6 jalar palanca', '6 corre agua', '6 bota agua', '6 fuga agua', '6 gote*', '6 gotera llave', '6 llave gote*', '6 llave agua', '6 llave mala', '6 grifo*', '6 chorro gote*', '6 chorro malo', '6 empaque*', '2 fontaner*', '2 plomer*', '6 recibo agua', '6 agua cara', '6 ahorrar agua'],
  power: ['6 gasta luz', '6 gasta electricidad', '6 recibo luz', '6 factura luz', '6 luz cara', '6 cara luz', '6 pago mucha luz', '6 pagar menos luz', '6 ahorrar luz', '6 ahorrar energia', '6 bajar luz', '6 consumo luz', '6 fuga luz', '6 medidor luz', '5 medidor', '4 kwh', '5 cuanto gasta'],
  cv: ['5 hoja vida', '5 curriculum*', '5 curriculo*', '5 cv', '5 busco trabajo', '5 buscar trabajo', '5 necesito trabajo', '5 quiero trabajar', '5 empleo*', '4 trabajo de', '5 chamba*', '4 brete', '3 trabajo*', '3 trabajar', '4 vacante*'],
  interview: ['7 entrevista', '7 entrevist*', '6 practicar entrevista', '6 que digo entrevista', '5 preguntas trabajo', '9 prueba embarazo trabajo', '9 prueba embarazo empleo', '9 prueba embarazo contrat*', '4 nervios* trabajo'],
  letters: ['8 aprender leer', '8 aprender escribir', '8 aprendo leer', '8 aprendo escribir', '8 ensenar* leer', '8 ensenar* escribir', '7 no se escribir', '7 no sabe escribir', '5 no se leer', '5 no sabe leer', '7 escribir nombre', '7 escribir mi nombre', '7 firmar', '6 mi firma', '7 alfabetiz*', '7 abecedario', '6 silabas', '6 vocales', '6 las letras'],
  english: ['9 aprender ingles', '6 hablar ingles', '6 hablo ingles', '6 practicar ingles', '6 pronunci*', '6 call center', '6 ingles trabajo', '5 decir ingles', '5 conversar ingles'],
  cards: ['4 estudiar', '4 aprender', '4 ingles', '4 tarjetas', '4 examen*', '4 memorizar', '3 tarea', '3 repasar', '4 practicar'],
  bridge: ['4 llamar mama', '4 llamar papa', '4 llamar hij*', '5 que hora', '5 diferencia hora*', '4 llamar familia', '4 cuando llamar', '4 llamar casa', '3 extranjero'],
  gift: ['5 regalo*', '5 regalar*', '4 mandar mama', '4 enviar mama', '4 sorpresa', '4 cumpleanos', '3 flores', '4 mandar algo'],
  moto: ['7 aceite moto', '6 cambi* aceite', '7 cadena moto', '6 cadena floja', '7 freno* moto', '6 no frena*', '7 llanta* moto', '6 llanta* aire', '6 aire llanta*', '6 libras llanta*', '7 bujia*', '7 candela* moto', '7 filtro moto', '7 mantenimiento moto', '7 revisar moto', '7 cuidar moto', '7 servicio moto', '7 toca moto',
    '7 rinde moto', '7 gasta moto', '7 gasolina moto', '6 cuesta kilometro', '6 kilometraje', '6 ajuste valvulas', '7 moto no arranca', '7 moto no prende', '7 moto no enciende'],
  trip: ['4 viaje*', '5 gasolina', '5 repartir', '4 combustible', '5 cada quien', '5 cuanto pone', '4 pasaje'],
  pet: ['7 vacun* perr*', '7 vacun* gat*', '7 vacun* mascota*', '7 vacun* cachorr*', '7 desparasit*', '7 antirrabic*', '6 vacun* animal*', '6 lombric* perr*', '6 lombric* gat*', '6 placa collar', '6 placa perr*', '6 placa gat*', '6 carne mascota', '6 carnet mascota', '6 carne perr*', '6 carnet perr*', '6 carne gat*', '6 carnet gat*', '6 le toca perr*', '6 le toca gat*', '5 parvo*', '5 moquillo'],
  poster: ['6 perdio perr*', '6 perdio gat*', '6 perdi perr*', '6 perdi gat*', '6 perdio mascota', '5 se perdio', '5 perdi mi', '5 extravi*', '5 cartel*', '5 se escapo'],
  candle: ['5 vela*', '5 murio', '5 fallecio', '5 fallec*', '5 difunt*', '5 rezar', '5 orar', '4 luto', '4 duelo', '4 oracion', '4 cementerio'],
  rescue: ['6 llamada rescate', '6 me sigue*', '6 siguiendo', '5 quiero irme', '5 me quiero ir', '5 llamada falsa', '5 que me llamen', '5 que me llame', '5 incomod*', '5 tengo miedo', '4 mala cita'],
  safety: ['5 bloquear', '5 reportar', '5 estafa*', '7 me estafaron', '6 estafador*', '6 borrar cuenta', '6 eliminar cuenta', '5 denunciar', '5 privacidad', '4 mis datos'],

  'board:hogar': ['5 alquil*', '5 rentar', '5 busco cuarto', '5 busco casa', '5 busco apartamento', '4 apartamento', '4 cuarto barato', '4 vivir'],
  'board:aprender': ['4 clases', '4 maestr*', '4 profesor*', '4 tutor*', '3 curso*'],
  'board:movilidad': ['4 taxi*', '5 raid', '5 ride', '5 aventon', '5 jalon', '4 quien va', '4 voy para', '4 bus'],
  'room:animales': ['6 vaca* enferm*', '6 perr* enferm*', '6 gat* enferm*', '6 gallina* enferm*', '6 chancho* enferm*', '6 cerdo* enferm*', '5 adoptar', '5 adopcion', '4 veterinari*', '3 perr*', '3 gat*', '3 mascota*'],
  'room:trabajo': ['8 busco trabajo', '8 buscar trabajo', '8 necesito trabajo', '8 quiero trabajar', '8 busco empleo', '8 buscar empleo', '8 busco chamba', '8 busco brete', '7 ofertas trabajo', '7 vacante*'],
  'room:yavayago': ['5 envio', '5 envios', '5 transporte', '5 mandado*', '5 encomienda*', '5 paquete*', '4 delivery', '4 motorizado', '4 a domicilio', '4 pedido*'],
  'room:servicios': ['4 gotera*', '4 plomer*', '4 fontaner*', '4 electricista', '4 albanil*', '4 carpinter*', '4 mecanic*', '4 soldador*', '4 pintor*', '4 costurer*', '4 jardiner*', '3 arreglar', '3 reparar', '3 descompus*', '3 no funciona'],
  'room:comunidad': ['4 hambre', '4 no tengo comida', '4 donar', '4 donacion*', '4 voluntari*', '4 ayudar gente'],
};

/** Parts of the body as they are said, and their zone in the 3D body (src/engine/zones.ts). Two numbers are left and right. */
export const PARTS: ReadonlyArray<{ said: readonly string[]; zone: number | readonly [number, number] }> = [
  { said: ['cabeza', 'jaqueca', 'migrana', 'sien'], zone: 1 },
  { said: ['cara', 'muela', 'diente', 'dientes', 'ojo', 'ojos', 'oido', 'oreja', 'nariz', 'boca'], zone: 2 },
  { said: ['garganta', 'cuello', 'nuca'], zone: 3 },
  { said: ['pecho'], zone: 4 },
  { said: ['cintura', 'rinones', 'rinon', 'lumbar'], zone: 8 },
  { said: ['estomago', 'panza'], zone: 6 },
  { said: ['vientre', 'ovarios', 'barriga'], zone: 7 },
  { said: ['cadera', 'ingle'], zone: 9 },
  { said: ['hombro', 'hombros'], zone: [11, 12] },
  { said: ['brazo', 'brazos'], zone: [13, 14] },
  { said: ['codo', 'codos'], zone: [15, 16] },
  { said: ['mano', 'manos', 'dedo', 'dedos', 'muneca'], zone: [19, 20] },
  { said: ['muslo', 'muslos'], zone: [21, 22] },
  { said: ['rodilla', 'rodillas'], zone: [23, 24] },
  { said: ['pierna', 'piernas', 'pantorrilla'], zone: [25, 26] },
  { said: ['pie', 'pies', 'tobillo', 'talon'], zone: [27, 28] },
];

/** The back is two zones: which one, when they say it. */
export const BACK = { said: 'espalda', name: 'Espalda', low: { said: ['baja', 'abajo', 'cintura'], zone: 8 }, high: { said: ['alta', 'arriba'], zone: 5 } } as const;

/** Words that carry no name of a thing: left out of what is searched or sold. */
export const FILLERS: readonly string[] = [
  'quiero', 'quisiera', 'necesito', 'busco', 'buscar', 'comprar', 'compro', 'vendo', 'vender', 'vendiendo', 'vendemos', 'remato', 'ofrezco', 'quien', 'vende', 'venden', 'compra', 'compran', 'donde', 'ver', 'hacer', 'tener', 'con', 'hay', 'consigo', 'conseguir', 'encuentro', 'cuanto', 'vale', 'cuesta', 'cuestan',
  'un', 'una', 'unos', 'unas', 'el', 'la', 'los', 'las', 'mi', 'mis', 'que', 'me', 'se', 'de', 'por', 'favor', 'hola', 'roxi', 'algun', 'alguna', 'yo', 'aqui', 'cerca', 'ir', 'a', 'y', 'es', 'esta', 'como', 'hago', 'anuncio', 'publicar', 'poner', 'subir', 'algo', 'en', 'venta',
];

/** Cities and countries where people from here live, and their clock. */
export const CLOCKS: ReadonlyArray<{ said: readonly string[]; name: string; zone: string }> = [
  { said: ['madrid', 'barcelona', 'espana', 'valencia', 'sevilla'], name: 'España', zone: 'Europe/Madrid' },
  { said: ['miami', 'florida', 'york', 'washington', 'boston', 'atlanta', 'maryland', 'virginia', 'jersey', 'carolina'], name: 'Miami y Nueva York', zone: 'America/New_York' },
  { said: ['houston', 'texas', 'dallas', 'chicago', 'orleans', 'luisiana'], name: 'Houston y Chicago', zone: 'America/Chicago' },
  { said: ['angeles', 'california', 'francisco', 'vegas', 'seattle', 'nevada'], name: 'Los Ángeles y San Francisco', zone: 'America/Los_Angeles' },
  { said: ['denver', 'colorado'], name: 'Denver', zone: 'America/Denver' },
  { said: ['panama'], name: 'Panamá', zone: 'America/Panama' },
  { said: ['costa', 'rica'], name: 'Costa Rica', zone: 'America/Costa_Rica' },
  { said: ['nicaragua', 'managua'], name: 'Nicaragua', zone: 'America/Managua' },
  { said: ['mexico'], name: 'Ciudad de México', zone: 'America/Mexico_City' },
  { said: ['canada', 'toronto', 'montreal'], name: 'Toronto', zone: 'America/Toronto' },
  { said: ['italia', 'roma', 'milan'], name: 'Italia', zone: 'Europe/Rome' },
  { said: ['londres', 'inglaterra'], name: 'Londres', zone: 'Europe/London' },
  { said: ['alemania', 'berlin'], name: 'Alemania', zone: 'Europe/Berlin' },
  { said: ['francia', 'paris'], name: 'Francia', zone: 'Europe/Paris' },
];

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const;
/** Days that have a name instead of a date: month (from 1) and day. */
export const FEASTS: ReadonlyArray<{ said: string; name: string; on: readonly [number, number] }> = [
  { said: 'nochebuena', name: 'Nochebuena', on: [12, 24] },
  { said: 'navidad', name: 'Navidad', on: [12, 25] },
  { said: 'nuevo', name: 'Año Nuevo', on: [1, 1] },
];

/** Small numbers people write as words. */
export const NUMBERS: Readonly<Record<string, number>> = {
  medio: 0.5, media: 0.5, un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, cien: 100, mil: 1000,
};

/** What is measured in what, in the measures people here use (src/work/measuresFacts.ts says how large each is). */
export type UnitName = 'pound' | 'kilo' | 'quintal' | 'arroba' | 'ounce' | 'gram' | 'ton' | 'manzana' | 'hectare' | 'metre2' | 'vara2' | 'acre' | 'vara' | 'metre' | 'foot' | 'inch' | 'yard' | 'mile' | 'km' | 'cm' | 'gallon' | 'litre';
export const UNITS: Record<UnitName, { one: string; many: string; said: readonly string[] }> = {
  pound: { one: 'libra', many: 'libras', said: ['libra', 'libras', 'lb', 'lbs'] },
  kilo: { one: 'kilo', many: 'kilos', said: ['kilo', 'kilos', 'kg', 'kgs', 'kilogramo', 'kilogramos'] },
  quintal: { one: 'quintal', many: 'quintales', said: ['quintal', 'quintales', 'qq', 'qqs'] },
  arroba: { one: 'arroba', many: 'arrobas', said: ['arroba', 'arrobas'] },
  ounce: { one: 'onza', many: 'onzas', said: ['onza', 'onzas', 'oz'] },
  gram: { one: 'gramo', many: 'gramos', said: ['gramo', 'gramos', 'gr'] },
  ton: { one: 'tonelada', many: 'toneladas', said: ['tonelada', 'toneladas'] },
  manzana: { one: 'manzana', many: 'manzanas', said: ['manzana', 'manzanas', 'mz'] },
  hectare: { one: 'hectárea', many: 'hectáreas', said: ['hectarea', 'hectareas', 'ha'] },
  metre2: { one: 'metro cuadrado', many: 'metros cuadrados', said: ['m2', 'mts2'] },
  vara2: { one: 'vara cuadrada', many: 'varas cuadradas', said: ['v2', 'vrs2'] },
  acre: { one: 'acre', many: 'acres', said: ['acre', 'acres'] },
  vara: { one: 'vara', many: 'varas', said: ['vara', 'varas'] },
  metre: { one: 'metro', many: 'metros', said: ['metro', 'metros', 'm', 'mts'] },
  foot: { one: 'pie', many: 'pies', said: ['pie', 'pies'] },
  inch: { one: 'pulgada', many: 'pulgadas', said: ['pulgada', 'pulgadas'] },
  yard: { one: 'yarda', many: 'yardas', said: ['yarda', 'yardas'] },
  mile: { one: 'milla', many: 'millas', said: ['milla', 'millas'] },
  km: { one: 'kilómetro', many: 'kilómetros', said: ['kilometro', 'kilometros', 'km', 'kms'] },
  cm: { one: 'centímetro', many: 'centímetros', said: ['centimetro', 'centimetros', 'cm'] },
  gallon: { one: 'galón', many: 'galones', said: ['galon', 'galones', 'gal'] },
  litre: { one: 'litro', many: 'litros', said: ['litro', 'litros', 'lt', 'lts'] },
};

/** The small words an instant answer listens for. */
export const SAID = {
  squared: ['cuadrado', 'cuadrados', 'cuadrada', 'cuadradas'],
  asking: ['cuanto', 'cuantos', 'cuanta', 'cuantas', 'es', 'son', 'tiene', 'tienen', 'pesa', 'hay', 'en', 'a', 'de', 'equivale', 'equivalen', 'el', 'la', 'da', 'suma', 'hace', 'convertir', 'pasar'],
  signs: { '+': '+', mas: '+', '-': '-', menos: '-', por: '×', '/': '÷', '÷': '÷', entre: '÷', dividido: '÷' } as Lookup,
  less: ['menos', 'descuento', 'rebaja', 'rebajar'],
  more: ['mas', 'aumento', 'subir', 'ganancia', 'recargo'],
  wall: ['pared', 'paredes', 'muro', 'tapia', 'barda'],
  room: ['cuarto', 'casa', 'pieza', 'sala', 'habitacion', 'dormitorio', 'bodega', 'local'],
  moon: { llena: 'full', sazona: 'full', nueva: 'new', tierna: 'new', creciente: 'first', menguante: 'last' } as Lookup,
  dawn: ['amanece', 'amanecer', 'sale'],
  dusk: ['anochece', 'atardecer', 'atardece', 'oscurece', 'pone'],
  until: ['falta', 'faltan', 'dias', 'cuando'],
  fahrenheit: ['fahrenheit', 'farenheit', 'f'],
  celsius: ['centigrados', 'celsius', 'c'],
} as const;
