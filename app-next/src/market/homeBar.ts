export type Shortcut = 'districts' | 'atlas' | 'screen' | 'film';
type Button = { key:Shortcut; weight:number; short:boolean };

// Widths include the symbol, the space on either side of the label and a 48 dp hit target.
// Prefer the long Spanish actions. If the short forms cannot fit, keep the two
// navigation buttons together on top and the playback controls together below.
const full:Record<Shortcut,number>={districts:72,atlas:52,screen:148,film:121};
const compact:Record<Shortcut,number>={districts:72,atlas:52,screen:84,film:58};
export const edgeInset=10;
export const buttonHeight=48;
export function homeBar(width:number,fontScale:number,selected:boolean,screenOff:boolean):Button[][] {
  const scale=Math.max(1,fontScale);
  const budget=(width-2*edgeInset)/scale;
  const navigation:Shortcut[]=['districts','atlas'];
  const media:Shortcut[]=!selected?[]:screenOff?['screen','film']:['film'];
  const keys=navigation.concat(media);
  const cost=(row:Shortcut[],sizes:Record<Shortcut,number>)=>row.reduce((sum,k)=>sum+sizes[k],0);
  const rows=media.length && cost(keys,compact)>budget?[navigation,media]:[keys];
  return rows.map(row=>{
    const short=cost(row,full)>budget;
    return row.map(key=>({key,short,weight:(short?compact:full)[key]}));
  });
}

// Each tile has a 65 dp miniature, a 2 dp reflection and a 4 dp inset.
export function railHeight(scale:number) {
  return 71+Math.ceil(24*Math.max(1,scale));
}
