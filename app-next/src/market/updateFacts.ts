/** The running bundle, never the one queued for the next launch. */
export function edition(label:string, channel:string|null, id:string|null, embedded:boolean, code?:number) {
  const audience = channel === 'mercadito-preview' ? 'Vista previa' : channel === 'production' ? 'Google Play' : 'Yavaya';
  const build = code && code > 0 ? 'v'+code : null;
  return [label, audience, build, embedded ? 'Base' : 'Actualización', embedded ? null : id?.slice(0,8)].filter(Boolean).join(' · ');
}

export function updateStep(pending:boolean, available:boolean) {
  if (pending) return 'Reiniciar y aplicar';
  return available ? 'Descargar actualización' : 'Buscar actualización';
}
