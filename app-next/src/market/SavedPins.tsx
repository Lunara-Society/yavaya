import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { useAuth } from '../../../mobile/src/business/auth';
import { color, type } from '../design/tokens';
import { S } from '../strings';
import { bookmarkKey, readMarks, sameMark, toggleMark, type Bookmark } from './bookmarks';

export function useBookmarks() {
  const {status, member} = useAuth();
  const key = bookmarkKey(member?.yayId == null ? null : String(member.yayId), status === 'signed_out');
  const [saved, setSaved] = useState<{key:string; items:Bookmark[]} | null>(null);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const serial = useRef(0);
  const ready = !!key && key === saved?.key;
  const items = ready ? saved!.items : [];
  useEffect(() => {
    const token = ++serial.current;
    setSaved(null);
    setError('');
    busy.current = false;
    if (!key) return;
    void SecureStore.getItemAsync(key).then(value => {
      if (serial.current === token) setSaved({key, items:readMarks(value)});
    }).catch(() => { if (serial.current === token) setError(S.saveFailed); });
    return () => { serial.current++; };
  }, [key]);
  const toggle = async (mark:Bookmark) => {
    if (!key || !ready || busy.current) return;
    const token = serial.current;
    const next = toggleMark(items,mark);
    if (!next) { setError(S.pinLimit); return; }
    busy.current = true;
    try {
      if (next.length) await SecureStore.setItemAsync(key,JSON.stringify(next));
      else await SecureStore.deleteItemAsync(key);
      if (token === serial.current) { setError(''); setSaved({key,items:next}); }
    } catch {
      if (token === serial.current) setError(S.saveFailed);
    } finally {
      if (token === serial.current) busy.current = false;
    }
  };
  const openVideo = (pin:Bookmark) => {
    if(!ready || pin.kind!=='video' || !items.some(mark=>sameMark(mark,pin)))return;
    const turn=serial.current;
    setError('');
    void WebBrowser.openBrowserAsync(SERVER_URL+'/mirador/v/'+encodeURIComponent(pin.value))
      .catch(()=>{if(turn===serial.current)setError(S.miradorFailure);});
  };
  return {key,ready,items,toggle,error,openVideo};
}

type Pins = ReturnType<typeof useBookmarks>;

export function SaveMark({mark,pins}: {mark:Bookmark | null; pins:Pins}) {
  if (!mark || !pins.ready) return null;
  const checked = pins.items.some(it => sameMark(it,mark));
  return <Pressable accessibilityRole="button" accessibilityState={{selected:checked}}
    accessibilityLabel={(checked ? S.forgetPin : S.savePin) + ' ' + mark.title}
    onPress={() => void pins.toggle(mark)} style={styles.star}>
    <Text style={{color:color.metal,fontSize:21}}>{checked ? '★' : '☆'}</Text>
  </Pressable>;
}

export function SavedRow({pins,open}: {pins:Pins;open:(item:Bookmark)=>void}) {
  if (!pins.items.length && !pins.error) return null;
  return <View>
    {!!pins.error && <Text style={styles.warning} accessibilityLiveRegion="polite">{pins.error}</Text>}
    {!!pins.items.length && <ScrollView horizontal showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
      {pins.items.map(item => (
        <View style={styles.chip} key={item.kind+item.value}>
          <Pressable accessibilityRole="button" onPress={() => open(item)} style={styles.entry}>
            <Text numberOfLines={1} style={styles.name}>
              {item.kind === 'query' ? S.pinSearch : item.kind==='video'?'Mirador':S.pinListing}  {item.title}
            </Text>
          </Pressable>
          <Pressable accessibilityLabel={S.forgetPin+' '+item.title} accessibilityRole="button"
            onPress={() => void pins.toggle(item)} style={styles.remove}>
            <Text style={styles.name}>×</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>}
  </View>;
}

const styles = StyleSheet.create({
  star: {position:'absolute',top:3,right:4,width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:'#08090DCC'},
  row:{paddingHorizontal:16,marginBottom:11,gap:8},
  warning:{color:color.metal,paddingHorizontal:20,paddingBottom:8},
  chip:{flexDirection:'row',alignItems:'center',borderWidth:StyleSheet.hairlineWidth,borderColor:color.metalSoft,borderRadius:22},
  entry:{maxWidth:226,minHeight:42,justifyContent:'center',paddingLeft:14},
  name:{color:color.metal,fontSize:type.pill},
  remove:{width:42,minHeight:42,alignItems:'center',justifyContent:'center'},
});
