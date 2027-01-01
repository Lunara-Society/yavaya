import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Keyboard, Modal, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { RoxiPhotoButton } from '../roxi/PhotoButton';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { Compare, CompareChoice, CompareTray, useGallery } from '../market/Showroom';
import { photoFor, replaceCompared, toggleCompare } from '../market/showroomLogic';
import { marketWords as W } from '../words/market';
import { Sculpture } from '../market/Sculpture';
import { marketId } from '../market/showcase';
import { STALL } from '../words/shared';
import { color, space, type } from '../design/tokens';
import { Passage } from '../market/Passage';
import { type useBookmarks, SaveMark, SavedRow } from '../market/SavedPins';
import { markListing, markQuery } from '../market/bookmarks';
import { nearbySearches } from '../trade/requestSeed';
import { STUDIO as ST } from '../words/studio';
import { S } from '../strings';
import { H, TOOLS } from '../words/hubs';
import { Icon } from '../hub/icons';
import { Interior } from '../hub/Interior';
import { tap, useStill } from '../hub/feel';
import { Gold, Quiet, styles as kit } from '../hub/kit';
import { ink, obsidian, recess, words } from '../hub/material';
import { driver, inShop, type Screen } from '../roxi/driver';
import { useDriver } from '../roxi/useDriver';
import { ListingView } from './ListingView';
import { Fiado } from './Fiado';
import { MeetCheckIn, Meet } from './Meet';
import { Mine } from './Mine';
import { Sell } from './Sell';
import type { ShopItem } from './paging';

const EDGE = 16;
const BETWEEN = 12;
const FRAMED = { top: 0, right: 0, bottom: 0, left: 0 };
type Pins = ReturnType<typeof useBookmarks>;
type ShopScreen = Extract<Screen,{kind:'shop'}>;

// Taps and voice update the same driver entry. Keep the list mounted behind
// a detail so Back restores the same cards, scroll position and selection.
export function Shop({pins,foreground=true}:{pins:Pins;foreground?:boolean}) {
  const insets = useSafeAreaInsets();
  const voice = useRoxi();
  const still = useStill();
  const {screen,doing} = useDriver();
  const visible = inShop(screen);
  const open = screen?.kind === 'listing' ? screen.id : null;
  const onClose = driver.close;
  const browsing = screen?.kind === 'shop';
  const previous = driver.from();
  const visit = browsing ? screen : previous?.kind==='shop' ? previous : null;
  const [comparison,show] = useState<{visit:ShopScreen;key:string|null}|null>(null);
  const comparing = !!comparison && visit===comparison.visit && pins.key===comparison.key;
  if (comparison && !comparing) show(null);
  const back = () => { if(browsing && comparing) show(null); else driver.back(); };
  // Selling, and an ad with its photo, have the whole screen to its edges; the rest is inside this frame, and does not leave the edges free again.
  const framed = !(screen?.kind === 'sell' || open) || voice.phase === 'live';
  return (
    <Modal visible={visible} animationType={still?"none":"fade"} onRequestClose={back} statusBarTranslucent>
      <View style={[styles.root, framed && { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <SafeAreaInsetsContext.Provider value={framed ? FRAMED : insets}>
        {voice.phase === 'live' && (
          <View style={styles.session}>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.sessionControl}>
              <Text style={styles.closeText}>{S.roxiName}</Text>
            </Pressable>
            <RoxiPhotoButton style={styles.sessionControl} textStyle={styles.sellText} />
            <Pressable accessibilityRole="button" style={styles.sessionControl} onPress={() => voice.setMuted(!voice.muted)}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.sellText}>{voice.muted ? S.unmute : S.mute}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.sessionControl} onPress={voice.end}>
              <Text style={styles.sellText}>{S.endCall}</Text>
            </Pressable>
          </View>
        )}
        {doing ? <Text style={styles.doing} accessibilityLiveRegion="polite">{doing}</Text> : null}
        {screen?.kind === 'sell' ? <Sell fields={screen.fields} onClose={driver.back} /> : null}
        {open ? <ListingView key={open} id={open} onBack={driver.back} /> : null}
        {screen?.kind === 'mine' ? <Mine onBack={driver.back} /> : null}
        {screen?.kind === 'fiado' ? <Fiado onBack={driver.back} /> : null}
        {screen?.kind === 'meet' ? <Meet title={screen.title} role={screen.role} onBack={driver.back} /> : null}
        {visit && (browsing || open) && <View pointerEvents={browsing?'auto':'none'}
          importantForAccessibility={browsing?'auto':'no-hide-descendants'}
          style={browsing?kit.grow:styles.behind}>
          <Market key={pins.key??'loading'} pins={pins} visit={visit} active={foreground && browsing}
            comparing={comparing} show={value=>show(value?{visit,key:pins.key}:null)}/>
        </View>}
        {!still && browsing && <Passage screen={screen}/>}
        </SafeAreaInsetsContext.Provider>
      </View>
    </Modal>
  );
}

