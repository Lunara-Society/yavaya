import {useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text} from 'react-native';
import {apiRequest,sessionToken} from '../../../mobile/src/business/api';
import {Icon} from '../hub/icons';
import {driver} from '../roxi/driver';
import {STUDIO as W} from '../words/studio';
import {refreshMs,searchNews} from './miradorFacts';

// Mounted only while the member's Mirador is on screen. No push requests,
// background jobs, read receipts or new alert subscriptions here.
export function MarketNews({interrupt}:{interrupt:()=>void}) {
  const [news,show]=useState(false);
  useEffect(()=>{
    const token=sessionToken();
    if (!token) return;
    let current=true;
    const check=async()=>{
      if (!current || token!==sessionToken()) return;
      const result=await apiRequest('/api/mobile/v1/searches',{timeoutMs:4500}).catch(()=>null);
      if (!current) return;
      show(!!result?.ok && token===sessionToken() && searchNews(result.body));
      timer=setTimeout(check,refreshMs);
    };
    // Swiping through Mercadito must not poll every district.
    let timer=setTimeout(check,1000);
    return ()=>{current=false;clearTimeout(timer);};
  },[]);
  if (!news) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel={W.changed+'. '+W.alerts}
    onPress={()=>{interrupt();driver.show({kind:'tool',district:'mercado',tool:'wanted',fromStudio:true});}}
    style={({pressed})=>[s.news,pressed&&{opacity:.65}]}>
    <Icon name="bell" size={18}/><Text style={s.text}>{W.changed}</Text><Icon name="next" size={16}/>
  </Pressable>;
}

const s=StyleSheet.create({
  news:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10,marginHorizontal:20},
  text:{flex:1,color:'#F1D49D',fontSize:15},
});
