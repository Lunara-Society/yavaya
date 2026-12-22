import type { Act } from '../engine/aidActs';

/**
 * Words of "Primeros auxilios" (src/salud/aid). Every step comes from the guidelines named in docs/salud/FIRST-AID.md: read it
 * before changing one, and never add a step that is not there. `{n}` is the ambulance's number where the member is.
 */
export type Who = 'adult' | 'child' | 'baby';
export type Answer = { say: string; /** The step it leads to: here ('blows'), in another guide ('respira/push'), or in the one for a baby ('respira:baby/push'). */ to: string };
export type Step = {
  id: string;
  act: Act;
  /** What to do, in letters to be read from a metre away; and the rest, smaller. Both are read out loud. */
  say: string;
  more?: string;
  /** What people do, and hurts. */
  no?: readonly string[];
  call?: 'urgent' | 'poison';
  /** Time that has to go by: it counts down from when it is started, and tells when it is over. */
  minutes?: number;
  /** A short time that begins by itself. */
  seconds?: number;
  /** So many times, one after the other, at the pace of who shows it. */
  times?: number;
  /** Something they can decide wrong out of doubt: said when the seconds are over. */
  doubt?: string;
  /** What is written down with its hour, for whoever comes: by itself, or when they say so. */
  notes?: { what: string; how: 'itself' | 'asked' };
  /** Counts how long it has lasted, and warns after so many minutes. */
  lasts?: { what: string; warn: number; say: string };
  /** The beat for a chest. `breaths`: 30 and 2 from the start. */
  beat?: { breaths: boolean };
  answers?: readonly Answer[];
  /** Where it goes on when nothing is asked, if it is not the next one. */
  next?: string;
};
export type Group = 'now' | 'sudden' | 'accident' | 'animal' | 'ill';
export type Guide = { title: string; line: string; group: Group; /** It is different for a child or a baby. */ who?: Partial<Record<Who, string>>; steps: readonly Step[]; baby?: readonly Step[]; child?: readonly Step[] };

const CALL = { act: 'call', call: 'urgent' } as const;
/** The guidelines: with any doubt, it is not breathing. */
const DOUBT = '¿Dudás? Hacé como si no respirara.';
const NOT_BREATHING: Answer = { say: 'No respira', to: 'respira/call' };

