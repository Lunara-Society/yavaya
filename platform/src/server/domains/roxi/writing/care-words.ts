/**
 * The words by which people say that something is wrong with somebody's body (care.ts). They are written as in intents.ts:
 * "_" joins two words that go one right after the other, between the rest there may be up to two more, and "*" is any ending.
 * Nothing here is advice, and nothing of it is ever shown: it only tells who has to answer.
 */

/** One is enough: an illness, what it does to a body, what is taken for it, and who cures it. */
export const ILL = [
  'fiebre', 'calentura*', 'diarrea*', 'vomito*', 'vomita*', 'vomite', 'nausea*', 'mareo*', 'maread*', 'me_mareo', 'escalofrio*', 'calambre*', 'comezon', 'picazon', 'rasquera', 'sarpullido*', 'salpullido*', 'roncha*', 'ampolla*', 'moreton*', 'moretes', 'chichon*', 'orzuelo*', 'lagana*', 'flema*', 'mocos', 'tos', 'toser', 'tosiendo', 'gripe', 'gripa', 'catarro', 'resfriad*', 'resfrio', 'ronca', 'ronquid*',
  'empacho*', 'empachad*', 'mal_de_ojo', 'pasmo', 'llaga*', 'cicatriz', 'cicatrices', 'me_quede ciego', 'me_quede ciega', 'se_quedo ciego', 'se_quedo ciega', 'amigdalas', 'anginas', 'dieron ataques', 'dan ataques', 'dio un_ataque',
  'gastritis', 'agruras', 'acidez', 'reflujo', 'colitis', 'estrenid*', 'estrenimiento', 'palpitacion*', 'taquicardia', 'migrana*', 'jaqueca*', 'hipo', 'insomnio', 'hemorroide*', 'almorrana*', 'varices', 'hernia*', 'ulcera*', 'quiste*', 'tumor*', 'cancer', 'infeccion*', 'infectad*', 'se_me_infecto', 'se_le_infecto', 'inflamacion*', 'inflamad*', 'desinflamar', 'con_pus', 'tiene_pus', 'sale pus', 'supura*', 'alergia*', 'alergic*', 'asma', 'asmatic*', 'bronquitis', 'neumonia',
  'dengue', 'zika', 'chikungunya', 'malaria', 'covid', 'varicela', 'sarampion', 'paperas', 'tetano', 'lombrices', 'ameba*', 'parasitos', 'piojo*', 'sarna', 'caspa', 'diabet*', 'hipertens*', 'colesterol', 'trigliceridos', 'glucosa', 'azucar_alta', 'azucar_baja', 'azucar_en_la_sangre', 'presion_alta', 'presion_baja', 'presion_arterial', 'anemia', 'tiroides', 'epileps*', 'epileptic*', 'artritis', 'artrosis', 'osteoporosis', 'ciatic*', 'lumbago', 'torticolis', 'juanete*', 'verruga*', 'acne', 'espinilla*', 'unero*',
  'herida*', 'fractura*', 'esguince*', 'desgarre*', 'quemadura*', 'hemorragia*', 'sangrado*', 'hinchazon', 'embaraz*', 'prenatal', 'amamant*', 'no_quiere_mamar', 'dar_de_mamar', 'menstruacion', 'mi_regla', 'ultima_regla', 'condon*', 'preservativo*', 'menopausia', 'colico*', 'orina', 'orino', 'orinar', 'popo', 'prostata', 'vesicula', 'apendice', 'higado', 'sintoma*', 'enfermo', 'enferma', 'enferme', 'enfermos', 'enfermedad*', 'contagios*',
  'pastilla*', 'medicina*', 'medicamento*', 'antibiotico*', 'amoxicilina', 'ibuprofeno', 'acetaminofen', 'paracetamol', 'aspirina*', 'diclofenac*', 'omeprazol', 'losartan', 'enalapril', 'metformina', 'loratadina', 'insulina', 'jarabe*', 'pomada*', 'inyeccion*', 'inyecta*', 'dosis', 'vacuna*', 'recetaron', 'me_receto', 'le_receto', 'anticoncept*', 'suero', 'laxante*', 'purgante*', 'desparasit*', 'guard* reposo', 'reposo absoluto', 'mandaron_reposo', 'dieron_reposo', 'mandaron a_reposar', 'radiografia*', 'ultrasonido*', 'quimioterapia', 'cirugia*', 'me_operaron', 'lo_operaron', 'la_operaron', 'me_van_a_operar', 'me_operan', 'examen* de_sangre', 'examen* de_orina', 'examen* del_azucar',
  'dentista*', 'ginecolog*', 'pediatra*', 'dermatolog*', 'cardiolog*', 'oculista*', 'oftalmolog*', 'urolog*', 'neurolog*', 'a_que_medico', 'a_que_doctor', 'que_medico', 'que_doctor', 'me_dijo_el_doctor', 'me_dijo_el_medico', 'el_doctor me_dijo', 'el_medico me_dijo', 'al_doctor', 'al_medico', 'cita_medica', 'cita con_el_doctor', 'cita con_el_medico',
  'muela*', 'una_quemada', 'me_enterre_un', 'me_enterre_una', 'me_clave_un', 'me_clave_una', 'me_corte con_un', 'me_corte con_una', 'me_queme con', 'me_siento debil', 'se_siente debil', 'reuma*', 'cuesta tragar', 'puedo tragar', 'puede tragar', 'convulsi*', 'trancazo', 'no_oye', 'veo_borroso', 'veo_doble', 'veo_nublado', 'no_oigo', 'me_quede_sin_voz', 'da_vueltas la_cabeza', 'no_puedo_dormir', 'no_he_podido_dormir', 'sin_dormir_bien', 'tengo_puntos', 'puntos_puestos', 'quitan los_puntos', 'quitan_los_puntos', 'se_cayo de_la_cama', 'me_duele_mucho', 'me_duele_aqui', 'me_duele_todo', 'le_duele_mucho', 'no_me_baja', 'no_me_ha_bajado', 'me_bajo la_regla', 'me_vino la_regla', 'dolor de_la_regla', 'dolor de_regla', 'ojos_rojos', 'ojo_rojo', 'ojos_amarillos', 'panza_dura', 'barriga_dura', 'estomago_duro', 'panza la_tiene_dura', 'nariz_tapada',
];

