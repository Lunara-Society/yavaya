import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driver, screenForPath, type Screen } from '../roxi/driver.ts';
import { districtId, districtSize, finishFor } from '../market/interiors.ts';
import { marketId, showcases } from '../market/showcase.ts';
import { renderPolicy } from '../market/aurora.ts';
import { appendPage, corrections, feedUrl, toggleCompare } from '../market/showroomLogic.ts';
import { comparisonBrief, priceGap, publicFacts } from './comparison.ts';

const id='0f8fad5b-d9cb-469f-a165-70867728950e';
const second='ace9ccf1-752b-4875-a616-020569dac225';
const listing={id,title:'Moto',category:'Vehículos',condition:'Usada',status:'published',
  description:'125 cc.\nFreno de disco.',price:'US$ 1,250',place:'Managua',featured:true,photos:[],
  seller:{displayName:'PRIVATE_NAME',yayId:'PRIVATE_ID'},contact:{kind:'whatsapp',href:'PRIVATE_HREF'}};

test('one public detail reader rejects a swapped ID, unavailable, sold or malformed listings',()=>{
  assert.equal(publicFacts(listing,second),'offline');
  assert.equal(publicFacts(null,id),'offline');
  for(const status of ['sold','withdrawn','draft','expired'])assert.equal(publicFacts({...listing,status},id),'gone');
  const reserved=publicFacts({...listing,status:'reserved'},id);
  assert.ok(typeof reserved==='object' && reserved.reserved);
});

test('the comparison sends only bounded seller facts, with no contact, identity or sponsorship fields',()=>{
  const a=publicFacts(listing,id);
  const b=publicFacts({...listing,id:second,title:'Moto B',description:'x'.repeat(6000),price:'US$ 1,000'},second);
  assert.ok(typeof a==='object' && typeof b==='object');
  const text=comparisonBrief(a,b);
  assert.match(text,/125 cc\. Freno de disco/);
  assert.ok(text.includes('US$ 250'));
  assert.doesNotMatch(text,/PRIVATE_|"featured"|whatsapp|yayId/);
  assert.ok(text.length<2400);
  assert.equal(b.description.length,550);
  assert.equal(a.card.featured,true);
});

test('the price gap respects direction, equal amounts, different currencies and uncertain labels',()=>{
  assert.deepEqual(priceGap('US$ 900','1.250 USD'),{cheaper:0,amount:'US$ 350'});
  assert.deepEqual(priceGap('C$ 21,500','C$ 11,500'),{cheaper:1,amount:'C$ 10,000'});
  assert.equal(priceGap('US$ 250','250 USD')?.cheaper,null);
  for(const value of ['C$ 250','$ 250','US$ 5.30','A convenir','USD 20 - 50',''])
    assert.equal(priceGap('US$ 500',value),null);
});

test('voice or typed shopping uses one server query including town and price preference',()=>{
  const q='Busco una moto económica en Managua';
  const query=screenForPath('/mercadito?q='+encodeURIComponent(q));
  assert.ok(query?.kind==='shop');
  assert.equal(new URL(feedUrl('mercado',query.query,1)!,'https://app.invalid').searchParams.get('q'),q);
  const change={from:'motocileta',to:'motocicleta'};
  assert.deepEqual(corrections({respelled:[null,'bad',change,{from:2,to:'x'}]}),[change]);
  assert.deepEqual(corrections({}),[]);
});

test('Back from a seller or alert restores the original shop entry, never another search',()=>{
  const shop:Screen={kind:'shop',query:'Moto en Managua'};
  driver.close();
  driver.show(shop);
  driver.show({kind:'listing',id});
  driver.show({kind:'tool',district:'mercado',tool:'stall',with:'YAY-12345678'});
  driver.back();driver.back();
  assert.equal(driver.get().screen,shop);
  driver.show({kind:'tool',district:'mercado',tool:'wanted',with:shop.query});
  driver.back();
  assert.equal(driver.get().screen,shop);
  driver.show({...shop,query:'Moto en León'});
  assert.notEqual(driver.get().screen,shop);
  driver.close();
});

test('same-page and cross-page duplicates do not create another item or a third selection',()=>{
  const one={id,title:'A',path:'/mercadito/'+id,detail:'US$ 1250',featured:true,place:null};
  const two={...one,id:second,path:'/mercadito/'+second,title:'B'};
  const a=appendPage([],{items:[one,one],page:1,hasMore:true},'mercado',1)!;
  const b=appendPage(a.rows,{items:[one,two],page:2},'mercado',2)!;
  assert.equal(b.rows.length,2);
  assert.equal(b.rows[0]!.featured,true);
  const pair=toggleCompare(toggleCompare([],b.rows[0]!),b.rows[1]!);
  assert.equal(pair.length,2);
  assert.equal(toggleCompare(pair,b.rows[0]!).length,1);
});

test('every existing district has a distinct engraving and uses its own miniature',()=>{
  assert.equal(showcases.length,16);
  assert.equal(districtId('mercado'),marketId);
  const cuts=new Set<string>();
  for(const [index,{key}] of showcases.entries()){
    assert.equal(districtId(key),index);
    const {light,edge,stone,cut}=finishFor(key);
    for(const color of [light,edge,stone])assert.match(color,/^#[0-9a-f]{6}$/i);
    assert.match(cut,/^M/);
    cuts.add(cut);
  }
  assert.equal(cuts.size,showcases.length);
  assert.equal(finishFor('__proto__'),finishFor('mercado'));
});

test('small screens, large text, Directo, reduced motion and slow rendering all keep a bounded stage',()=>{
  for(const w of [280,320,360,412,768])for(const h of [460,620,740,920])for(const scale of [1,1.3,1.8]){
    const rich=districtSize(w,h,scale,false), lite=districtSize(w,h,scale,true);
    assert.ok(rich<=w-36 && rich<=h*.33 && lite<=128 && lite<=rich);
  }
  assert.equal(renderPolicy('direct',false,false).ambient,false);
  assert.equal(renderPolicy('full',true,false).ambient,false);
  assert.equal(renderPolicy('auto',false,true).ambient,false);
});