function Market({pins,visit,active,comparing,show}:{
  pins:Pins;visit:ShopScreen;active:boolean;comparing:boolean;show:(value:boolean)=>void;
}){
  const {width,fontScale,height}=useWindowDimensions();
  const still=useStill();
  const compact=width<380 || fontScale>1.1;
  const columns=fontScale>1.22 || width<315 ? 1 : width>=680 ? 3 : 2;
  const query=visit.query.slice(0,80);
  const search=query.trim();
  const setQuery=(next:string)=>driver.show({kind:'shop',query:next.slice(0,80)});
  const {shelf,loading,failure,more,changes}=useGallery('mercado',search,active && !comparing,350);
  const [selection,select]=useState<{query:string;items:ShopItem[]}>({query:search,items:[]});
  if(selection.query!==search)select({query:search,items:[]});
  const pair=replaceCompared(selection.items,shelf.rows);
  const toggle=(item:ShopItem)=>select({query:search,items:toggleCompare(pair,item)});
  const open=(item:ShopItem)=>{Keyboard.dismiss();driver.show({kind:'listing',id:item.id});};
  const alert=()=>{Keyboard.dismiss();driver.show({kind:'tool',district:'mercado',tool:'wanted',with:search});};
  const next=failure??shelf.next;
  const advance=()=>{if(active && next && !loading && !comparing)more(next);};
  const card=(item:ShopItem,hero=false)=>{
    const selected=pair.some(x=>x.id===item.id);
    return <Card item={item} pins={pins} onPress={()=>open(item)} hero={hero}
      width={hero?width-2*EDGE:(width-2*EDGE-(columns-1)*BETWEEN)/columns}
      selected={selected} toggle={selected||pair.length<2?()=>toggle(item):undefined}/>;
  };
  const spotlight = !search && !still && height>=640 && fontScale<=1.22 && photoFor(shelf.rows[0]?.image,SERVER_URL) ? shelf.rows[0] : null;
  const compare=comparing && pair.length===2;
  return <View style={kit.grow}>
    <View pointerEvents={compare?'none':'auto'} importantForAccessibility={compare?'no-hide-descendants':'auto'} style={kit.grow}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[words.title,kit.grow,compact && styles.smallTitle]} numberOfLines={1} adjustsFontSizeToFit>{S.shopTitle}</Text>
        <Short label={H.myStall} icon="stall" compact={compact} onPress={()=>driver.show({kind:'hub',district:'mercado'})}/>
        <Short label={H.sellShort} icon="plus" compact={fontScale>1.25} onPress={()=>driver.show({kind:'sell',fields:{}})}/>
        <Pressable accessibilityRole="button" accessibilityLabel={S.shopClose} onPressIn={tap} onPress={driver.close}
          style={({pressed})=>[styles.short,pressed && kit.quietDown]}>
          <Icon name="close" size={22} tint={ink.title} weight={1.9}/>
        </Pressable>
      </View>
      <View style={styles.rule}/>
      <View style={[recess,styles.searchBar]}>
        <Icon name="search" size={20} tint={ink.soft}/>
        <TextInput value={query} onChangeText={setQuery} maxLength={80} placeholder={W.example}
          accessibilityLabel={S.shopSearch} placeholderTextColor={ink.soft} style={styles.search}
          returnKeyType="search" autoCorrect={false}/>
        {!!query && <Pressable accessibilityRole="button" accessibilityLabel={W.removeSearch} style={styles.short} onPress={()=>setQuery('')}>
          <Icon name="close" size={17} tint={ink.soft}/>
        </Pressable>}
        {!!search && <View style={styles.pin}><SaveMark mark={markQuery(query)} pins={pins}/></View>}
      </View>
      <FlatList
        key={columns} style={kit.grow} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        data={spotlight?shelf.rows.slice(1):shelf.rows}
        keyExtractor={item=>item.id} numColumns={columns}
        columnWrapperStyle={columns>1?styles.gridRow:undefined}
        contentContainerStyle={styles.grid} initialNumToRender={still?3:5} windowSize={still?3:5}
        maxToRenderPerBatch={still?3:6} showsVerticalScrollIndicator={false}
        onEndReached={failure || still || !shelf.rows.length?undefined:advance} onEndReachedThreshold={.35}
        renderItem={({item})=>card(item)}
        ListHeaderComponent={<View style={{gap:10}}>
          <MeetCheckIn/>
          <SavedRow pins={pins} open={pin=>{
            if(pin.kind==='video')return pins.openVideo(pin);
            if(pin.kind==='query')setQuery(pin.value);
            else driver.show({kind:'listing',id:pin.value});
          }}/>
          {search ? <>
            {changes.map(({from,to})=><Text key={from} style={words.soft}>{W.correction(from,to)}</Text>)}
            {search.length>=3 && !!shelf.rows.length && <Pressable onPress={alert} accessibilityRole="button" style={styles.action}>
              <Icon name="bell" size={18}/><Text style={[words.soft,kit.grow,{color:ink.title}]}>{W.alert}</Text>
              <Icon name="next" size={17}/>
            </Pressable>}
          </> : <Pressable accessibilityRole="button" onPress={()=>driver.show({kind:'tool',district:'mercado',tool:'street'})}
            style={({pressed})=>[styles.action,pressed&&kit.quietDown]}>
            {still||!shelf.rows.length?<Icon name="town" size={22}/>:<Sculpture size={52} id={marketId}/>}
            <Text style={[words.heading,kit.grow]}>{TOOLS.street!.title}</Text>
            <Icon name="next" size={18}/>
          </Pressable>}
          {spotlight && card(spotlight,true)}
        </View>}
        ListEmptyComponent={loading || spotlight ? null : <Nothing failed={!!failure} query={search} retry={advance} change={setQuery}/>}
        ListFooterComponent={<Footer loading={loading} failed={!!failure && shelf.rows.length>0}
          more={!failure && next!==null} retry={advance}/>}
      />
      {pair.length>0 && <CompareTray amount={pair.length} clear={()=>select({query:search,items:[]})} compare={()=>show(true)}/>}
    </View>
    {compare && active && <Compare withRoxi items={pair} open={open} remove={toggle} close={()=>show(false)}/>}
  </View>;
}

