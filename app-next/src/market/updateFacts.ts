/** The running bundle, never the one queued for the next launch. */
export function edition(channel:string|null, id:string|null, embedded:boolean) {
  const audience = channel === 'mercadito-preview' ? 'Vista previa' : channel === 'production' ? 'Google Play' : 'Yavaya';
  return ['Nexus 8.4 · Estudio en movimiento', audience, embedded ? 'Base' : 'Actualización', id?.slice(0,8) || 'Local'].join(' · ');
}

export function updateStep(pending:boolean, available:boolean) {
  if (pending) return 'Reiniciar y aplicar';
  return available ? 'Descargar actualización' : 'Buscar actualización';
}
