import test from 'node:test';
import assert from 'node:assert/strict';
import { edition, updateStep } from './updateFacts.ts';

test('Ajustes distinguishes the installed studio preview from Play and embedded copies',()=>{
  assert.equal(edition('mercadito-preview','12345678-abcdef',false),'Nexus 8.4 · Estudio en movimiento · Vista previa · Actualización · 12345678');
  assert.match(edition('production',null,true),/Google Play · Base/);
  assert.doesNotMatch(edition(null,null,true),/Vista previa|Google Play/);
});

test('a completed download takes priority over any previous check result',()=>{
  assert.equal(updateStep(false,false),'Buscar actualización');
  assert.equal(updateStep(false,true),'Descargar actualización');
  assert.equal(updateStep(true,true),'Reiniciar y aplicar');
  assert.equal(updateStep(true,false),'Reiniciar y aplicar');
});