function Short({label,icon,compact,onPress}:{label:string;icon:'stall'|'plus';compact:boolean;onPress:()=>void}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={tap} onPress={onPress}
    style={({pressed})=>[obsidian,styles.short,pressed && kit.quietDown]}>
    {compact?<Icon name={icon} size={21}/>:<Text style={styles.shortText}>{label}</Text>}
  </Pressable>;
}

function Card({item,onPress,pins,width,hero,selected,toggle}:{
  item:ShopItem;onPress:()=>void;pins:Pins;width:number;hero:boolean;selected:boolean;toggle?:()=>void;
}){
  const [broken,fail]=useState(false);
  const uri=photoFor(item.image,SERVER_URL);
  const seller=item.seller;
  const booth=typeof seller?.yayId==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(seller.yayId) &&
    typeof seller.name==='string' && seller.name.trim()?seller:null;
  const sponsor=item.featured===true?S.shopFeatured:null;
  return <View style={[styles.case,{width},hero && styles.hero,selected&&styles.chosen]}>
    <Pressable accessibilityRole="button" accessibilityLabel={[sponsor,item.title,item.detail,item.place].filter(Boolean).join(', ')}
      onPressIn={tap} onPress={onPress} style={({pressed})=>pressed && styles.cardDown}>
      {uri&&!broken?<Image source={{uri}} onError={()=>fail(true)} style={[styles.cardPhoto,hero && styles.heroPhoto]}
        resizeMode={hero?'contain':'cover'} accessibilityIgnoresInvertColors />:
        <View style={[styles.cardPhoto,styles.cardEmpty]}><Icon name="tag" size={30}/></View>}
      <View style={styles.info}>
        {!!sponsor && <Text style={styles.paid}>{sponsor}</Text>}
        <Text style={[styles.cardPrice,hero && styles.heroPrice]}>{item.detail}</Text>
        <Text style={hero?words.heading:styles.cardTitle} numberOfLines={2}>{item.title}</Text>
        {!!item.place && <Text style={words.label} numberOfLines={1}>{item.place}</Text>}
      </View>
    </Pressable>
    <SaveMark mark={markListing(item.id,item.title)} pins={pins}/>
    <View style={styles.actions}>
      {hero && booth && <Pressable accessibilityRole="button" accessibilityLabel={booth.name+'. '+STALL.visit}
        onPress={()=>driver.show({kind:'tool',district:'mercado',tool:'stall',with:booth.yayId})} style={styles.seller}>
        <Icon name="stall" size={17}/><Text style={[words.label,{flexShrink:1}]} numberOfLines={1}>{booth.name}</Text>
      </Pressable>}
      {toggle && <CompareChoice item={item} selected={selected} toggle={toggle}/>}
    </View>
  </View>;
}

