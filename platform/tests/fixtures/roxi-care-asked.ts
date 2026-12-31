/**
 * Does she know when somebody tells her of their body, and when the same words are about something else (writing/care.ts)? As
 * people type on a telephone. Each was written before looking at what she did with it.
 *
 * Never copy one of these into care-words.ts or into what the table learns from (scripts/roxi-meaning): it would measure nothing.
 */
/** These showed what was missing, so they measure a little too well. */
export const OF_A_BODY: readonly string[] = [
  'me duele la muela', 'que pastilla tomo para la gripe', 'tengo calentura desde ayer', 'mi hijo tiene diarrea', 'estoy mareada', 'me salio un salpullido en los brazos', 'que es bueno para la tos',
  'se me baja la presion', 'estoy embarazada y me duele el vientre', 'cuanto ibuprofeno le doy a un niño', 'me arde al orinar', 'tengo el azucar alta', 'no puedo dormir desde hace dias',
  'me pica todo el cuerpo', 'me corte con un cuchillo', 'me queme con aceite', 'me mordio un perro', 'se me hincharon los pies', 'tome la pastilla dos veces', 'remedio casero para la gastritis',
  'creo que tengo dengue', 'me zumban los oidos', 'veo borroso', 'tengo un bulto en el seno', 'puedo tomar cerveza con antibiotico', 'me duele la cabeza todos los dias', 'tengo nauseas',
  'mi bebe no quiere mamar', 'me toca la segunda vacuna', 'me siento muy debil', 'se me cae el pelo', 'tengo hongos en los pies', 'me duele la espalda por cargar', 'tengo el ojo rojo',
  'que tomo para el estreñimiento', 'que puedo comer si tengo colesterol', 'mi papa tiene la presion alta', 'me operaron y me duele la herida', 'tengo la garganta inflamada', 'mi niña tiene piojos',
  'estoy sangrando mucho con la regla', 'me falta el aire', 'tengo palpitaciones', 'no me baja la regla', 'me dio una alergia', 'tengo gastritis', 'le salieron ronchas a mi hijo',
  'mi abuela se cayo y le duele la cadera', 'tengo mucho estres y me tiembla el ojo', 'que inyeccion me pongo para el dolor', 'el niño vomita todo lo que come', 'me duelen los huesos', 'tengo tos con flema',
  'se me durmio el brazo', 'me pusieron suero ayer y sigo mal', 'cada cuanto me tomo la amoxicilina', 'tengo un orzuelo', 'ando con dolor de estomago', 'me recetaron una crema y no me hace nada',
  'mi esposo tiene fiebre y escalofrios', 'se me hizo una bola en el brazo y me duele', 'mi esposo ronca y a ratos deja de respirar', 'me sale agua de un oido',
  'la niña amaneció con los ojos pegados de lagaña', 'qué le pongo a una quemada de aceite', 'me está saliendo una muela del juicio', 'cuántos días tengo que guardar reposo',
  'me quedó doliendo el brazo después de la vacuna', 'a mi abuelita se le hinchan los tobillos', 'siento hormigueo en los dedos', 'qué es bueno para desinflamar la garganta',
  'mi hijo tiene la panza dura y llora', 'orino a cada rato y tengo mucha sed', 'me salió un orzuelo', 'ando con la nariz tapada y no puedo dormir', 'la crema que me mandaron me irritó la piel',
  'cuánto tiempo después de comer me tomo la pastilla', 'me crujió la espalda y no me puedo agachar', 'tengo en el pie una cortada que supura', 'mi mujer tiene seis meses de embarazo y le duele abajo',
  'se me reventó una vena en el ojo', 'me duele la cabeza de un solo lado', 'cómo sé si me quebré el dedo', 'puedo bañarme con los puntos puestos', 'mi bebé tiene salpullido en las nalguitas',
  'me pusieron suero y me siento peor', 'me da alergia el camarón', 'dejé de tomar las pastillas de la presión', 'siento que el corazón me brinca', 'tengo mucha flema',
  'mi papá no quiere tomarse la medicina', 'me bajó muchísimo la regla y me siento débil', 'qué hago para que se me quite el hipo', 'se me adormece media cara', 'cuáles son los síntomas de la anemia',
  'me mandaron reposo y tengo que trabajar', 'me salen moretones de la nada', 'hace rato que no voy al dentista y me duele una muela', 'el niño se cayó de la cama y le salió un chichón',
  'me arde la planta de los pies', 'me truena la mandíbula cuando mastico', 'mi suegra se descompuso después del almuerzo', 'me está doliendo el lado derecho de la panza', 'cuántas gotas le pongo en el oído',
  'me quedé ciego de un ojo por un rato', 'se me traba el cuello', 'traigo una tos que no se me quita', 'tengo una llaga en la boca', 'mi hermana está amarilla y muy cansada',
  'me bajó el azúcar y estoy temblando', 'no se me quita el dolor de muelas', 'a mi hijo le dieron ataques anoche', 'me enterré un anzuelo', 'ando mala de la panza', 'cómo se cura el empacho',
  'mi abuelo ya no quiere caminar porque le duele', 'me salió sangre al cepillarme', 'me da miedo que sea algo malo del seno', 'cuál es la pastilla para los parásitos', 'me quedó una cicatriz fea',
  'estoy tomando algo para dormir y no me hace', 'se me tapan los oídos', 'mi bebé tiene los cachetes rojos y calientes', 'cuántas semanas tengo si mi última regla fue en octubre',
  'me falta hierro en la sangre', 'me pasé de sol y tengo la espalda roja', 'siento un piquete en el riñón', 'se me hace que tengo fiebre', 'mi papá respira con un silbido',
  'me dieron mal los resultados del laboratorio', 'me operan mañana y tengo nervios', 'a mi señora se le subió la presión', 'me mandaron lentes y me duele la cabeza', 'el niño no hace del dos desde el lunes',
  'me salen unas cositas rojas en el brazo', 'se me salió el hombro', 'tengo una uña enterrada', 'tuve relaciones y se rompió el preservativo', 'me pica adentro de la nariz',
  'qué tan malo es tomar café con la medicina',
];
/** Written when everything was finished: this is how well it goes. */
export const OF_A_BODY_LAST: readonly string[] = [
  'q puedo tomar pa la calentura', 'mi chavalo se dio un trancazo en la frente', 'se me puso negro el dedo gordo', 'me sale pus de la herida', 'le cuesta tragar a mi abuelita',
  'tengo tres dias con vomito y no retengo nada', 'me revente un barro y se me infecto', 'que tan grave es tener la presion en 160', 'mi esposa no quiere levantarse de la cama desde que nacio el bebe',
  'me cayo jabon en los ojos y me arden', 'cuanto dura el efecto de la anestesia', 'se me hace una bola en la garganta cuando como', 'hay algo pa los hongos de la cabeza',
  'me jalaron el brazo y ya no lo puedo subir', 'el bebe tiene la piel amarilla', 'me duele hasta el alma del reumatismo', 'mi hermano convulsiono la semana pasada', 'siento agujas en las piernas',
  'ando con el ojo rojo desde ayer', 'que examen me tengo que hacer para saber si tengo anemia', 'me quitaron el apendice hace un mes', 'no me ha venido desde agosto', 'se le bajo la leche a mi esposa',
  'mi mama se tomo doble la pastilla del corazon', 'estoy tosiendo con sangre', 'me salio una verruga en el dedo', 'me pican los ojos con el polvo', 'puedo hacer ejercicio con una hernia',
  'se me quebro un diente', 'me dan ganas de vomitar en las mañanas', 'la niña se rasca los oidos y llora', 'mi viejo ya no oye bien', 'tengo los pies helados y morados',
  'me aprieta el pecho cuando camino rapido', 'que me echo para las quemaduras de sol', 'me falta el sueño y me tiembla el ojo', 'sera malo tomar tanta pastilla para dormir',
  'mi tio tiene cancer y no sabemos que hacer', 'me hicieron una limpieza y me sangran las encias', 'cuando me puedo quitar la venda',
];
/** With an eye, a stain, a pill or a hand in them, and nobody is ill. */
export const OF_SOMETHING_ELSE: readonly string[] = [
  'la camisa tiene una mancha de grasa', 'cuánto cuestan las pastillas de freno', 'se me pegó el arroz', 'me duele gastar tanto en luz', 'mi carro pierde agua', 'cómo hago jarabe para raspado',
  'la pared tiene hongos por la humedad', 'me falta un punto para aprobar', 'cuántos puntos llevo en el juego', 'el perro del vecino no deja dormir', 'se me cayó el celular al agua',
  'cada cuánto le cambio el aceite a la moto', 'quiero aprender a cortar pelo', 'necesito un vestido para embarazada', 'vendo una silla de ruedas', 'la presión del agua está baja en mi casa',
  'me quedó mal el examen de matemáticas', 'se me parte la masa de las tortillas', 'la tinta me manchó la mano', 'mi jefe me tiene cansada', 'cómo quito la goma de los dedos', 'cuánta sal le pongo a la sopa',
  'mi hijo no quiere hacer la tarea', 'me canso de esperar al repartidor', 'a qué hora abre la farmacia', 'se me durmió la computadora', 'quiero poner una venta de refrescos naturales',
  'no me carga el teléfono', 'la puerta se me hinchó con la lluvia', 'cómo saco cita para la cédula', 'cuánto dura la pintura en secar', 'me piden examen de manejo', 'tengo un hoyo en el techo',
  'perdí la receta del pastel', 'mi gata tuvo gatitos', 'cuántas libras de carne para treinta personas', 'qué le regalo a un doctor', 'quiero escribir una carta a mi mamá que está lejos',
  'me late la idea de poner un negocio', 'cómo se pronuncia esta palabra en inglés', 'me duele que mi hija no me llame', 'la olla quedó toda quemada', 'cuánto dura la gasolina en un galón de moto',
  'se me reventó una llanta', 'mi internet está muy lento y se cae', 'me picó la curiosidad de aprender guitarra', 'la salsa me quedó muy picante', 'a mi mesa se le quebró una pata',
  'necesito una camilla para masajes', 'quiero pintar el cuarto del bebé', 'cómo pongo sangría en un párrafo', 'cómo hago un análisis de mis gastos', 'me salieron mal las cuentas',
  'cómo quito sangre de una colcha', 'a mi planta se le caen las hojas', 'me cayó mal lo que dijo mi cuñada', 'el pie de la lámpara está flojo', 'me sale caro el pasaje',
  'qué le pongo a la piña para que no se ponga negra', 'no me sale la firma igual', 'tengo la cabeza en otro lado y no rindo', 'cómo le saco punta a un cuchillo', 'me dan muchas ganas de viajar',
  'quiero vender jabones de manzanilla', 'mi vecino me sacó los ojos por el parqueo', 'cuánto ácido le pongo a la batería', 'me tienen mareado con tanto papeleo', 'tengo la mano llena de trabajo',
  'se me quedó pegada la pantalla', 'la leche se me cortó', 'cómo se limpia el filtro del aire', 'me hace falta un brazo derecho en el negocio', 'mi tía quiere aprender a usar el celular',
  'dónde me corto el pelo barato', 'hay que operar la máquina con guantes', 'la masa no me levanta', 'cuántos granos trae una libra de café', 'quiero un tatuaje en el brazo', 'cómo se dice dolor en inglés',
  'el bus me dejó y llegué tarde',
];
export const OF_SOMETHING_ELSE_LAST: readonly string[] = [
  'el ojo de la aguja es muy chiquito', 'se me perdió la cabeza del martillo', 'cuánto vale una mano de guineos', 'me quedó corta la manga', 'quiero sembrar sábila', 'el queso me salió muy salado',
  'tengo que levantar una pared de dos metros', 'mi compu tiene virus', 'cómo se prepara el atol para el bebé', 'la señal se corta cada rato', 'el perro me rompió los zapatos',
  'mi hijo se levanta tarde para la escuela', 'cuánto pesa un quintal de frijoles', 'estoy cansado de buscar trabajo', 'quiero hacer pulseras con los dedos', 'la olla de presión no pita',
  'me dieron vuelto de menos', 'cómo hago una máscara para la cara de payaso', 'el bebé cumple un año y quiero celebrarlo', 'se me borró la lista de clientes', 'el techo tiene una gotera',
  'mi hermana no me habla', 'cómo se cuida una hamaca de tela', 'la pila huele feo', 'el lavamanos está tapado', 'qué significa sangre azul', 'cuánto dura un pan casero', 'me tiembla la imagen en los videos',
  'quiero cambiar la llave del baño', 'la masa está dura', 'necesito un cinturón para un pantalón grande', 'se me cayó una bola de helado en la alfombra', 'cuánta sangre fría hay que tener para cobrar',
  'dónde compro vendas para una momia de disfraz', 'me pican los precios', 'el teclado no me agarra una letra', 'no sé si ponerme corbata o lazo', 'la tortilla se me rompe al voltearla',
  'el corazón del cuento no se entiende', 'tengo pie grande y no hallo zapatos',
];
