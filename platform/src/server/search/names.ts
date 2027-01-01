/**
 * The same thing has one name in Managua, another in San José and another in English, and an ad has only the one its owner used.
 *
 * One line is one thing: any of its names finds the others. After "|" come the names in English, which find ads too but are not
 * read back to somebody who writes in Spanish. A "~" is for what is done with a thing, and not a thing. After ">" come kinds of it: "ropa" finds a blouse, and "blusa" does not find
 * all clothes. "_" joins the words of one name. Written as they are read back on the page, accents and all: the words are compared without them.
 */
export const THINGS: readonly string[] = [
  // The house.
  'refrigeradora refri refrigerador nevera frigo frigorífico heladera | fridge refrigerator',
  'congelador freezer congeladora frizer', 'cocina estufa cocineta | stove cooker', 'horno | oven', 'microondas microonda | microwave', 'licuadora | blender',
  'lavadora lavarropas | washer washing_machine', 'secadora | dryer', 'plancha | iron', 'abanico ventilador | fan', 'aire_acondicionado split minisplit climatizador | air_conditioner air_conditioning',
  'televisor tele televisión tv pantalla smart_tv', 'parlante bocina altavoz | speaker', 'cama | bed > camarote litera', 'camarote litera | bunk_bed', 'colchón colchoneta | mattress',
  'cuna moisés | crib', 'ropero closet armario guardarropa chifonier | wardrobe', 'gavetero cómoda cajonera | dresser drawers', 'sofá sillón sofá_cama | couch',
  'mueble | furniture > sofá sillón ropero armario mesa silla estante gavetero cómoda cama comedor juego_de_sala escritorio', 'silla | chair', 'mecedora silla_abuelita | rocking_chair', 'mesa | table', 'escritorio | desk',
  'estante librero repisa | shelf bookcase', 'espejo | mirror', 'lámpara | lamp', 'cortina | curtain', 'alfombra | rug carpet', 'cobija colcha frazada manta edredon | blanket', 'almohada | pillow', 'hamaca | hammock',
  'olla cazuela | pot', 'puerta | door', 'ventana | window', 'portón | gate', 'cerradura chapa | lock', 'escalera | ladder', 'máquina_de_coser | sewing_machine',
  // Telephones, computers and light.
  'celular teléfono cel móvil | smartphone cellphone phone', 'cargador | charger', 'audífono auricular | headphones earphones earbuds', 'computadora computador compu ordenador pc | computer > laptop portátil', 'laptop portátil computadora_portatil notebook',
  'tablet tableta > ipad', 'impresora | printer', 'cámara | camera', 'consola consola_de_juegos | console > playstation ps3 ps4 ps5 xbox nintendo', 'batería acumulador | battery', 'generador planta_eléctrica | generator', 'panel_solar placa_solar | solar_panel',
  // Getting about.
  'carro auto coche automóvil vehículo | car', 'vehículo | vehicle > carro moto camioneta camión microbus', 'coche carriola cochecito | stroller', 'moto motocicleta | motorcycle motorbike > scooter motoneta', 'camioneta pickup pick_up troca suv', 'camión | truck', 'microbus buseta minivan van', 'bus autobús | bus',
  'mototaxi caponera tuk_tuk torito', 'bicicleta bici cicla | bicycle bike', 'llanta neumático | tire tyre', 'casco | helmet', 'repuesto refacción autoparte | spare_part', 'lancha bote panga | boat', 'remolque trailer', 'viaje raid aventón jalón | ride',
  // A place to live, sow or sell.
  'casa vivienda | house home', 'apartamento apto departamento depa condominio | apartment flat condo', 'cuarto habitación recámara dormitorio pieza | room bedroom', 'terreno lote parcela | land lot plot', 'finca quinta hacienda rancho | farm ranch', 'local local_comercial', 'bodega | warehouse',
  '~alquiler alquilar alquilo alquila alquilan alquilado renta rento rentar rentan arriendo arrendar arriendan | rent rental',
  // To build and to mend.
  'zinc lámina lámina_de_zinc', 'cemento | cement', 'arena | sand', 'varilla hierro | rebar', 'bloque block', 'ladrillo | brick', 'madera tabla | wood lumber', 'pintura | paint', 'tanque tinaco rotoplas | water_tank', 'gas tanque_de_gas cilindro_de_gas | propane', 'herramienta | tool > taladro martillo sierra esmeril soldadora desarmador compresor',
  'taladro | drill', 'esmeril pulidora amoladora esmeriladora | grinder', 'motosierra | chainsaw', 'soldadora máquina_de_soldar | welding_machine', 'compresor | compressor', 'desarmador destornillador atornillador | screwdriver', 'carretilla | wheelbarrow', 'pala | shovel',
  // To wear.
  'ropa | clothes clothing > camisa camiseta pantalón jean blusa vestido falda short chaqueta suéter uniforme', 'uniforme | uniform', 'camiseta playera remera | tshirt t_shirt', 'camisa | shirt', 'blusa | blouse', 'pantalón jean | pants trousers', 'short pantaloneta bermuda', 'vestido | dress', 'falda enagua | skirt',
  'chaqueta chamarra chumpa campera | jacket', 'suéter sudadera abrigo | sweater hoodie', 'zapato calzado | shoe > tenis sandalia chinela bota tacón', 'tenis zapatilla zapato_deportivo | sneaker', 'chinela sandalia chancla chancleta | sandal flip_flop', 'bota | boot', 'bolso cartera bolsa | purse handbag',
  'mochila bulto salveque | backpack', 'lente anteojo gafa | glasses eyeglasses', 'reloj | watch', 'gorra cachucha', 'anillo | ring', 'collar cadena | necklace', 'arete arito pendiente | earring', 'pulsera brazalete | bracelet', 'oro | gold', 'joya joyería | jewelry', 'perfume colonia fragancia', 'maquillaje cosmético | makeup',
  // Children.
  'andadera andador', 'juguete | toy > muñeca carrito pelota peluche', 'muñeca | doll', 'pelota balón bola | ball', 'pañal pampers | diaper', 'biberón pacha mamila | baby_bottle', 'silla_de_carro silla_para_carro | car_seat', 'corral corralito | playpen', 'silla_de_ruedas | wheelchair',
  // Animals and what the land gives.
  'perro perrito cachorro | dog puppy', 'gato gatito | cat kitten', 'comida_para_perro comida_para_gato alimento_para_mascota | dog_food cat_food pet_food', 'cerdo chancho cochino marrano puerco tunco | pig', 'ganado res | cattle > vaca novillo novilla toro ternero vaquilla', 'vaca novilla vaquilla | cow', 'ternero becerro | calf', 'caballo yegua potro | horse', 'gallina ponedora | hen', 'pollo | chicken',
  'chompipe chumpipe pavo jolote | turkey', 'cabra chivo pelibuey | goat', 'conejo | rabbit', 'huevo | egg', 'queso cuajada quesillo | cheese', 'frijol | bean', 'maíz | corn', 'arroz | rice', 'plátano | plantain', 'banano guineo | banana', 'aguacate | avocado', 'café | coffee', 'miel | honey', 'tomate jitomate | tomato', 'cebolla | onion', 'yuca | cassava', 'naranja', 'limón | lemon lime', 'mango', 'piña | pineapple', 'sandía | watermelon', 'papaya', 'leña | firewood', 'carbón | charcoal', 'pan | bread', 'tortilla', 'tamal nacatamal | tamale', 'pizza', 'semilla | seed', 'abono fertilizante | fertilizer', 'pastel queque torta | cake',
  // What people do.
  'plomero fontanero plomería fontanería | plumber', 'electricista | electrician', 'albañil constructor maestro_de_obra albañilería | builder mason', 'carpintero carpintería ebanista | carpenter', 'pintor | painter', 'soldador herrero soldadura | welder', 'mecánico mecánica taller_mecánico | mechanic', 'jardinero jardinería | gardener',
  'costurera modista sastre costura | seamstress tailor', 'niñera nana | babysitter nanny', 'doméstica empleada_doméstica asistente_del_hogar | maid housekeeper', 'limpieza aseo | cleaning', 'mesero camarero salonero | waiter waitress', 'cocinero | cook chef', 'chofer conductor motorista | driver', 'vigilante guarda guardia | security_guard',
  'peluquero barbero estilista peluquería barbería salón_de_belleza | barber hairdresser', 'uña manicure manicura acrílica pedicure | nails', 'mudanza flete acarreo | moving', 'mandado domicilio envio repartidor | delivery', '~clase curso tutoría lección | class course lesson tutor', '~trabajo empleo chamba vacante plaza | job', 'vendedor dependiente | salesperson',
  'cajero | cashier', 'ayudante asistente auxiliar | helper assistant', 'contador contabilidad | accountant', 'abogado notario | lawyer', '~reparación reparar reparo arreglo | repair', '~gratis regalado | free', '~perdido extraviado | lost', 'libro | book', 'guitarra | guitar',
];

/** Words that ask, join or say hello. They are not what is looked for, and an ad rarely has them. */
export const LITTLE = new Set((
  'a al algo algun alguna algunas alguno algunos ando aqui asi buenas buenos busco buscaba buscamos buscando buscar casi cerca como compra comprar compraria compro con cosa cosas cual cuales cualquier dame de del desde donde e el ella en entre es esa ese eso esta estan estar este esto estoy favor hasta hay hola ' +
  'la las le lo los mas me menos mi mis muy necesitamos necesitar necesito o ocupo para pa pero por porfa porfavor pues q que quien quiero quisiera se sea sean ser si son su sus tal tenga tengan tener tiene tienen tipo tu u un una unas uno unos urge urgente usted ustedes venda vende vendan venden vender vendo vendiendo venta ventas ver vos x y ya yo ' +
  'cuanto cuanta cuantos cuantas cuesta cuestan vale valen precio precios ' +
  'an and any are at between buy buying by do find for from get i im in is it like look looking me my near need of on or please sale sell selling some something stuff that the there things to want with you your how much cost costs price prices worth'
).split(' '));
