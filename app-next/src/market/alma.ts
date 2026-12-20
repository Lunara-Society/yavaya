import {flatten} from './geography.ts';
import type {ShopItem} from '../shop/paging.ts';
import {validItem} from './presenceLogic.ts';

export type Intent={term:string;city:string;limit:number|null;currency:'USD'|'NIO'|null;strict:boolean};
type Prices=[id:string,currency:'USD'|'NIO',amount:number][];
export type Watch={query:string;since:number;home?:true;prices?:Prices};
// At most ten explicit prices when a member requests a reminder. Never
// persist seller names, photos, private messages or a browsing history.
export function savedSearch(query:string,since:number,home:boolean,items:ShopItem[]):Watch {
  if(!home)return {query,since};
  const prices:Prices=[];
  for(const item of items){
    if(!validItem(item,'mercado')||prices.some(v=>v[0]===item.id))continue;
    const price=listingPrice(item.detail);
    if(price)prices.push([item.id,price.currency,price.amount]);
    if(prices.length===10)break;
  }
  return {query,since,home:true,...(prices.length?{prices}:{})};
}
export function previousPrice(watch:Watch|null,item:ShopItem){
  if(!watch?.home||!watch.prices||!validItem(item,'mercado'))return null;
  const price=listingPrice(item.detail);
  if(!price)return null;
  const before=watch.prices.find(p=>p[0]===item.id);
  if(!before||before[1]!==price.currency||before[2]<=price.amount)return null;
  return (before[1]==='USD'?'US$ ':'C$ ')+before[2].toString().replace(/\B(?=(\d{3})+(?!\d))/g,',');
}
export function watchKey(account:string){
  return /^member\.[a-zA-Z0-9._-]+$/.test(account)?'alma.search.1.'+account:null;
}
export function readWatch(raw:string|null):Watch|null {
  if(!raw)return null;
  try{
    const x=JSON.parse(raw);
    const prices:Prices=[];
    if(x.home===true&&Array.isArray(x.prices)){
      for(const row of x.prices.slice(0,10)){
        if(!Array.isArray(row)||row.length!==3)continue;
        const [id,currency,amount]=row;
        if(typeof id==='string'&&/^[-a-z0-9_]{1,100}$/i.test(id)&&(currency==='USD'||currency==='NIO')&&
          Number.isSafeInteger(amount)&&amount>0&&!prices.some(v=>v[0]===id))prices.push([id,currency,amount]);
      }
    }
    if(typeof x.query==='string'&&x.query.trim()&&x.query.length<=80&&Number.isSafeInteger(x.since)&&x.since>0)
      return {query:x.query,since:x.since,...(x.home===true?{home:true as const}:{}),...(prices.length?{prices}:{})};
  }catch{}
  return null;
}
function whole(value:string){
  const trimmed=value.trim();
  if(!/^(?:\d+|\d{1,3}(?:[ ,]\d{3})+|\d{1,3}(?:\.\d{3})+)$/.test(trimmed))return null;
  const amount=Number(trimmed.replace(/[ ,.]/g,''));
  return amount>0&&Number.isSafeInteger(amount)?amount:null;
}
export function interpret(input:string):Intent|null{
  let q=flatten(input).replace(/^[¿¡]|[?.!,]+$/g,'').replace(/\s+/g,' ')
    .replace(/^roxi[ ,]+/,'').replace(/^(?:estoy buscando|busco|buscame|quiero comprar|quiero|necesito|mostrame|buscar|busca)\s+/,'')
    .replace(/^(?:un|una|unas|unos)\s+/,'');
  if(!q||/^(?:no|nunca|sin)\b/.test(q))return null;
  let limit:number|null=null,currency:Intent['currency']=null,strict=false,city='';
  const cut=q.match(/\s+(?:por\s+|de\s+)?(menos de|hasta|como maximo|maximo|por debajo de|no mas de)\s+(.+)$/);
  if(cut){
    const price=cut[2]!.replace(/\bmil quinientos\b/,'1500').replace(/^mil\b/,'1000');
    const usd=/(?:\busd\b|us\$|\bdolares?\b|\bdolar\b)/,nio=/(?:\bnio\b|c\$|\bcordobas?\b)/;
    if(usd.test(price)===nio.test(price))return null;
    currency=usd.test(price)?'USD':'NIO';
    limit=whole(price.replace(currency==='USD'?usd:nio,'').replace(/^\s*\$/,''));
    if(limit===null)return null;
    strict=cut[1]==='menos de'||cut[1]==='por debajo de';
    q=q.slice(0,cut.index).trim();
  }
  const location=q.match(/\s+en\s+([a-z][a-z '\-]{0,54})$/);
  if(location){city=location[1]!.trim();q=q.slice(0,location.index).trim();}
  if(!q||/\b(menos de|hasta|maximo|dolares|cordobas|usd|nio)\b|\$/.test(q))return null;
  return {term:q==='motos'?'moto':q,city,limit,currency,strict};
}
// Only whole, explicitly labelled prices. A bare $ is ambiguous across markets.
export function listingPrice(label:string):{currency:'USD'|'NIO';amount:number}|null{
  const value=label.trim().toUpperCase().replace(/\s/g,' ');
  const m=value.match(/^(US\$|USD|C\$|NIO)\s*([\d., ]+)$/)??value.match(/^([\d., ]+?)\s*(US\$|USD|C\$|NIO)$/);
  if(!m)return null;
  const front=/^[UCN]/.test(m[1]!);
  const currency=/^U/.test(m[front?1:2]!)?'USD':'NIO';
  const amount=whole(m[front?2:1]!);
  return amount===null?null:{amount,currency};
}
export function filterListings(rows:ShopItem[],intent:Intent){
  return rows.filter(x=>{
    if(!validItem(x,'mercado'))return false;
    if(intent.city&&(!x.place||flatten(x.place)!==intent.city))return false;
    if(intent.limit===null)return true;
    const price=listingPrice(x.detail);
    return !!price&&price.currency===intent.currency&&(intent.strict?price.amount<intent.limit:price.amount<=intent.limit);
  });
}
export function fresh(rows:ShopItem[],since:number,now:number){
  return rows.filter(item=>{
    const time=Date.parse(item.at);
    return time>since&&time<=now;
  });
}
export function summary(q:Intent){
  return [q.term,q.city,q.limit===null?'':(q.strict?'< ':'≤ ')+q.currency+' '+q.limit].filter(Boolean).join('  ·  ');
}
