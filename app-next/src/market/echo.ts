export type Reply='hola'|'buenas'|'gracias'|'aqui';
export type Point={x:number;y:number;t:number};
export function validTap(down:Point,end:Point) {
  return end.t>=down.t && end.t-down.t<=245 && Math.hypot(down.x-end.x,down.y-end.y)<=17;
}
export function answer(first:Point,next:Point,width:number,turn:number):Reply|null {
  const gap=next.t-first.t;
  if(!(width>0 && gap>=38 && gap<=440 && Math.hypot(first.x-next.x,first.y-next.y)<=Math.min(58,width*.17)))return null;
  return next.x<width*.5 ? turn%2?'gracias':'hola' : turn%2?'aqui':'buenas';
}