/** Parts of a body. One of them and one of `WRONG` make it clear: "se le hinchan los tobillos", and not "la puerta se me hinchó". */
export const BODY_PARTS = [
  'cabeza', 'ojo', 'ojos', 'vista', 'parpado*', 'oido*', 'oreja*', 'nariz', 'boca', 'labio*', 'lengua', 'diente*', 'encia*', 'garganta', 'cuello', 'nuca', 'hombro*', 'brazo*', 'codo*', 'mano', 'manos', 'muneca', 'dedo*', 'una_una', 'pecho*', 'seno', 'senos', 'busto', 'axila*', 'espalda', 'cintura', 'cadera*', 'costilla*', 'panza', 'pancita', 'barriga', 'estomago', 'vientre', 'ombligo', 'ingle', 'nalga*', 'nalguita*', 'pierna*', 'muslo*', 'rodilla*', 'pantorrilla*', 'tobillo*', 'pie', 'pies', 'talon*', 'piel', 'la_cara', 'mi_cara', 'su_cara', 'media_cara', 'cabello', 'pelo', 'corazon', 'rinon*', 'pulmon*', 'hueso*', 'vena*', 'sangre', 'cuerpo', 'testiculo*', 'vagina', 'pene', 'ovario*', 'matriz', 'vejiga', 'quijada', 'mandibula', 'musculo*',
];
export const WRONG = [
  'duele*', 'doli*', 'dolor*', 'mal_de', 'mal_del', 'mala_de', 'mala_del', 'malo_de', 'malo_del', 'enterrada', 'encarnada', 'adolorid*', 'arde', 'arden', 'ardor', 'pica', 'pican', 'hinch*', 'inflam*', 'sangra*', 'sangrando', 'zumba*', 'irrit*', 'adorme*', 'se_me_durmio', 'se_me_duerme*', 'hormigue*', 'crujio', 'cruje*', 'truena*', 'me_torci', 'se_torcio', 'torcid*', 'me_doble', 'se_doblo', 'quebre', 'quebro', 'quebrad*', 'golpe', 'golpee', 'me_corte', 'se_corto', 'cortada*', 'me_queme', 'se_quemo', 'quemada*', 'me_raspe', 'se_raspo', 'lastim*', 'bulto*', 'bola', 'bolita*', 'pelota', 'mancha', 'manchas', 'grano', 'granos', 'lunar', 'entumid*', 'acalambr*', 'tiembla*', 'temblor*', 'pesan', 'se_me_cae*', 'se_le_cae*', 'reventada', 'se_me_revento', 'se_le_revento', 'me_sale', 'me_salen', 'me_salio', 'me_salieron', 'le_sale', 'le_salen', 'le_salio', 'le_salieron', 'me_llora*', 'le_llora*', 'reseca*', 'brinca', 'acelera*', 'late', 'no_puedo_mover', 'no_mueve', 'no_la_puedo_mover', 'no_lo_puedo_mover', 'se_me_pela', 'me_clave', 'me_enterre', 'se_me_tapa*', 'se_le_tapa*', 'se_me_metio', 'se_le_metio', 'se_me_parte', 'pegados', 'sangre_en', 'debil*',
];
/** These are about a body, whatever else the message speaks of. */
export const ANYWAY = ['me_mordio', 'le_mordio', 'lo_mordio', 'la_mordio', 'me_pico_un', 'me_pico_una', 'le_pico_un', 'le_pico_una', 'me_picaron los', 'me_picaron las'];
/** Only when she has nothing else: somebody sad says it too, and then she listens to them. */
export const UNWELL = ['me_siento mal', 'me_siento peor', 'se_siente mal', 'no_me_siento_bien', 'no_se_siente_bien', 'no_quiere_comer', 'me_canso_mucho'];

