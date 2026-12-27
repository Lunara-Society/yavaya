import type { PosterWords } from '.';

export const posterEs: PosterWords = {
  kinds: {
    sell: { button: 'Vender algo', example: { title: 'Nacatamales', line: 'Recién hechos, de cerdo y de pollo', price: 80, rows: [], foot: 'Escríbeme por WhatsApp · Te los llevo' } },
    menu: { button: 'Lista de precios', example: { title: 'Hoy en la cocina', line: '', price: '', rows: [['Gallo pinto con huevo', 60], ['Sopa de res', 120], ['Vigorón', 90], ['Cacao con leche', 35]], foot: 'De 11 a 3 · Frente al parque' } },
    service: { button: 'Ofrecer un servicio', example: { title: 'Arreglo tu lavadora', line: 'Voy a tu casa y te digo el precio antes de empezar.', price: '', rows: [], foot: 'Escríbeme por WhatsApp' } },
    notice: { button: 'Dar un aviso', example: { title: 'Cerrado por hoy', line: 'Volvemos mañana a las 8. Gracias por esperarnos.', price: '', rows: [], foot: '' } },
    event: { button: 'Invitar', example: { title: 'Kermés el domingo', line: 'Comida, música y juegos para los niños', price: 'Entrada libre', rows: [], foot: 'A las 4 de la tarde · Frente a la iglesia' } },
  },
  shapes: {
    status: { button: 'Estado de WhatsApp', hint: 'Alta, para estados e historias.' },
    post: { button: 'Publicación', hint: 'Para Facebook, Instagram y grupos.' },
    page: { button: 'Hoja para imprimir', hint: 'Tamaño carta, en PDF.' },
  },
  layouts: { arch: 'Portal', full: 'De lado a lado', frame: 'Con marco', block: 'Letras grandes' },
  palettes: { mango: 'Mango', achiote: 'Achiote', selva: 'Selva', lago: 'Lago', jamaica: 'Jamaica', noche: 'Noche', masa: 'Masa', papel: 'Papel' },
  credit: 'Hecho con Roxi · yavaya.lat',
  page: {
    title: 'Roxi te hace la imagen', description: 'Escribe qué vendes, pon tu foto y sale una imagen lista para WhatsApp, Facebook o imprimir. Gratis y sin cuenta.',
    h1: 'Roxi te hace la imagen', lead: 'Escribe, pon tu foto si quieres y llévatela lista para WhatsApp, Facebook o la pared. Gratis y sin cuenta.',
    kind: '¿Para qué es?', titleLabel: 'En letras grandes', line: 'Debajo, más pequeño', price: 'Precio', rows: 'Tu lista', rowsHint: 'Una cosa por línea, con su precio al final.', foot: 'Cómo o dónde te encuentran',
    photo: 'Tu foto', photoHint: 'Con luz de día y de cerca se ve mejor. Sin foto también queda bien.', choose: 'Poner una foto', change: 'Cambiar la foto', remove: 'Quitar la foto', light: 'Darle más luz', move: 'Mover la foto',
    layout: 'Diseño', palette: 'Color', shape: '¿Dónde la vas a poner?', ink: 'Con un color claro gasta menos tinta.',
    send: 'Mandar', save: 'Guardar la imagen', savePdf: 'Guardar en PDF', saved: 'Guardada en tu teléfono.', creditLabel: 'Dejar abajo «Hecho con Roxi»',
    private: 'Se hace en tu teléfono. Ni tu foto ni lo que escribes llega a Yavaya.', seen: 'Así queda: {text}',
  },
  trouble: { title: 'Falta lo principal: qué va en letras grandes.', photo: 'No pude abrir esa foto. Prueba con otra.', failed: 'No pude guardarla. Prueba otra vez.' },
  chat: { ready: 'Ya tengo tu imagen casi lista, con «{title}» en grande. Ábrela, pon tu foto si quieres y elige el color.', plain: 'Te hago la imagen. Escribe qué va en grande, pon tu foto si quieres y sale lista para WhatsApp, Facebook o imprimir.', button: 'Hacer mi imagen' },
  door: 'Hacerlo imagen',
};
