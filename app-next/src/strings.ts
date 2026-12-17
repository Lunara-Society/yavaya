/** Every word the new app shows or says, in one place (platform/CLAUDE.md: no hard-coded user-facing strings). */
export const S = {
  roxiName: 'Roxi',
  close: '✕',
  roxiCall: 'Llamar a Roxi',
  roxiEnd: 'Terminar con Roxi',
  signIn: 'Entra a tu cuenta para hablar con Roxi',
  signInButton: 'Entrar',
  /** Google allows the call to action in the app's language. */
  googleSignIn: 'Continuar con Google',
  mute: 'Silenciar micrófono',
  unmute: 'Activar micrófono',
  listening: 'Roxi te escucha',
  connecting: 'Conectando con Roxi…',
  noMic: 'Roxi necesita el micrófono. Puedes permitirlo en Ajustes del teléfono → Apps → Yavaya Nueva → Permisos.',
  offline: 'Sin conexión. Prueba de nuevo en un momento.',
  unavailable: 'Roxi no está disponible en este momento.',
  cutOff: 'Se cortó la conversación. Puedes volver a llamarla.',
  failedToOpen: 'No se pudo abrir la conversación. Prueba de nuevo.',
  saved: (text: string) => `Guardado: ${text}`,
  allow: 'Permitir',
  deny: 'No',
} as const;
