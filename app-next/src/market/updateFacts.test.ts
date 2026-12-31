import test from 'node:test';
import assert from 'node:assert/strict';
import { edition, updateStep } from './updateFacts.ts';

const label='Nexus 8.4 · Trabajo';

test('Ajustes distinguishes the installed Trabajo preview from Play and embedded copies',()=>{
  assert.equal(edition(label,'mercadito-preview','12345678-abcdef',false),'Nexus 8.4 · Trabajo · Vista previa · Actualización · 12345678');
  assert.match(edition(label,'production',null,true),/Google Play · Base/);
  assert.doesNotMatch(edition(label,null,null,true),/Vista previa|Google Play/);
});

test('a completed download takes priority over any previous check result',()=>{
  assert.equal(updateStep(false,false),'Buscar actualización');
  assert.equal(updateStep(false,true),'Descargar actualización');
  assert.equal(updateStep(true,true),'Reiniciar y aplicar');
  assert.equal(updateStep(true,false),'Reiniciar y aplicar');
});

test('Play shows the installed version code without confusing the base ID with an update',()=>{
  assert.equal(edition(label,'production','abcd1234',true,9),label+' · Google Play · v9 · Base');
  assert.equal(edition(label,'production','12345678-abcd',false,9),label+' · Google Play · v9 · Actualización · 12345678');
});