/** Nobody sells that: the phone can say when somebody does. And an empty market is waiting for its first seller. */
function Nothing({ failed, query, retry, change }: { failed: boolean; query: string; retry: () => void; change:(q:string)=>void }) {
  const near = useMemo(()=>!failed && query ? nearbySearches(query,require('../market/places.json')) : [],[failed,query]);
  if (failed) return <View style={styles.nothing}><Text style={styles.note}>{S.shopError}</Text><Quiet label={S.shopRetry} onPress={retry} /></View>;
  if (query) return (
    <View style={styles.nothing}>
      <Text style={styles.note}>{ST.noMatch(query)}</Text>
      <Gold label={ST.offers} onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool: 'trade', with: 'new:' + query.slice(0, 84) })} />
      {query.length>=3 && <Quiet label={S.shopTell} icon="bell" onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool: 'wanted', with: query })} />}
      {near.length>0 && <Text style={styles.note}>{ST.nearby}</Text>}
      {near.map(item=><Quiet key={item.query} label={ST.town(item.name)} icon="route" onPress={()=>change(item.query)}/>)}
      <Quiet label={ST.newSearch} icon="search" onPress={()=>change('')}/>
    </View>
  );
  return <View style={styles.nothing}>
    <Interior district="mercado" motion={false}>
      <View style={styles.first}><Sculpture id={marketId} size={140}/></View>
    </Interior>
    <Text style={styles.note}>{ST.noPosts}</Text>
    <Gold label={ST.offers} icon="tag" onPress={() => driver.go('/lo-busco')} />
    <Quiet label={S.shopPublish} icon="camera" onPress={() => driver.show({ kind: 'sell', fields: {} })} />
  </View>;
}

