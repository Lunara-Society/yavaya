import type { GreetingWords } from './index';

export const greetingEs: GreetingWords = {
  occasions: {
    birthday: {
      button: 'Cumpleaños', rows: [{ text: 'Feliz', size: 'small' }, { text: 'cumpleaños', size: 'small' }], who: '¿Quién cumple años?', example: 'María', file: 'feliz-cumple',
      messages: ['Que este año te traiga todo lo bueno que tú das.', 'Te quiero mucho. Que la pases como te gusta.', 'Que Dios te dé salud y muchos años más.', 'Hoy se celebra que naciste. Gracias por estar.'],
    },
    newyear: {
      button: 'Año Nuevo', rows: [{ text: 'Feliz', size: 'small' }, { text: '{year}', size: 'large' }], who: '¿Para quién? Una persona o una familia', example: 'Familia López', file: 'feliz-ano-nuevo',
      messages: ['Salud, trabajo y la mesa llena.', 'Que este año nos encuentre juntos.', 'Que Dios bendiga tu casa este año.', 'Gracias por todo lo que vivimos. Vamos por más.'],
    },
    congrats: {
      button: 'Felicidades', rows: [{ text: 'Felicidades', size: 'small' }], who: '¿A quién felicitas?', example: 'Carlos', file: 'felicidades',
      messages: ['Te lo ganaste. Qué alegría verte llegar.', 'Qué orgullo. Esto apenas empieza.', 'Qué gusto me dio la noticia.', 'Que venga todo lo bueno que sigue.'],
    },
  },
  from: 'De {name}', made: 'Hecho gratis con Roxi · yavaya.lat/felicita',
  page: {
    title: 'Roxi te felicita: un video con su nombre', description: 'Escribe un nombre y manda por WhatsApp un video con su nombre en papel picado, marimba y tu propia voz. Para cumpleaños, Año Nuevo y buenas noticias. Gratis y sin cuenta.',
    h1: 'Un video con su nombre', lead: 'Escribe cómo se llama y mándalo por WhatsApp. Gratis y sin cuenta.',
    occasion: '¿Qué se celebra?', message: '¿Qué le quieres decir?', own: 'Con mis palabras', ownHint: 'Escríbelo aquí', from: '¿De parte de quién?', fromExample: 'Rosa y los niños',
    more: 'Si quieres, ponle más', voice: 'Tu voz', voiceHint: 'Hasta {n} segundos. La marimba baja mientras hablas.', record: 'Grabar', recording: 'Te escucho: {n} s', stop: 'Ya terminé', again: 'Grabar otra vez', remove: 'Quitar', voiceReady: 'Tu voz ya está: {n} segundos.',
    photo: 'Una foto', photoHint: 'Cuelga del cordel, debajo del nombre.', choose: 'Elegir foto', make: 'Hacer el video', making: 'Haciendo el video: {n} %', stay: 'Se hace en tu teléfono. No cierres esta página.', cancel: 'Dejarlo', ready: 'Ya está. Mándaselo.',
    send: 'Mandar por WhatsApp', save: 'Guardar el video', link: 'Mandar solo el enlace', linkHint: 'Gasta menos datos. Se ve y se oye igual, pero sin tu voz, sin la foto y con uno de los mensajes de la lista.', copied: 'Enlace copiado. Pégalo en el chat.', another: 'Hacer otro', hear: 'Verlo con música', hush: 'Parar',
    private: 'La foto, tu voz y el video se quedan en tu teléfono. Yavaya no los recibe.', seen: 'Una calle al amanecer con papel picado. Se lee: {text}',
  },
  trouble: { name: 'Escribe primero un nombre, con letras.', microphone: 'No pude usar el micrófono. Dale permiso en el navegador y prueba otra vez.', silence: 'No se oyó nada. Acércate al teléfono y prueba otra vez.', photo: 'No pude abrir esa foto. Prueba con otra.', cannot: 'Este navegador no sabe escribir videos. Manda el enlace: se ve y se oye igual.', failed: 'El video no se terminó. Prueba otra vez, o manda el enlace.' },
  open: { title: '{name}, esto es para ti', plain: 'Esto es para ti', lead: 'De {name}. Súbele el volumen.', button: 'Abrir', again: 'Verlo otra vez', mine: 'Hacer uno para alguien' },
  sent: { birthday: '¡Feliz cumpleaños, {name}!', newyear: '¡Feliz año nuevo, {name}!', congrats: '¡Felicidades, {name}!' },
  chat: { ready: 'Te hago un video con el nombre de {name} en papel picado, con marimba. Le puedes poner tu voz y una foto, y se manda por WhatsApp.', plain: 'Te hago un video con su nombre en papel picado, con marimba. Le puedes poner tu voz y una foto, y se manda por WhatsApp.', button: 'Hacer el video', today: (name) => (name ? `Hacerle un video a ${name}` : 'Hacerle un video') },
};