export const GUIDES = {
  respira: {
    title: 'No respira', line: 'No responde, o solo jadea', group: 'now',
    who: { adult: 'Adulto', child: 'Niño', baby: 'Bebé' },
    steps: [
      { id: 'look', act: 'check', say: 'Tocale los hombros y hablale fuerte', more: '«¿Me oís? ¿Estás bien?»', answers: [{ say: 'No responde', to: 'open' }, { say: 'Sí responde', to: 'desmayo/legs' }] },
      { id: 'open', act: 'airway', seconds: 10, doubt: DOUBT, say: 'Inclinale la cabeza, subile el mentón y mirá si respira', more: 'Hasta 10 segundos. Jadear o respirar a ratos no es respirar.', answers: [{ say: 'No respira', to: 'call' }, { say: 'Sí respira', to: 'desmayo/side' }] },
      { id: 'call', ...CALL, say: 'Que alguien llame al {n}, ya', more: '¿No hay nadie más? Llamá vos, poné el altavoz y seguí. Si hay un desfibrilador cerca, que lo traigan.' },
      { id: 'push', act: 'press', beat: { breaths: false }, notes: { what: 'Empezamos a empujar el pecho', how: 'itself' }, say: 'Empujá fuerte y rápido en el centro del pecho', more: 'En el suelo, una mano sobre la otra y los brazos rectos. Que baje 5 centímetros y vuelva a subir.' },
    ],
    child: [
      { id: 'look', act: 'check', say: 'Tocale los hombros y hablale fuerte', more: '«¿Me oís? ¿Estás bien?»', answers: [{ say: 'No responde', to: 'open' }, { say: 'Sí responde', to: 'desmayo/legs' }] },
      { id: 'open', act: 'airway', seconds: 10, doubt: DOUBT, say: 'Inclinale la cabeza, subile el mentón y mirá si respira', more: 'Hasta 10 segundos. Jadear o respirar a ratos no es respirar.', answers: [{ say: 'No respira', to: 'call' }, { say: 'Sí respira', to: 'desmayo/side' }] },
      { id: 'call', ...CALL, say: 'Que alguien llame al {n}, ya', more: '¿No hay nadie más? Llamá vos, poné el altavoz y seguí.' },
      { id: 'push', act: 'press', beat: { breaths: true }, notes: { what: 'Empezamos a empujar el pecho', how: 'itself' }, say: '30 empujones y 2 respiraciones', more: 'Con una mano o con las dos. Que el pecho baje una tercera parte, unos 5 centímetros.' },
    ],
    baby: [
      { id: 'look', act: 'babyCheck', say: 'Tocale la planta del pie y hablale', more: 'Si está flojito y de mal color, no responde.', answers: [{ say: 'No responde', to: 'open' }, { say: 'Sí responde', to: 'watch' }] },
      { id: 'open', act: 'babyCheck', seconds: 10, doubt: DOUBT, say: 'Ponele la cabeza derecha y mirá si respira', more: 'Sin echársela para atrás. Hasta 10 segundos.', answers: [{ say: 'No respira', to: 'call' }, { say: 'Sí respira', to: 'watch' }] },
      { id: 'call', act: 'babyPress', call: 'urgent', say: 'Que alguien llame al {n}, ya', more: '¿No hay nadie más? Llamá vos, poné el altavoz y seguí.' },
      { id: 'push', act: 'babyPress', beat: { breaths: true }, notes: { what: 'Empezamos a empujar el pecho', how: 'itself' }, say: '30 empujones con los pulgares y 2 respiraciones', more: 'Las manos alrededor del pecho, que baje unos 4 centímetros. Tu boca tapa su boca y su nariz.' },
      { id: 'watch', act: 'babyCheck', call: 'urgent', say: 'Cargalo de lado y que lo vea un médico', more: 'Mirá a cada rato que siga respirando.', next: 'end' },
    ],
  },
  ahoga: {
    title: 'Se ahoga con algo', line: 'No puede toser ni hablar', group: 'now',
    who: { adult: 'Adulto o niño', baby: 'Bebé' },
    steps: [
      { id: 'cough', act: 'cough', say: '¿Puede toser o hablar?', more: 'Si puede, que siga tosiendo. Todavía no le pegués.', answers: [{ say: 'No puede', to: 'blows' }, { say: 'Sí puede', to: 'wait' }] },
      { id: 'blows', act: 'blows', times: 5, say: '5 golpes fuertes entre los hombros', more: 'Inclinado hacia adelante, con la base de tu mano.' },
      { id: 'pulls', act: 'thrusts', times: 5, say: '¿Sigue? 5 jalones, abrazándolo por detrás', more: 'El puño entre el ombligo y las costillas, hacia adentro y arriba. Si está embarazada, en el centro del pecho.', answers: [{ say: 'Sigue igual', to: 'call' }, { say: 'Ya salió', to: 'after' }, { say: 'Se desmayó', to: 'down' }] },
      { id: 'call', ...CALL, say: 'Que llamen al {n}. Vos seguí: 5 golpes y 5 jalones', more: 'Hasta que salga o hasta que se desmaye.', answers: [{ say: 'Otra vez', to: 'blows' }, { say: 'Ya salió', to: 'after' }, { say: 'Se desmayó', to: 'down' }] },
      { id: 'down', act: 'airway', call: 'urgent', say: 'Acostalo en el suelo y mirale la boca', more: 'Sacá lo que tiene solo si lo ves. No metás el dedo a ciegas.', next: 'respira/push' },
      { id: 'after', act: 'drink', say: 'Que lo vea un médico hoy', more: 'Los jalones pueden lastimar por dentro, y puede quedar un pedacito.', next: 'end' },
      { id: 'wait', act: 'cough', say: 'Que siga tosiendo. No lo dejés solo', more: 'Toser es lo que mejor lo saca.', answers: [{ say: 'Ya no puede', to: 'blows' }, { say: 'Ya salió', to: 'after' }] },
    ],
    baby: [
      { id: 'cough', act: 'babyCheck', say: '¿Llora o tose?', more: 'Si puede, dejalo toser y no le quités la vista.', answers: [{ say: 'No puede', to: 'blows' }, { say: 'Sí puede', to: 'wait' }] },
      { id: 'blows', act: 'babyBlows', times: 5, say: '5 golpes entre los hombros, boca abajo', more: 'Sobre tu pierna, con la cabeza más abajo que el cuerpo. Sostenésela.' },
      { id: 'pulls', act: 'babyThrusts', times: 5, say: '¿Sigue? Dale vuelta: 5 empujones en el pecho', more: 'Con los dos pulgares en el centro. Nunca en la barriga.', answers: [{ say: 'Sigue igual', to: 'call' }, { say: 'Ya salió', to: 'after' }, { say: 'Se desmayó', to: 'respira/push' }] },
      { id: 'call', act: 'babyBlows', call: 'urgent', say: 'Que llamen al {n}. Vos seguí: 5 y 5', more: 'Hasta que salga o hasta que se desmaye.', answers: [{ say: 'Otra vez', to: 'blows' }, { say: 'Ya salió', to: 'after' }, { say: 'Se desmayó', to: 'respira/push' }] },
      { id: 'after', act: 'babyCheck', say: 'Que lo vea un médico hoy', more: 'Puede quedar un pedacito.', next: 'end' },
      { id: 'wait', act: 'babyCheck', say: 'Dejalo toser y no lo soltés', more: 'Toser es lo que mejor lo saca.', answers: [{ say: 'Ya no puede', to: 'blows' }, { say: 'Ya salió', to: 'after' }] },
    ],
  },
  sangra: {
    title: 'Sangra mucho', line: 'La sangre no para', group: 'now',
    steps: [
      { id: 'press', act: 'bleed', say: 'Apretá fuerte justo donde sangra', more: 'Con una tela limpia. Tapate la mano con una bolsa o un guante si tenés.' },
      { id: 'call', ...CALL, say: 'Acostalo y que alguien llame al {n}', more: 'Vos no soltés.' },
      { id: 'more', act: 'bleed', say: '¿Se empapó? Otra tela encima, y apretá más', more: 'No quités la primera ni soltés para mirar.', answers: [{ say: 'Está parando', to: 'warm' }, { say: 'No para', to: 'band' }] },
      { id: 'band', act: 'band', notes: { what: 'Torniquete puesto', how: 'asked' }, say: 'Si es un brazo o una pierna: torniquete', more: 'Cuatro dedos arriba de la herida, nunca sobre el codo o la rodilla. Apretalo hasta que pare. No lo aflojés: eso lo hace el médico.' },
      { id: 'warm', act: 'still', say: 'Abrigalo y hablale hasta que lleguen', more: 'Si algo quedó clavado, no lo saqués: apretá alrededor.', next: 'end' },
    ],
  },
  pecho: {
    title: 'Dolor en el pecho', line: 'Aprieta, con sudor frío o falta de aire', group: 'sudden',
    steps: [
      { id: 'sit', act: 'sit', notes: { what: 'Empezó el dolor en el pecho', how: 'asked' }, say: 'Sentalo, con la espalda apoyada', more: 'El dolor se puede ir al brazo, a la espalda o a la quijada. A veces es solo cansancio, náusea o falta de aire.' },
      { id: 'call', act: 'sit', call: 'urgent', say: 'Llamá al {n}: puede ser un infarto', more: 'Decilo así, con esas palabras.' },
      { id: 'pill', act: 'drink', say: 'Que mastique una aspirina', more: 'De 150 a 500 miligramos. No se la des si es alérgico, si sangra con facilidad o si ya se la tomó.' },
      { id: 'stay', act: 'sit', say: 'Quedate con él, que no haga fuerza', more: 'Si tiene pastillas para el corazón, que se tome la suya.', answers: [{ say: 'Está despierto', to: 'end' }, { say: 'Ya no responde', to: 'respira/open' }] },
    ],
  },
  derrame: {
    title: 'Cara torcida o no puede hablar', line: 'Puede ser un derrame', group: 'sudden',
    steps: [
      { id: 'smile', act: 'face', say: 'Pedile que sonría', more: '¿Se le va un lado de la cara?', answers: [{ say: 'Sí, se le va', to: 'call' }, { say: 'No', to: 'arms' }] },
      { id: 'arms', act: 'arms', say: 'Que levante los dos brazos', more: '¿Se le cae uno?', answers: [{ say: 'Sí, se le cae', to: 'call' }, { say: 'No', to: 'talk' }] },
      { id: 'talk', act: 'face', say: 'Que diga: «Hoy hace un día bonito»', more: '¿Le sale mal, o no puede?', answers: [{ say: 'Sí, le sale mal', to: 'call' }, { say: 'Lo dice bien', to: 'none' }] },
      { id: 'call', act: 'sit', call: 'urgent', notes: { what: 'Empezaron las señales de derrame', how: 'asked' }, say: 'Llamá al {n}: puede ser un derrame', more: 'Una sola señal basta, aunque se le pase. Decí a qué hora empezó.' },
      { id: 'wait', act: 'side', no: ['Comida o agua', 'Aspirina u otra pastilla'], say: 'Que esté cómodo, y no le des nada', more: 'Acostado de lado, con la cabeza un poco en alto.', next: 'end' },
      { id: 'none', act: 'sit', say: 'No se ven esas señales', more: 'Si algo te preocupa, que lo vea un médico igual: a veces se quitan y vuelven.', next: 'end' },
    ],
  },
  convulsion: {
    title: 'Convulsiona', line: 'Ataque, sacudidas', group: 'sudden',
    steps: [
      { id: 'time', act: 'seizure', lasts: { what: 'Convulsión', warn: 5, say: 'Ya van 5 minutos: llamá.' }, say: 'Yo cuento el tiempo. Vos quedate con él', more: 'Casi siempre pasa sola en pocos minutos.' },
      { id: 'clear', act: 'seizure', say: 'Quitá lo que lo pueda golpear', more: 'Algo blando bajo la cabeza, y aflojale la ropa del cuello.' },
      { id: 'dont', act: 'seizure', no: ['Sujetarlo', 'Meterle algo en la boca', 'Darle agua o pastillas'], say: 'Dejalo moverse' },
      { id: 'call', act: 'seizure', call: 'urgent', say: 'Llamá al {n} si pasa de 5 minutos', more: 'O si es la primera vez, se repite, se golpeó, está embarazada, tiene diabetes o fiebre alta.' },
      { id: 'side', act: 'side', say: 'Cuando termine, ponelo de lado', more: 'Mirá que respire. Va a estar confundido: hablale tranquilo.', answers: [{ say: 'Respira', to: 'end' }, NOT_BREATHING] },
    ],
  },
  desmayo: {
    title: 'Se desmayó', line: 'Está en el suelo', group: 'sudden',
    steps: [
      { id: 'look', act: 'check', say: 'Tocale los hombros y hablale fuerte', more: '¿Se golpeó la cabeza al caer? No le movás el cuello.', answers: [{ say: 'No despierta', to: 'open' }, { say: 'Ya despertó', to: 'legs' }] },
      { id: 'open', act: 'airway', seconds: 10, doubt: DOUBT, say: 'Inclinale la cabeza, subile el mentón y mirá si respira', more: 'Hasta 10 segundos. Jadear o respirar a ratos no es respirar.', answers: [{ say: 'Sí respira', to: 'side' }, NOT_BREATHING] },
      { id: 'side', act: 'side', say: 'Ponelo de lado, con la cabeza hacia atrás', more: 'La mano de arriba bajo la cara y la rodilla de arriba doblada. Si está embarazada, sobre el lado izquierdo.' },
      { id: 'call', act: 'side', call: 'urgent', say: 'Llamá al {n} y no lo dejés solo', more: 'Mirá a cada rato que siga respirando.', answers: [{ say: 'Sigue respirando', to: 'end' }, { say: 'Dejó de respirar', to: 'respira/push' }] },
      { id: 'legs', act: 'legs', say: 'Que siga acostado, con las piernas en alto', more: 'Que se levante despacio. Si tiene diabetes, dale algo dulce. Si le duele el pecho, es urgente.', next: 'end' },
    ],
  },
  parto: {
    title: 'Viene el bebé', line: 'Parto de emergencia, sin partera', group: 'sudden',
    steps: [
      { id: 'call', act: 'labour', call: 'urgent', say: 'Llamá al {n} o a la partera', more: 'Si los dolores vienen cada 5 minutos o menos y quiere pujar, ya viene: mejor que nazca aquí que en el camino.' },
      { id: 'place', act: 'labour', say: 'Un lugar limpio, tibio y con privacidad', more: 'Que se ponga como se sienta mejor: parada, sentada o de lado. Puede beber y comer algo. Sobale la parte baja de la espalda.' },
      { id: 'hands', act: 'labour', say: 'Lavate bien las manos y poné una tela limpia debajo', more: 'Tené a mano otras dos: una para secar al bebé y otra para taparlo.' },
      { id: 'head', act: 'birth', notes: { what: 'Nació el bebé', how: 'asked' }, no: ['Jalarle la cabeza o los hombros', 'Jalar el cordón', 'Empujarle la barriga a ella'], say: 'Sostené la cabeza cuando salga, sin jalar', more: 'Está resbaloso: usá las dos manos. Si trae el cordón en el cuello, pasáselo con cuidado por encima de la cabeza.' },
      { id: 'dry', act: 'born', say: 'Secalo, tapale la cabeza y ponelo sobre el pecho de su mamá', more: 'Piel con piel y los dos tapados. Limpiale la boca y la nariz.', answers: [{ say: 'Llora o respira', to: 'cord' }, { say: 'No respira', to: 'rub' }] },
      { id: 'rub', act: 'babyCheck', say: 'Frotalo con la tela y tocale las plantas de los pies', more: 'Si el cordón estorba, amarralo en dos partes, a una mano de distancia, y cortá en medio.', answers: [{ say: 'Ya respira', to: 'cord' }, { say: 'No respira', to: 'respira:baby/push' }] },
      { id: 'cord', act: 'born', say: 'No hay apuro por cortar el cordón', more: 'Eso lo hace el médico o la partera. La placenta sale sola, como en media hora. Guardala: la tienen que revisar.' },
      { id: 'mother', act: 'born', call: 'urgent', say: 'Mirá cuánto sangra ella', more: 'Un poco es normal. Si es mucho, que se acueste, abrigala y llamá. A los dos los tiene que ver un médico hoy.', next: 'end' },
    ],
  },
  alergia: {
    title: 'Alergia fuerte', line: 'Se hincha o le cuesta respirar', group: 'sudden',
    steps: [
      { id: 'call', act: 'sit', call: 'urgent', say: '¿Se le hincha la cara o le cuesta respirar? Llamá al {n}', more: 'También si se marea o se pone pálido.' },
      { id: 'pen', act: 'pen', notes: { what: 'Inyección para la alergia', how: 'asked' }, say: 'Si tiene su inyección, que se la ponga ya', more: 'En el muslo, por fuera y a media pierna. Se puede sobre ropa delgada.' },
      { id: 'sit', act: 'sit', say: 'Sentado si le cuesta respirar. Si no, acostado', more: 'Alejalo de lo que se la dio. ¿Una abeja? Raspá el aguijón con una tarjeta, sin apretarlo.' },
      { id: 'again', act: 'pen', minutes: 5, say: '¿Sigue igual a los 5 minutos? Otra dosis, si tiene', more: 'Al hospital aunque mejore: puede volver.', answers: [{ say: 'Está mejor', to: 'end' }, { say: 'Ya no responde', to: 'respira/open' }] },
    ],
  },
  azucar: {
    title: 'Azúcar baja', line: 'Tiene diabetes y tiembla, suda o se confunde', group: 'sudden',
    steps: [
      { id: 'sweet', act: 'drink', say: 'Dale algo dulce, si puede tragar', more: 'Un jugo o un fresco con azúcar, 3 cucharaditas de azúcar o 3 confites. Nada «sin azúcar».', answers: [{ say: 'Puede tragar', to: 'wait' }, { say: 'No responde', to: 'desmayo/open' }] },
      { id: 'wait', act: 'drink', minutes: 15, say: 'Esperá 15 minutos, sentado', more: '¿Sigue igual? Dale lo mismo otra vez.' },
      { id: 'food', act: 'sit', call: 'urgent', say: 'Ya mejor: que coma pan, tortilla o arroz', more: 'Si a la media hora no mejora, llamá al {n}.', next: 'end' },
    ],
  },
  golpe: {
    title: 'Choque o caída fuerte', line: 'Moto, carro, un golpe en la cabeza', group: 'accident',
    steps: [
      { id: 'still', act: 'headHold', notes: { what: 'El golpe', how: 'asked' }, say: 'No lo movás', more: 'Solo si hay peligro: fuego, agua o carros. No le quités el casco.' },
      { id: 'call', ...CALL, say: 'Que alguien llame al {n}', more: 'Decí dónde están y cuántos son.' },
      { id: 'hold', act: 'headHold', say: 'Sostenele la cabeza tal como está', more: 'Que no la mueva ni diga que sí con ella: que conteste hablando.', answers: [{ say: 'Responde', to: 'signs' }, { say: 'No responde', to: 'open' }] },
      { id: 'open', act: 'airway', seconds: 10, doubt: DOUBT, say: 'Subile el mentón con cuidado y mirá si respira', more: 'Hasta 10 segundos. Moviéndole el cuello lo menos posible.', answers: [{ say: 'Sí respira', to: 'stay' }, NOT_BREATHING] },
      { id: 'stay', act: 'headHold', say: 'Dejalo como está y sostenele la cabeza', more: 'Mirá a cada rato que respire. Si vomita, volteenlo entre varios, todo junto.', next: 'end' },
      { id: 'signs', act: 'headHold', say: 'Al hospital si vomita, se duerme o se confunde', more: 'O si convulsiona, ve doble, no siente un brazo o una pierna, o le sale agua o sangre de la nariz o el oído. Vigilalo estos días.', next: 'end' },
    ],
  },
  quema: {
    title: 'Quemadura', line: 'Fuego, agua caliente, aceite, sol', group: 'accident',
    steps: [
      { id: 'water', act: 'water', minutes: 20, say: 'Agua corriendo, 20 minutos', more: 'Fresca, no helada. Sin hielo. Diez minutos como mínimo.' },
      { id: 'rings', act: 'water', say: 'Quitale anillos, reloj y ropa', more: 'Antes de que se hinche. Lo que esté pegado a la piel se deja.' },
      { id: 'cover', act: 'wrap', no: ['Pasta de dientes, mantequilla o aceite', 'Reventar las ampollas', 'Hielo'], say: 'Tapala con plástico de cocina o una tela húmeda y limpia' },
      { id: 'call', act: 'wrap', call: 'urgent', say: 'Al hospital si es grande, honda, o en la cara o los genitales', more: 'También si fue con fuego, electricidad o un químico, o si es un bebé.', next: 'end' },
    ],
  },
  corriente: {
    title: 'Le dio corriente', line: 'Un cable, un aparato', group: 'accident',
    steps: [
      { id: 'off', act: 'breaker', say: 'No lo toqués: bajá la cuchilla', more: 'El breaker de la casa. Apagar solo el aparato a veces no alcanza.' },
      { id: 'stick', act: 'breaker', say: '¿No podés? Alejá el cable con un palo seco', more: 'Parado en algo seco: madera, hule o periódicos. Nada mojado ni de metal.' },
      { id: 'street', act: 'breaker', call: 'urgent', say: '¿Es un cable de la calle? Ni te acerqués', more: 'Quedate a 15 metros y llamá.' },
      { id: 'look', act: 'airway', seconds: 10, doubt: DOUBT, say: 'Ya sin corriente: mirá si respira', more: 'Inclinale la cabeza y subile el mentón. Hasta 10 segundos.', answers: [{ say: 'Sí respira', to: 'doctor' }, NOT_BREATHING] },
      { id: 'doctor', act: 'wrap', say: 'Que lo vea un médico, aunque esté bien', more: 'La corriente quema por dentro.', next: 'end' },
    ],
  },
  agua: {
    title: 'Se ahogó en el agua', line: 'Mar, río, poza o piscina', group: 'accident',
    steps: [
      { id: 'throw', act: 'buoy', say: 'No te tirés: tirale algo que flote', more: 'Una cuerda, una rama, un galón vacío. Si te agarra, se ahogan los dos.' },
      { id: 'open', act: 'airway', seconds: 10, doubt: DOUBT, say: 'Ya afuera, mirá si respira', more: 'Inclinale la cabeza y subile el mentón. Hasta 10 segundos.', answers: [{ say: 'No respira', to: 'call' }, { say: 'Sí respira', to: 'side' }] },
      { id: 'call', ...CALL, say: 'Que alguien llame al {n}, ya', more: '¿No hay nadie más? Llamá vos, poné el altavoz y seguí.' },
      { id: 'push', act: 'press', beat: { breaths: true }, notes: { what: 'Empezamos a empujar el pecho', how: 'itself' }, say: '30 empujones y 2 respiraciones', more: 'Al que se ahogó le falta aire: si podés, dáselo.', next: 'end' },
      { id: 'side', act: 'side', call: 'urgent', say: 'Ponelo de lado y abrigalo', more: 'Al hospital aunque se sienta bien: puede empeorar después.', next: 'end' },
    ],
  },
  veneno: {
    title: 'Tomó veneno', line: 'Pastillas, cloro, gas, plaguicida', group: 'accident',
    steps: [
      { id: 'call', act: 'call', call: 'poison', notes: { what: 'Tomó el veneno', how: 'asked' }, say: 'Llamá: te dicen qué hacer', more: 'Decí qué tomó, cuánto y a qué hora. Tené el frasco en la mano.' },
      { id: 'dont', act: 'side', no: ['Hacerlo vomitar', 'Darle leche, agua o aceite, si no te lo dicen'], say: 'Acostalo sobre el lado izquierdo' },
      { id: 'skin', act: 'wash', minutes: 15, say: '¿Le cayó en la piel o los ojos? Agua, 15 minutos', more: 'Quitale la ropa mojada sin tocarla con la mano desnuda.' },
      { id: 'air', act: 'airway', say: '¿Respiró humo o gas? Sacalo al aire', more: 'Solo si no te ponés en peligro. Si no respira, empujale el pecho, sin darle aire con la boca.', answers: [{ say: 'Respira', to: 'end' }, NOT_BREATHING] },
    ],
  },
  culebra: {
    title: 'Lo picó una culebra', line: 'O creés que fue una culebra', group: 'animal',
    steps: [
      { id: 'away', act: 'snake', notes: { what: 'Mordida de culebra', how: 'asked' }, say: 'Alejate. No la busqués ni la matés', more: 'El médico sabe qué suero poner por lo que siente la persona.' },
      { id: 'still', act: 'still', say: 'Que se acueste y no se mueva', more: 'El brazo o la pierna quietos, no más arriba del corazón. Quitale anillos, reloj y zapatos: se va a hinchar.' },
      { id: 'call', ...CALL, say: 'Al hospital ya: allá está el suero', more: 'Que no camine: cargalo. Llamá para saber dónde hay suero.' },
      { id: 'dont', act: 'still', no: ['Amarrar la pierna o el brazo', 'Cortar, chupar o sobar', 'Hielo, hierbas o guaro'], say: 'Nada de esto, aunque te lo digan', more: 'Marcá con un lapicero hasta dónde llega la hinchazón: le sirve al médico.', next: 'end' },
    ],
  },
  alacran: {
    title: 'Alacrán o abeja', line: 'También avispa', group: 'animal',
    steps: [
      { id: 'wash', act: 'wash', say: 'Lavá con agua y jabón', more: '¿Quedó el aguijón de la abeja? Raspalo con una tarjeta, sin apretarlo.' },
      { id: 'cold', act: 'wrap', no: ['Amarrar, cortar o chupar', 'Remedios caseros'], say: 'Hielo envuelto en una tela', more: 'Quitale los anillos si fue en la mano.' },
      { id: 'signs', act: 'sit', call: 'urgent', say: 'Al hospital si es un niño pequeño o un anciano', more: 'O si siente hormigueo en la boca, babea, le cuesta tragar, hablar o respirar, o se le mueven los ojos solos.', answers: [{ say: 'Solo le duele', to: 'end' }, { say: 'Se le hincha la cara', to: 'alergia/call' }] },
    ],
  },
  perro: {
    title: 'Lo mordió un perro', line: 'También un gato o un murciélago', group: 'animal',
    steps: [
      { id: 'wash', act: 'wash', minutes: 15, say: 'Lavá la herida 15 minutos, con agua y jabón', more: 'Aunque sea un rasguño. Eso mata el virus de la rabia.' },
      { id: 'press', act: 'wrap', say: 'Si sangra, apretá con una tela limpia' },
      { id: 'clinic', act: 'sit', say: 'Hoy mismo al centro de salud', more: 'Ahí deciden si necesita la vacuna contra la rabia. Cuando ya hay síntomas, no tiene cura.' },
      { id: 'dog', act: 'sit', say: 'Averiguá de quién es el perro', more: 'Que no lo maten: hay que mirarlo 10 días.', next: 'end' },
    ],
  },
  dengue: {
    title: 'Fiebre: puede ser dengue', line: 'Con dolor de ojos, de huesos o manchas', group: 'ill',
    steps: [
      { id: 'pill', act: 'fever', no: ['Aspirina', 'Ibuprofeno, diclofenaco o naproxeno', 'Inyecciones'], say: 'Para la fiebre, solo acetaminofén', more: 'La cantidad que dice la caja o el centro de salud.' },
      { id: 'drink', act: 'drink', say: 'Mucho líquido, descanso y mosquitero', more: 'Suero, agua, jugos, sopa. Ropa ligera. Y que lo vean en el centro de salud.' },
      { id: 'signs', act: 'fever', call: 'urgent', say: 'Con una sola de estas señales, al hospital ya', more: 'Dolor fuerte de barriga, vómitos que no paran, sangre en la nariz o las encías, mucho sueño o inquietud, mareo al pararse.' },
      { id: 'days', act: 'fever', say: 'Cuando baja la fiebre es cuando más hay que mirarlo', more: 'Casi siempre entre el tercer día y el séptimo.', next: 'end' },
    ],
  },
  suero: {
    title: 'Diarrea o vómitos', line: 'Cómo hacer suero en casa', group: 'ill',
    steps: [
      { id: 'mix', act: 'jar', say: '1 litro de agua, 6 cucharaditas de azúcar y media de sal', more: 'Agua limpia o hervida. Cucharaditas rasas: con más sal hace daño. Si tenés sobres de suero, mejor.' },
      { id: 'give', act: 'drink', say: 'A sorbos, cada vez que haga popó', more: 'Menos de 2 años: medio vaso. De 2 a 10: uno. Más grandes: lo que quieran. Si vomita, esperá 10 minutos y seguí más despacio.' },
      { id: 'food', act: 'drink', say: 'Que siga comiendo y mamando', more: 'El pecho, más seguido que antes.' },
      { id: 'signs', act: 'fever', call: 'urgent', say: 'Al médico si tiene los ojos hundidos o casi no orina', more: 'O si no puede beber, está muy dormido, llora sin lágrimas, hay sangre o tiene fiebre. Los bebés y los ancianos, antes.', next: 'end' },
    ],
  },
  calor: {
    title: 'Golpe de calor', line: 'Mucho sol o trabajo al sol', group: 'ill',
    steps: [
      { id: 'shade', act: 'cool', say: 'A la sombra, y quitale ropa', more: 'Que deje de trabajar ya.' },
      { id: 'wet', act: 'cool', say: 'Mojalo con agua fría y abanicalo', more: 'Paños fríos en el cuello, las axilas y las ingles. Si se puede, metelo en agua fría hasta el cuello.' },
      { id: 'signs', act: 'cool', call: 'urgent', say: '¿Está confundido, no suda o se desmaya? Llamá al {n}', more: 'Y seguí enfriándolo mientras llegan.', answers: [{ say: 'Está despierto', to: 'drink' }, { say: 'No responde', to: 'desmayo/open' }] },
      { id: 'drink', act: 'drink', say: 'Agua o suero, a sorbos', more: 'Si vomita, al hospital. Que hoy ya no trabaje.', next: 'end' },
    ],
  },
} as const satisfies Record<string, Guide>;
export type Topic = keyof typeof GUIDES;