/** With one of these, the same words are about something else: "pastillas de freno", "un vestido para embarazada", "una exposición sobre el dengue". */
export const ELSEWHERE = [
  'perr*', 'gat*', 'mascota*', 'cachorr*', 'vaca*', 'ternero*', 'caballo*', 'gallina*', 'cerdo*', 'chancho*', 'conejo*', 'plantas', 'mi_planta', 'una_planta', 'cultivo*',
  'carro*', 'moto*', 'freno*', 'llanta*', 'motor*', 'bateria*', 'compu*', 'celular*', 'telefono*', 'pantalla*', 'app', 'pagina*', 'archivo*', 'impresora*', 'lavadora*', 'refri*', 'licuadora*', 'agua_de_la_llave', 'del_agua',
  'ropa', 'vestido*', 'camis*', 'pantalon*', 'falda*', 'sabana*', 'mantel*', 'zapato*', 'tela*', 'costura*', 'mueble*', 'pared*', 'techo*', 'puerta*', 'segunda_mano', 'mesa*', 'silla*',
  'tarea*', 'exposicion*', 'exponer', 'ensayo*', 'cuento*', 'historia*', 'poema*', 'cancion*', 'discurso*', 'carta*', 'mensaje*', 'correo*', 'anuncio*', 'cartel*', 'rotulo*', 'letrero*', 'logo*', 'video*', 'foto*', 'imagen*', 'diseno*', 'dibuj*', 'invitacion*', 'aviso*', 'personaje*', 'novela*', 'guion*', 'curso*', 'clase*', 'estudiar', 'carrera', 'examen_de_matematica*', 'campana*', 'charla*',
  'vendo', 'vender', 'venta*', 'negocio*', 'tienda*', 'publicar', 'cliente*', 'pedido*', 'comprador*', 'raspado*', 'pulperia*', 'farmacia*',
  'despid*', 'despedid*', 'jefe*', 'jefa*', 'patron*', 'contrato*', 'permiso*', 'derechos', 'tengo_derecho', 'derecho_a', 'ley', 'demanda*', 'constancia*', 'incapacidad*', 'alquil*', 'seguro_social', 'inss', 'trabajo', 'empleo',
  'escuela*', 'colegio*', 'maestr*', 'profe*', 'empleado*', 'encargado*',
  'ruido*', 'bulla', 'vecin*', 'musica',
  'perdi mi_embarazo', 'como_le_digo', 'como_les_digo', 'como_se_lo_digo', 'contarle', 'turnarnos', 'entre_hermanos', 'entre_todos',
];