function Footer({ loading, failed, more, retry }: { loading: boolean; failed: boolean; more:boolean; retry: () => void }) {
  if (loading) return <ActivityIndicator color={ink.gold} style={styles.footer} />;
  return failed || more ? <View style={styles.footer}><Quiet label={failed?S.shopRetry:W.more} onPress={retry} /></View> : null;
}

const styles = StyleSheet.create({
  session: {flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingHorizontal:14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor:color.metalSoft},
  sessionControl: { minHeight:46, flexShrink:1, justifyContent:'center', paddingHorizontal:6 },
  root: { flex: 1, backgroundColor: '#04060A' },
  behind:{position:'absolute',top:0,bottom:0,left:0,right:0,opacity:0},
  header:{flexDirection:'row',alignItems:'center',gap:6,paddingLeft:16,paddingRight:8,paddingTop:5},
  smallTitle:{fontSize:26},
  rule:{height:1,marginTop:6,marginBottom:12,backgroundColor:'#49371C',backgroundImage:'linear-gradient(90deg, #231D15 0%, #E0AC5D 35%, #FFF1CC 58%, #281F11 100%)'},
  short:{minHeight:48,minWidth:48,paddingHorizontal:10,borderRadius:16,justifyContent:'center',alignItems:'center'},
  shortText:{...words.soft,color:ink.title},
  sellText:{color:color.text,fontSize:type.pill},
  closeText:{color:color.metal,fontSize:type.button},
  searchBar:{flexDirection:'row',alignItems:'center',marginHorizontal:EDGE,marginBottom:8,paddingLeft:14},
  search:{flex:1,minHeight:54,paddingHorizontal:8,paddingVertical:10,color:ink.text,fontSize:16},
  pin:{width:52,height:54},
  grid:{paddingHorizontal:EDGE,paddingBottom:space[7],gap:14},
  gridRow:{gap:BETWEEN},
  action:{minHeight:48,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:4},
  case:{alignSelf:'flex-start',borderRadius:19,overflow:'hidden',backgroundColor:'#101115',borderWidth:1,borderColor:'#29272A'},
  hero:{backgroundImage:'linear-gradient(149deg, #302211 0%, #171719 52%, #0B0D11 95%)',borderColor:'#765D38'},
  chosen:{borderColor:ink.gold},
  cardDown:{opacity:.8},
  cardPhoto:{width:'100%',aspectRatio:1,backgroundColor:'#08090C'},
  heroPhoto:{aspectRatio:1.77,maxHeight:295},
  cardEmpty:{alignItems:'center',justifyContent:'center'},
  info:{gap:3,paddingHorizontal:11,paddingTop:10,paddingBottom:7},
  paid:{...words.label,color:'#F5CC89',fontWeight:'600'},
  cardPrice:{...words.body,color:ink.gold,fontVariant:['tabular-nums'],fontWeight:'600'},
  heroPrice:{fontSize:22,lineHeight:27},
  cardTitle:{...words.soft,color:ink.text},
  actions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',justifyContent:'space-between',gap:6,paddingHorizontal:10},
  seller:{flexDirection:'row',alignItems:'center',minHeight:48,gap:7,maxWidth:'55%'},
  doing: { color: color.void, backgroundColor: color.metal, textAlign: 'center', fontSize: type.pill, fontWeight: '600', paddingVertical: space[2], paddingHorizontal: space[4] },
  note: { color: color.textSecondary, fontSize: type.status, textAlign: 'center', padding: space[6] },
  footer: { margin: space[5] },
  first: { height:178,alignItems:'center',justifyContent:'center' },
  nothing: { paddingHorizontal: space[4], paddingBottom: space[5] },
});