/** What people say when it happens, written as in words/ask.ts: a weight, and the words that must all be there. */
export const AID_CUES: Record<Topic, readonly string[]> = {
  respira: ['8 no respira', '8 no esta respirando', '8 dejo respirar', '7 paro cardiaco', '7 paro corazon', '7 sin pulso', '6 no reacciona', '6 no responde', '6 masaje cardiaco', '6 reanima*', '6 rcp'],
  ahoga: ['7 ahoga*', '7 ahogando', '7 atragant*', '7 trago moneda', '7 se atoro', '7 atorado garganta', '7 algo garganta'],
  agua: ['9 ahog* rio', '9 ahog* mar', '9 ahog* agua', '9 ahog* piscina', '9 ahog* poza', '9 ahog* laguna', '9 ahog* lago', '9 ahog* playa', '7 saque agua'],
  sangra: ['7 sangr*', '7 hemorragia', '6 corto machete', '6 cortada', '6 cortadura', '6 herida', '6 desangr*'],
  pecho: ['8 dolor pecho', '8 duele pecho', '8 infarto', '7 ataque corazon', '7 aprieta pecho'],
  derrame: ['8 derrame', '8 cara torcida', '8 boca torcida', '7 torcio cara', '7 torcio boca', '7 no puede hablar', '7 embolia', '7 se le durmio lado', '7 no mueve brazo'],
  convulsion: ['8 convulsion*', '8 epilep*', '7 ataque epilep*', '7 temblando suelo', '6 le dio ataque'],
  desmayo: ['8 desmay*', '7 perdio conocimiento', '7 esta inconsciente', '6 se cayo mareo'],
  parto: ['9 parto', '9 rompio fuente', '9 esta naciendo', '8 va nacer', '8 viene bebe', '8 dolores parto', '8 contracciones'],
  alergia: ['7 alergi* fuerte', '7 hincho cara', '7 hinchando cara', '7 hincho boca', '7 hincho garganta', '6 anafila*', '4 ronchas', '4 alergia'],
  azucar: ['8 azucar baja', '8 bajo azucar', '7 hipoglucemia', '6 diabetic* tiembla', '6 diabetic* mareo'],
  golpe: ['7 accidente moto', '7 accidente carro', '7 choque', '7 choco', '7 golpe cabeza', '7 golpeo cabeza', '7 cayo techo', '7 cayo moto', '7 cayo arbol', '6 atropell*', '6 accidente', '6 caida fuerte'],
  quema: ['7 quem*', '7 quemadura', '7 agua caliente cayo', '7 aceite caliente'],
  corriente: ['8 electrocut*', '8 dio corriente', '8 toque electrico', '8 toco cable', '7 descarga electrica'],
  veneno: ['8 envenen*', '8 veneno', '8 intoxic*', '8 tomo cloro', '8 bebio cloro', '8 tomo pastillas', '8 tomo gas', '8 plaguicida*', '8 gramoxone', '8 trago pila'],
  culebra: ['8 culebra*', '8 serpiente*', '8 vibora*', '8 cascabel', '8 barba amarilla', '8 coral', '7 terciopelo'],
  alacran: ['7 alacran*', '7 escorpion*', '7 pico abeja', '7 picaron abejas', '7 avispa*', '6 abejas', '6 picadura'],
  perro: ['8 mordio perro', '8 mordida perro', '8 mordio gato', '8 mordio murcielago', '7 mordio', '7 mordida', '6 rabia'],
  dengue: ['7 dengue', '3 fiebre', '3 calentura', '6 zika', '6 chikungunya'],
  suero: ['3 diarrea', '6 suero', '3 vomit*', '6 deshidrat*'],
  calor: ['7 insolacion', '7 golpe calor', '7 mucho sol mareo', '6 insolad*'],
};