/** Somebody is sad, and says it with the words of a body or of a family: they are listened to, and not sent to a doctor. Whoever may hurt themselves is heard before any of this (`FIRST` in intents.ts). */
export const SORROW = [
  'corazon_roto', 'roto el_corazon', 'rompio el_corazon', 'rompieron el_corazon', 'partido el_corazon', 'duele el_alma', 'duele_la_vida', 'mal_de_animo', 'nadie_me_quiere', 'a_nadie_le_importo', 'ya_no_me_quiere', 'me_traiciono', 'me_engano mi', 'no_paro_de_llorar', 'lloro todas_las_noches', 'lloro todos_los_dias', 'ganas_de_llorar', 'agonizando', 'de_luto',
  'me_siento vaci*', 'me_siento culpable', 'me_siento inutil', 'me_siento un_fracaso', 'me_siento un_estorbo', 'me_siento triste', 'me_siento deprimid*', 'me_siento muy_sol*', 'me_siento_sol*', 'me_siento abandonad*', 'me_siento invisible', 'me_senti_mal', 'da_tristeza', 'un_mal_momento', 'que_hacer con_mi_vida', 'sin_nadie', 'nadie_se_acordo', 'estoy triste', 'estoy deprimid*', 'muy_triste',
  'murio_mi', 'se_murio mi', 'se_me_murio', 'se_nos_murio', 'fallecio', 'enterramos a', 'extrano_a', 'extrano mucho', 'perdi a_mi_hij*', 'perdi a_mi_mama', 'perdi a_mi_papa', 'perdi a_mi_bebe', 'perdi mi_embarazo', 'perdi el_bebe', 'esta en_el_cielo', 'desde_que se_fue mi', 'ya_no_esta con_nosotros', 'se_nos_fue',
  'hace_falta mi_mama', 'hace_falta mi_papa', 'hace_falta mi_hij*', 'hace_falta mi_abuel*', 'hace_falta mi_espos*', 'hace_falta mi_herman*', 'me_dejo mi_espos*', 'me_dejo mi_marido', 'me_dejo mi_novi*', 'me_dejo mi_pareja', 'me_dejo mi_mujer',
];

