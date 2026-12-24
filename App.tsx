import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Linking, Pressable,
  ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme, useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { commit, examples, filterRows, label, originalLabel, scan, type Change, type Filter } from './src/engine';
import { AccessError, book, model, readCards } from './src/device';

const day = { bg:'#FFFFFF', ink:'#19191E', dim:'#686870', edge:'#E9E9EC', fill:'#F4F4F6', accent:'#5747CD', check:'#6254DC' };
const night = { bg:'#131316', ink:'#F5F5F7', dim:'#AAAAB4', edge:'#303036', fill:'#222227', accent:'#B3ABFF', check:'#7569E3' };
type Report = { demo:boolean; total:number; limited:boolean; rows:Change[] };
type Result = { saved:Change[]; skipped:number; undo:boolean; demo:boolean };
const filters: Filter[] = ['All','Case','Spacing'];
const smart = !!model?.available();
const countNames = (n:number) => n + (n === 1 ? ' name' : ' names');

export default function App() {
  return <SafeAreaProvider><StatusBar style="auto"/><Review/></SafeAreaProvider>;
}

function Review() {
  const color = useColorScheme() === 'dark' ? night : day;
  const {fontScale,width} = useWindowDimensions();
  const compact = fontScale > 1.25 || width < 355;
  const [report,setReport] = useState<Report|null>(null);
  const [picked,setPicked] = useState(new Set<string>());
  const [history,setHistory] = useState<Change[]>([]);
  const [result,setResult] = useState<Result|null>(null);
  const [review,setReview] = useState(false);
  const [busy,setBusy] = useState('');
  const [query,setQuery] = useState('');
  const [search,setSearch] = useState(false);
  const [filter,setFilter] = useState<Filter>('All');
  const [ai,setAi] = useState(smart);
  const stop = useRef(false);
  const writing = useRef(false);
  const rows = report?.rows ?? [];
  const visible = filterRows(rows,filter,query);
  const all = visible.length > 0 && visible.every(c => picked.has(c.before.id));
  const batch = rows.filter(c => picked.has(c.before.id));
  const body = [s.body,{color:color.dim}];
  const title = [s.title,{color:color.ink}];

  function toggle(items:Change[], remove:boolean) {
    const next = new Set(picked);
    for (const c of items) remove ? next.delete(c.before.id) : next.add(c.before.id);
    setPicked(next);
    if (!next.size) setReview(false);
  }

  function clear() {
    setPicked(new Set()); setReview(false); setQuery(''); setSearch(false); setFilter('All'); setResult(null);
  }

  function home() {
    clear(); setReport(null);
  }

  async function run(demo:boolean) {
    stop.current = false;
    setBusy('Checking names…');
    try {
      const {cards,limited} = demo ? {cards:examples,limited:false} : await readCards();
      const candidates = scan(cards);
      const changes:Change[] = [];
      for (const [i,c] of candidates.entries()) {
        if (stop.current) return;
        if (ai && model) {
          setBusy('Checking '+(i+1)+' of '+candidates.length+'…');
          if (!await model.isPersonal(label(c.before))) continue;
        }
        changes.push(c);
      }
      if (!stop.current) {
        clear();
        setReport({demo,total:cards.length,limited,rows:changes});
      }
    } catch (error) {
      if (stop.current) return;
      if (error instanceof AccessError) {
        Alert.alert('Contacts access',error.message,[
          {text:'Cancel',style:'cancel'},{text:'Open Settings',onPress:()=>void Linking.openSettings()},
        ]);
      } else {
        Alert.alert('Couldn’t finish the scan',ai ? 'Try again with the on-device check off.' :
          'Check Contacts access and your Expo Go version. You can also try the sample.');
      }
    } finally { setBusy(''); }
  }

  async function write(undo:boolean, items:Change[], demo:boolean) {
    if (writing.current) return;
    writing.current = true;
    setBusy(undo ? 'Restoring names…' : 'Saving names…');
    try {
      const saved = demo ? items : await commit(book,items,undo);
      const ids = new Set(saved.map(c => c.before.id));
      if (!demo) {
        if (undo) setHistory(history.filter(c => !ids.has(c.before.id)));
        else if (saved.length) setHistory(saved);
      }
      clear();
      if (report && !undo) setReport({...report,rows:rows.filter(c => !ids.has(c.before.id))});
      if (undo && demo && report) setReport({...report, rows:scan(examples)});
      else if (undo) setReport(null);
      setResult({saved,skipped:items.length-saved.length,undo,demo});
    } finally { writing.current=false; setBusy(''); }
  }

  function confirm(undo=false) {
    const demo = !!report?.demo;
    const items = undo ? (demo ? result?.saved ?? [] : history) : batch;
    if (!items.length || writing.current) return;
    if (demo) { void write(undo,items,true); return; }
    const action = undo ? 'Restore' : 'Save';
    Alert.alert(action+' '+countNames(items.length)+'?',
      (undo ? 'Names edited since saving will be skipped.' :
        'Only these names will change. You can undo the latest save until you reload or close the app.') +
      ' Changes may sync to your other devices.',
      [{text:'Cancel',style:'cancel'},{text:action,onPress:()=>void write(undo,items,false)}]);
  }

  function link(text:string, onPress:()=>void) {
    return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[s.touch,{opacity:pressed ? 0.5 : 1}]}>
      <Text style={[s.link,{color:color.accent}]}>{text}</Text>
    </Pressable>;
  }

  function button(text:string, onPress:()=>void, disabled=false) {
    return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={onPress}
      style={({pressed})=>[s.primary,{backgroundColor:disabled?color.fill:color.ink,opacity:pressed ? 0.78 : 1}]}>
      <Text style={[s.cta,{color:disabled?color.dim:color.bg}]}>{text}</Text>
    </Pressable>;
  }

  function icon(name:React.ComponentProps<typeof Ionicons>['name'],desc:string,onPress:()=>void) {
    return <Pressable accessibilityRole="button" accessibilityLabel={desc} onPress={onPress} style={s.icon}>
      <Ionicons name={name} color={color.ink} size={22}/>
    </Pressable>;
  }

  function row({item:c}:{item:Change}) {
    const active = picked.has(c.before.id);
    return <Pressable accessibilityRole="checkbox" accessibilityState={{checked:active}}
      accessibilityLabel={label(c.before)+' to '+label(c.after)+', '+c.reason}
      accessibilityHint={review?'Removes this edit from the save list':'Toggles this edit'}
      style={({pressed})=>[s.row,{borderColor:color.edge,backgroundColor:pressed?color.fill:color.bg}]}
      onPress={()=>toggle([c],active)}>
      <View style={s.flex}>
        <Text style={[s.name,{color:color.ink}]}>{label(c.after)}</Text>
        <Text style={[s.old,{color:color.dim}]}>{originalLabel(c)}</Text>
      </View>
      {review ? <Ionicons name="remove-circle-outline" size={23} color={color.dim}/> :
        <View style={[s.check,{borderColor:active?color.check:color.dim,backgroundColor:active?color.check:color.bg}]}>
          {active&&<Ionicons name="checkmark" color="#fff" size={16}/>}
        </View>}
    </Pressable>;
  }

  function landing() {
    return <ScrollView contentContainerStyle={s.landing} alwaysBounceVertical={false}>
      <View style={s.center}>
        <Image source={require('./assets/mark.png')} style={s.mark} accessible={false}/>
        <Text accessibilityRole="header" style={[title,s.middle]}>Rename Contacts</Text>
        <Text style={[body,s.middle,s.intro]}>Fix capitalization and extra spaces. Choose which names to keep.</Text>
      </View>
      {history.length>0 && link('Undo last save · '+history.length,()=>confirm(true))}
      {smart && <View style={s.between}>
        <Text style={[body,s.flex]}>On-device AI check</Text>
        <Switch accessibilityLabel="On-device AI check" value={ai} onValueChange={setAi}/>
      </View>}
      {button('Scan contacts',()=>void run(false))}
      {link('Try sample names',()=>void run(true))}
      <View style={s.private}><Ionicons name="lock-closed-outline" size={14} color={color.dim}/>
        <Text style={[s.small,{color:color.dim}]}>Names stay on this device</Text>
      </View>
    </ScrollView>;
  }

  function receipt() {
    const n = result?.saved.length ?? 0;
    const left = rows.length;
    const heading = !result ? 'No changes found' : !n ? 'No changes saved' :
      countNames(n)+(result.undo?' restored':result.demo?' previewed':' saved');
    return <ScrollView contentContainerStyle={s.landing}>
      <View style={s.center}>
        <Ionicons name={result?.skipped?'information-circle-outline':'checkmark-circle-outline'} size={52} color={color.accent}/>
        <Text accessibilityRole="header" style={[title,s.middle,{marginTop:20}]}>{heading}</Text>
        <Text style={[body,s.middle,s.intro]}>{!result ? (report?.total ?? 0)+' contacts scanned. No formatting fixes to review.' :
          result.demo?'Sample only. Your contacts are untouched.':result.undo?'Later edits were left alone.':'Only the names you selected were updated.'}</Text>
        {!!result?.skipped && <Text style={[body,s.middle,s.intro]}>{result.skipped} skipped. A name may have changed or become unavailable.</Text>}
        {report?.limited && link('Manage limited access',()=>void Linking.openSettings())}
        {!!n && !result?.undo && link(result?.demo?'Undo preview':'Undo this save',()=>confirm(true))}
      </View>
      {result && left>0 && button('Review remaining ('+left+')',clear)}
      {result && left>0 ? link('Done',home) : button('Done',home)}
    </ScrollView>;
  }

  function list() {
    return <KeyboardAvoidingView style={s.flex} behavior="padding">
      <View style={[s.between,{paddingHorizontal:10}]}>
        {icon('chevron-back','Back',()=>review?setReview(false):home())}
        <Text style={[s.nav,{color:color.ink}]}>{report?.demo?'Sample contacts':'Contacts'}</Text>
        {review ? <View style={s.icon}/> : icon(search?'close':'search',search?'Close search':'Search names',()=>{
          setQuery(''); setSearch(!search);
        })}
      </View>
      <FlatList key={review?'review':'suggestions'} data={review?batch:visible} keyExtractor={c=>c.before.id}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" renderItem={row}
        contentContainerStyle={s.list}
        ListHeaderComponent={<View>
          <Text accessibilityRole="header" style={title}>{review?'Review edits':'Suggestions'}</Text>
          <Text style={[body,{marginTop:5}]}>{review ? countNames(batch.length)+' selected' :
            report?.total+' scanned  ·  '+rows.length+' to review'}</Text>
          {report?.limited && !review && link('Limited access · Open Settings',()=>void Linking.openSettings())}
          {review ? <Text style={[s.caption,{color:color.dim}]}>{report?.demo?'This preview won’t edit your contacts.':'Tap a name to remove it from this batch.'}</Text> :
            <>
              {search && <TextInput accessibilityLabel="Search names" autoFocus value={query} onChangeText={setQuery}
                placeholder="Search names" placeholderTextColor={color.dim} style={[s.input,{color:color.ink,backgroundColor:color.fill}]}
                clearButtonMode="while-editing" autoCorrect={false}/>}
              <View style={[s.between,s.filters,{borderColor:color.edge}]}>
                <View style={s.tabs}>{filters.map(f=>
                  <Pressable key={f} accessibilityRole="tab" accessibilityState={{selected:f===filter}}
                    style={[s.tab,{borderColor:f===filter?color.ink:'transparent'}]} onPress={()=>setFilter(f)}>
                    <Text style={[s.link,{color:f===filter?color.ink:color.dim}]}>{f}</Text>
                  </Pressable>)}</View>
                {!compact && visible.length>0 && link(all?'Clear':filter==='All'&&!query?'Select all':'Select shown',()=>toggle(visible,!all))}
              </View>
              {compact && visible.length>0 && link(all?'Clear':'Select shown',()=>toggle(visible,!all))}
            </>}
        </View>}
        ListEmptyComponent={<View style={{paddingVertical:32}}>
          <Text style={[body,s.middle]}>No matches</Text>
          {link('Clear filters',()=>{setQuery('');setFilter('All')})}
        </View>}/>
      <View style={[s.footer,{borderColor:color.edge}]}>
        {review ? button((report?.demo?'Preview ':'Save ')+countNames(batch.length),()=>confirm()) :
          button(batch.length?'Review selected ('+batch.length+')':'Select names to review',()=>setReview(true),!batch.length)}
      </View>
    </KeyboardAvoidingView>;
  }

  return <SafeAreaView style={[s.flex,{backgroundColor:color.bg}]}>
    {busy ? <View style={[s.center,{gap:16}]}>
      <ActivityIndicator color={color.accent}/>
      <Text accessibilityLiveRegion="polite" style={body}>{busy}</Text>
      {!writing.current && link('Cancel',()=>{stop.current=true})}
    </View> : result || (report && !rows.length) ? receipt() : report ? list() : landing()}
  </SafeAreaView>;
}