export const AID = {
  title: 'Primeros auxilios',
  line: 'Qué hacer mientras llega la ayuda, paso a paso y en voz alta. Funciona sin señal.',
  groups: { now: 'Ahora mismo', sudden: 'Le pasó de pronto', accident: 'Fue un accidente', animal: 'Fue un animal', ill: 'Está enfermo' } as Record<Group, string>,
  call: (n: string) => `Llamar al ${n}`,
  grave: (n: string) => `Si está grave, al ${n}`,
  tell: 'Decime qué pasó',
  telling: 'Te escucho…',
  untold: 'Eso no lo encontré. Buscalo abajo.',
  who: '¿Quién es?',
  next: 'Siguiente',
  dont: 'No hagás esto',
  voiceOn: 'Decirlo en voz alta',
  voiceOff: 'Callar la voz',
  gold: 'La figura dorada sos vos',
  seconds: (n: number) => `${n} segundos`,
  count: (n: number) => `Contar ${n} minutos`,
  countStop: 'Dejar de contar',
  left: 'Faltan',
  over: 'Ya pasó el tiempo',
  lasting: 'Lleva',
  stopped: 'Ya terminó',
  note: 'Anotar la hora',
  noted: 'Para contarle al médico',
  notedAt: (what: string, at: string) => `${what}: ${at}`,
  lasted: (what: string, how: string) => `${what}: duró ${how}`,
  minutes: (n: number) => `${n} ${n === 1 ? 'minuto' : 'minutos'}`,
  secondsLong: (n: number) => `${n} ${n === 1 ? 'segundo' : 'segundos'}`,
  and: ' y ',
  send: 'Mandárselo a alguien',
  sendTo: (name: string) => `Avisarle a ${name}`,
  sent: (lines: string) => `Esto pasó. Lo anoté con Yavaya:\n${lines}`,
  forget: 'Borrar',
  endTitle: 'Quedate con la persona',
  endLine: 'Hablale, abrigala y mirá a cada rato cómo respira. Lo hiciste bien.',
  again: 'Volver a la lista',
  breaths: '¿Sabés dar respiraciones?',
  breathsOn: 'Sí: 30 y 2',
  breathsOff: 'No: solo empujar',
  of: (n: number) => `de ${n}`,
  breathe: 'Dale aire',
  breatheHow: 'Tapale la nariz y soplá un segundo, hasta que suba el pecho.',
  breatheBaby: 'Tapale la boca y la nariz con tu boca. Soplos cortos.',
  swap: 'Cambien de persona, sin parar',
  swapLine: 'Cada 2 minutos, para que no se cansen los brazos.',
  recovers: 'Ya respira',
  arrived: 'Llegó la ayuda',
  going: 'Lleva',
  practice: 'Practicá el ritmo',
  practiceLine: 'Tus manos se van a acordar el día que haga falta.',
  practiceHow: 'Tocá la pantalla con dos dedos, como si empujaras el pecho. La figura dorada empuja con vos.',
  practiceHear: 'Escuchar el ritmo',
  practiceQuiet: 'Callar el ritmo',
  practiceRest: 'Tocá para empezar',
  pace: { slow: 'Más rápido', good: 'Así, justo así', fast: 'Más despacio' } as Record<'slow' | 'good' | 'fast', string>,
  perMinute: 'por minuto',
  goal: 'Entre 100 y 120',
  basis: 'De las guías 2025 de la Cruz Roja Internacional, la OMS y la OPS. Ayuda mientras llega el médico: no lo reemplaza.',
} as const;