/** Whole ways of telling it. A message that means almost the same as one of these is about a body too, whatever its words are. */
export const TELLING = [
  // What hurts, itches, swells or bleeds.
  'me duele un diente|me duele la cintura|me duele el cuello al voltear|me duele el hombro|me duele todo el cuerpo|me duelen las rodillas al caminar|dolor de oído|dolor de espalda baja|dolor de garganta|tengo la garganta inflamada',
  'me arde la garganta|me arden los ojos|me arde el estómago cuando como|me pica la cabeza|me pica la espalda|tengo comezón|se me inflamó el pie|se me hinchó la cara|me pesan las piernas|me crujen las rodillas',
  'me salió una bolita en el cuello|tengo un bulto en la axila|siento una bolita en el pecho|me creció un lunar|me salieron granos en la cara|me salió un grano con pus|me salieron manchas blancas en la piel|se me parte la piel|tengo la piel seca y me pica',
  'me sale sangre de la nariz|me sangran las encías|sangre en la orina|sangre en el popó|me zumba un oído|no oigo de un oído|veo nublado|me lloran los ojos|se me metió algo en el ojo|me quedé sin voz',
  // Fevers, stomachs, colds.
  'amanecí con gripe|tengo catarro|tengo tos con flema|tengo escalofríos|tengo temperatura|a qué temperatura es fiebre|tengo el cuerpo cortado|creo que tengo dengue|me dio covid|me dio varicela|cuánto dura una gripe|es contagioso lo que tengo',
  'tengo el estómago revuelto|tengo acidez|me da acidez|tengo gases y el estómago inflamado|vomité toda la noche|tengo náuseas|tengo diarrea desde anoche|no he podido ir al baño|estoy estreñida|me cayó mal la comida|me hace daño la leche',
  // Blows, wounds and animals.
  'tengo una herida infectada|se me infectó la uña|me doblé el tobillo|me torcí la muñeca|me caí y no puedo mover la mano|me lastimé la rodilla|me quebré un dedo|me di un golpe en la cabeza|me cayó algo pesado en el pie|me clavé un clavo',
  'me quemé la mano con la plancha|me corté el dedo cocinando|se me abrió la herida|tengo puntos y no sé cuándo me los quitan|me mordió un gato|me mordió un perro|me picó una avispa y se me hinchó|me picó una araña|me picaron los zancudos y se me inflamó',
  // How they feel.
  'me mareo cuando me levanto|me da vueltas la cabeza|me dan calambres|se me duermen las manos|me tiembla la mano|me late rápido el corazón|me canso mucho al caminar|me cuesta respirar de noche|estoy cansada todo el tiempo|me siento sin fuerzas',
  'no puedo dormir en las noches|llevo semanas sin dormir bien|me dan ataques de pánico|té para los nervios|bajé de peso sin querer|quiero bajar de peso, qué dieta hago|se me está cayendo el cabello|sudo mucho de noche',
  // Children.
  'mi hija tiene tos y mocos|mi hija no quiere comer y está decaída|el bebé está muy caliente|mi bebé tiene vómito|mi bebé vomita la leche|mi bebé no quiere el pecho|mi niño tiene el estómago suelto|a mi hija le duele el oído|mi niño tiene lombrices|mi hijo se rasca mucho la cabeza|cuándo llevo al niño al doctor',
  // Women.
  'me vino la regla dos veces|tengo un atraso|no me ha bajado|creo que estoy embarazada|qué puede comer una embarazada|mi bebé se mueve poco en la panza|cómo quito el dolor de la regla|tengo cólicos|pastillas para no quedar embarazada|tengo flujo y me pica|me dan calores por la menopausia',
  // What does not go away.
  'mi papá es diabético|me salió alta el azúcar|me salió alto el colesterol|qué como si tengo la presión alta|dieta para la diabetes|qué comida es mala para los riñones|tengo asma|tengo anemia|tengo problemas de la tiroides|tengo una hernia|tengo piedras en la vesícula|infección de orina',
  'me duele cuando voy al baño|qué crema es buena para los hongos|qué hierba es buena para el riñón|mi mamá toma medicina para el corazón',
  // Medicines, vaccines and doctors.
  'qué jarabe le doy|cuántas pastillas puedo tomar|cada cuántas horas se toma esta medicina|cada cuánto se toma el antibiótico|qué dosis le toca al niño|se me olvidó tomar la pastilla|para qué sirve esta medicina|esta pastilla me cayó mal|tomé una medicina vencida|puedo mezclar estas medicinas',
  'la medicina no me hace efecto|el doctor me recetó una pomada y sigo igual|la inyección me dejó morado|dónde me ponen una inyección|me toca vacuna|qué vacuna le toca a mi hijo|a qué médico voy|necesito un dentista|cómo saco cita con el doctor',
  'me sacaron una muela|me operaron hace una semana|me hicieron un examen de sangre y no lo entiendo',
  // And more of everything.
  'me duele la quijada al abrir la boca|me duelen los ojos con la luz|me duele la planta del pie al pisar|me duele abajo del ombligo|le duele el costado a mi mamá|me está doliendo la espalda desde ayer',
  'me dolió toda la noche la muela|me duele al tragar|me duele cuando respiro hondo|me duele cuando orino|me salió una pelota en el cuello|se me puso morada la uña|se me puso roja la piel con el sol',
  'tengo un hueso salido|tengo el dedo hinchado|amanecí con la cara hinchada|se me hinchan los pies en la tarde|se me hinchó la mano después del golpe|tengo la lengua blanca|tengo llagas en la lengua',
  'me salen fuegos en los labios|no se me quita la tos|no se me baja la fiebre|no se me cierra la herida|no se me quita la picazón|no se me baja lo hinchado|no aguanto el dolor|no aguanto la comezón',
  'no me puedo agachar|no puedo levantar el brazo|no puedo doblar la rodilla|no puedo tragar|no siento los dedos|no veo de lejos|no escucho de este lado|mi hijo tiene ojeras y está pálido',
  'mi niña está caliente y llora|mi niño no ha hecho popó en tres días|el bebé devuelve todo|el bebé tiene la cabeza muy caliente|el bebé llora mucho y se encoge|mi nieto se tragó una moneda',
  'mi niño amaneció con el ojo hinchado|a la niña le salieron puntitos rojos|al niño le sangra la nariz|mi abuela se olvida de las cosas|mi abuela camina con dificultad|mi abuelo tiembla mucho',
  'mi mamá se descompensó|mi papá se puso pálido y frío|mi papá se quedó tieso de un lado|a mi tía le dio parálisis facial|mi suegro tiene llagas de estar acostado|mi mamá se cayó y no se puede parar',
  'ando mal del estómago|ando con el estómago flojo|ando mala de la gripe|ando malo de la garganta|me agarró una gripe fuerte|me agarró un dolor en la cintura|me pegó un aire en el cuello|me dio un aire',
  'me dio un calambre en la pierna|me dio soltura|me dio dengue otra vez|me dio pasmo|tengo empacho|le hicieron mal de ojo al niño|curar el empacho|está empachado el niño|tiene mollera caída',
  'qué me tomo para el dolor de cabeza|qué me pongo en la quemada|qué me echo en los hongos de los pies|qué le doy para la calentura|qué le unto al niño en el pecho|qué tomo para dormir|qué tomo para los nervios',
  'qué es bueno para la anemia|qué es bueno para la próstata|qué es malo para el hígado|qué remedio casero hay para la tos|cada cuánto se pone la insulina|cuánto acetaminofén le doy a una niña de tres años',
  'cuántas cucharadas del jarabe|me puedo tomar dos pastillas juntas|puedo tomar cerveza con el antibiótico|se puede partir la pastilla|se me acabó el tratamiento|se me olvidó la inyección de este mes',
  'dejé el tratamiento|me tomé la pastilla dos veces|se me venció la vacuna|me salió positivo el examen|me salió positiva la prueba de embarazo|los exámenes me salieron malos|tengo los glóbulos bajos',
  'tengo las plaquetas bajas|tengo el hierro bajo|me encontraron un quiste|me encontraron azúcar|me diagnosticaron hipertensión|me detectaron un soplo|qué significa este resultado del examen de sangre',
  'qué quiere decir hemoglobina baja|cuántas semanas de embarazo tengo|me falla la regla|mi última regla fue el mes pasado|se me rompió el condón|se nos rompió el condón|me tomé la pastilla del día siguiente',
  'me arde al tener relaciones|me duele al tener relaciones|sangro después de tener relaciones|tengo mucho flujo con mal olor|me bajó sangre estando embarazada|ya me toca dar a luz',
  'me duelen los pechos al dar de mamar|se me sube la presión|se me baja la presión|se me subió el azúcar|se me bajó el azúcar|tengo la presión en catorce|tengo el azúcar en doscientos',
  'me siento temblorosa y con sudor frío|me falta fuerza en las piernas|me quedo dormido en todo lado|me ahogo al subir las gradas|me silba el pecho|respira con ruido|ronca muy fuerte y se despierta ahogado',
  'se me salió un hueso|se me zafó el dedo|me zafé el hombro|me jalé un músculo|me cayó aceite caliente en el brazo|me cayó cloro en el ojo|me cayó ácido en la mano|me machuqué el dedo con la puerta',
  'me pinché con una aguja|me clavé una espina|me raspé las rodillas en la caída|me pegué en la cabeza|me descalabré|me corté con un vidrio|me corté con la lata|me picó algo y se me puso duro',
  'a qué especialista voy por el dolor de huesos|qué médico ve los riñones|dónde atienden gratis los ojos|dónde ponen la vacuna del tétano|dónde me hacen un ultrasonido|dónde hacen la citología',
  'necesito que me vea un doctor|cuánto se guarda de reposo por una cesárea|cuándo me puedo bañar después de la operación|cuándo me quitan el yeso|me siento muy mal del cuerpo|siento el cuerpo pesado',
  'siento frío y calor|siento un nudo en el estómago|siento que me falta el sueño|siento palpitaciones en la noche|me duermo y me despierto cansada|no he dormido nada en tres días|me despierto con dolor de cabeza',
  'se me seca mucho la boca|sudo frío|se me cae mucho el cabello al bañarme|me crecen vellos en la cara|tengo mal olor en los pies',
].join('|').split('|');