const s=StyleSheet.create({
  flex:{flex:1},
  landing:{flexGrow:1,paddingHorizontal:26,paddingBottom:16,gap:8},
  center:{flexGrow:1,justifyContent:'center',alignItems:'center',paddingVertical:30},
  middle:{textAlign:'center'},
  mark:{width:152,height:130,marginBottom:12,resizeMode:'contain'},
  title:{fontSize:32,fontWeight:'700',letterSpacing:-1.25},
  body:{fontSize:16,lineHeight:23,letterSpacing:-.22},
  intro:{maxWidth:292,marginTop:12},
  small:{fontSize:13,letterSpacing:-.1},
  caption:{fontSize:14,marginVertical:12},
  private:{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:5,marginTop:8},
  between:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap'},
  nav:{fontSize:16,fontWeight:'600',letterSpacing:-.32},
  icon:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  link:{fontSize:15,fontWeight:'500',letterSpacing:-.25},
  touch:{minHeight:44,alignItems:'center',justifyContent:'center'},
  primary:{padding:15,minHeight:52,borderRadius:14,alignItems:'center',justifyContent:'center'},
  cta:{fontSize:17,fontWeight:'600',letterSpacing:-.32,textAlign:'center'},
  list:{paddingHorizontal:23,paddingTop:20,paddingBottom:32},
  input:{fontSize:16,minHeight:44,paddingHorizontal:14,borderRadius:10,marginTop:14},
  filters:{marginTop:14,borderBottomWidth:StyleSheet.hairlineWidth},
  tabs:{flexDirection:'row',gap:15,flexWrap:'wrap'},
  tab:{minWidth:44,minHeight:46,justifyContent:'center',borderBottomWidth:2},
  row:{flexDirection:'row',gap:14,alignItems:'center',paddingVertical:15,minHeight:77,borderBottomWidth:StyleSheet.hairlineWidth},
  name:{fontSize:17,fontWeight:'600',letterSpacing:-.35},
  old:{fontSize:15,marginTop:4,letterSpacing:-.15},
  check:{height:21,width:21,borderRadius:7,borderWidth:1,alignItems:'center',justifyContent:'center'},
  footer:{borderTopWidth:StyleSheet.hairlineWidth,paddingHorizontal:23,paddingTop:14,paddingBottom:12}
});