/** What the scene says to who cannot see it. */
export const ACTS: Record<Act, string> = {
  check: 'Alguien arrodillado le toca los hombros a una persona acostada.', airway: 'Una mano en la frente y dos dedos bajo el mentón.', call: 'Alguien llama por teléfono junto a la persona.',
  press: 'Alguien empuja con las dos manos el centro del pecho.', breathe: 'Alguien le da aire boca a boca.', side: 'La persona está acostada de lado, con la rodilla de arriba doblada.', cough: 'Una persona tose.',
  blows: 'Alguien golpea la espalda de una persona inclinada.', thrusts: 'Alguien abraza por detrás a otra persona y jala con el puño.', babyCheck: 'Alguien le toca el pie a un bebé.', babyPress: 'Dos manos alrededor del pecho de un bebé.',
  babyBlows: 'Un bebé boca abajo sobre una pierna, y una mano en su espalda.', bleed: 'Alguien aprieta con las dos manos una pierna.', band: 'Alguien aprieta un torniquete en una pierna.', water: 'El agua corre sobre un brazo quemado.',
  wash: 'El agua corre sobre un brazo.', wrap: 'Un brazo envuelto en una tela.', snake: 'Una persona se aleja de una culebra.', still: 'La persona está acostada y quieta, con una pierna marcada.', headHold: 'Alguien sostiene la cabeza de una persona acostada.',
  seizure: 'Una persona convulsiona, con una almohada bajo la cabeza.', face: 'Una cara con un lado caído.', arms: 'Una persona levanta los brazos y uno se le cae.', sit: 'Una persona sentada en el suelo, apoyada, con la mano en el pecho.',
  buoy: 'Alguien le tira un salvavidas a una persona en el agua.', breaker: 'Alguien baja la cuchilla de la luz.', pen: 'Una persona se pone una inyección en el muslo.', fever: 'Una persona acostada con fiebre.', drink: 'Alguien le da de beber a una persona sentada.',
  cool: 'Alguien abanica a una persona acostada.', legs: 'Una persona acostada con las piernas en alto.', jar: 'Un litro de agua, seis cucharaditas de azúcar y media de sal.', labour: 'Una mujer de parto, parada, y alguien le soba la espalda.', birth: 'Una mujer de parto, sentada y apoyada, y alguien a su lado.', born: 'Una mamá con su bebé recién nacido sobre el pecho.', stay: 'Alguien se queda junto a la persona y le da la mano.',
  babyBreathe: 'Alguien le da aire a un bebé, tapándole la boca y la nariz con la suya.', babyThrusts: 'Dos manos alrededor del pecho de un bebé, y los pulgares empujan.',
};
