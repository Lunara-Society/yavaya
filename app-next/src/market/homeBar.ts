export type Shortcut = 'districts' | 'atlas' | 'fiado' | 'screen' | 'film';
type Button = { key:Shortcut; weight:number; short:boolean };

// Widths include the symbol, the space on either side of the label and a 48 dp hit target.
// Prefer the long Spanish actions. If the short forms cannot fit, keep the
// navigation buttons together on top and the playback controls together below.
const full:Record<Shortcut,number>={districts:72,atlas:52,fiado:54,screen:148,film:121};
const compact:Record<Shortcut,number>={districts:68,atlas:49,fiado:50,screen:76,film:56};
export const edgeInset=10;
export const buttonHeight=48;
export function homeBar(width:number,fontScale:number,selected:boolean):Button[][] {
  const scale=Math.max(1,fontScale);
  const budget=(width-2*edgeInset)/scale;
  // The credit notebook is opened many times a day, often without signal: it stays one tap away.
  const navigation:Shortcut[]=['districts','atlas','fiado'];
  // Power is a switch in a stable slot, including when Mirador is on.
  const media:Shortcut[]=selected?['screen','film']:[];
  const keys=navigation.concat(media);
  const cost=(row:Shortcut[],sizes:Record<Shortcut,number>)=>row.reduce((sum,k)=>sum+sizes[k],0);
  const rows=media.length && cost(keys,compact)>budget?[navigation,media]:[keys];
  return rows.map(row=>{
    const short=cost(row,full)>budget;
    return row.map(key=>({key,short,weight:(short?compact:full)[key]}));
  });
}

// Taller phones give the three objects more space. On shorter screens or
// with large text keep that height for the presenter, Mirador and the labels.
export function railArt(width:number, height:number, scale:number) {
  const extra = Math.min((width - 288) / 5, (height - 640) / 8, 13);
  return 63 + (scale > 1.25 ? 0 : Math.max(0, Math.floor(extra)));
}

export function railHeight(scale:number, art=63) {
  return art + 8 + Math.ceil(24*Math.max(1,scale));
}
