import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {answer} from './answers.ts';
import {understand} from './askFacts.ts';
import {lifetime,planFor,planKey,readPlan} from './plan.ts';
import {nearbySearches,requestSeed} from '../trade/requestSeed.ts';
import {driver} from '../roxi/driver.ts';
import {type Place} from '../market/geography.ts';
const places:Place[]=JSON.parse(readFileSync('src/market/places.json','utf8'));
const plan=(s:string)=>planFor(s,understand(s));
const roof='Necesito reparar el techo de mi casa en Nandaime antes del viernes';
const bike='Busco una moto en Nandaime hasta C$25,000';

test('the full Ask flow leaves room for the plan after checking direct answers and district hits',()=>{
  const here={place:{latitude:11.75,longitude:-86.05,hours:-6},now:new Date(2026,11,31),town:'Nandaime'};
  for(const [text,expected] of [[bike,'movilidad'],[roof,'hogar'],['Se me llueve la casa en Nandaime antes del viernes','hogar'],
    ['Busco trabajo en Granada','trabajo'],['Se me perdió mi perro en Managua','animales'],['Mi moto no arranca','movilidad']] as const) {
    assert.equal(answer(text,here),null,text);
    assert.equal(planFor(text,understand(text,'mercado'))?.district,expected,text);
  }
});
test('roof repair keeps the date and locality in the editable request, no automatic dispatch',()=>{
  const path=plan(roof)!;
  assert.equal(path.district,'hogar');
  assert.deepEqual(path.actions[0]!.screen,{kind:'tool',district:'mercado',tool:'trade',with:'new:'+roof});
  assert.equal(path.actions[1]!.screen.kind,'shop');
  assert.deepEqual(path.actions[2]!.screen,{kind:'hub',district:'yavayago'});
  assert.deepEqual(requestSeed(roof,places),{category:'services',title:'Reparación de techo',details:roof,
    place:'Nandaime',budget:'',currency:null});
  for(const q of ['Se me llueve la casa en Granada','Tengo una gotera en el techo','se nos llueve la casa'])
    assert.equal(plan(q)?.district,'hogar');
});
test('goals stay distinct and the user can change their mind',()=>{
  const path=plan(bike)!;
  assert.deepEqual(path.actions[0]!.screen,{kind:'shop',query:'moto en Nandaime hasta C$25,000'});
  assert.equal(plan('Mi moto no arranca')?.actions[0]?.screen.kind,'tool');
  assert.equal(plan('Busco alguien que me arregle la moto')?.district,'movilidad');
  assert.equal(plan('Busco trabajo en Granada')?.district,'trabajo');
  assert.equal(plan('Se me perdió mi perro en Managua')?.district,'animales');
  for(const q of ['No quiero comprar una moto','Vendo una moto','Busco repuestos para moto','me duele el brazo',
    'Se me llueve la casa y huele a gas','Avisame cuando haya motos','ya no necesito reparar el techo','no busco trabajo'])
    assert.equal(plan(q),null,q);
});
test('one private plan per account, revocable, expiring and excluded for sensitive queries',()=>{
  const now=100_000;
  assert.equal(planKey(undefined),null);
  assert.notEqual(planKey('aa-b'),planKey('aa_b'));
  const saved=JSON.stringify({text:roof,until:now+lifetime});
  assert.equal(readPlan(saved,now)?.text,roof);
  assert.equal(readPlan(saved,now+lifetime),null);
  assert.equal(readPlan(saved,now-1),null);
  for(const invalid of [null,'{','{}','null',JSON.stringify({text:42,until:now+100})]) assert.equal(readPlan(invalid,now),null);
  assert.ok(!plan('Mi moto no arranca llamame al 8888 0000')?.remember);
  assert.equal(plan('Busco trabajo')?.remember,false);
});
test('nearby searches are explicit same-country suggestions and keep currency, accents and budget',()=>{
  const results=nearbySearches('moto en Nandaime hasta C$25,000',places);
  assert.ok(results.length>0 && results.length<=3);
  for(const {name,query} of results) {
    assert.equal(query,'moto en '+name+' hasta C$25,000');
    assert.ok(places.find(p=>p[1]===name)?.[0].startsWith('ca.ni.'));
    assert.notEqual(name,'Nandaime');
  }
  assert.deepEqual(nearbySearches('moto en Nandaime',[...places,['ca.gt.xx.test','Nandaime',1,1]]),[]);
  for (const word of ['moto','zapatos en un lugar inventado','moto en Managua hasta $450'])
    assert.deepEqual(nearbySearches(word,places),[]);
});
test('a general service request starts with a blank title and a service category',()=>{
  const draft=requestSeed('Pedir un servicio',places);
  assert.equal(draft.title,'');
  assert.equal(draft.category,'services');
});
test('budget fields never turn an unlabelled amount or exclusive bound into an inclusive price',()=>{
  const draft=requestSeed('moto en Nandaime hasta C$25,000',places);
  assert.equal(draft.budget,'25000');
  assert.equal(draft.currency,'NIO');
  assert.equal(draft.category,'vehicles');
  assert.equal(requestSeed('moto en Nandaime hasta US$550',places).currency,'USD');
  for (const query of ['moto hasta $1,000','moto en Managua por menos de US$1,500','moto hasta 1500'])
    assert.equal(requestSeed(query,places).budget,'');
});
test('Back goes to the original plan, corrections replace it and no route has a side effect',()=>{
  driver.close();
  for (const query of [bike,roof]) {
    const origin={kind:'tool',tool:'ask',district:'mercado',with:query} as const;
    driver.show(origin,true);
    for (const action of plan(query)!.actions) {
      driver.show(action.screen);driver.back();
      assert.deepEqual(driver.get().screen,origin);
    }
  }
  driver.back();assert.equal(driver.get().screen,null);
});
