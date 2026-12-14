import KoreaMap from './KoreaMap';
import {Text,useLanguage} from './i18n';
import React,{useEffect,useState} from 'react';
import {Image,Pressable,ScrollView,View} from 'react-native';
import {authRequest,jsonBody,User,Photo} from './api';
import {Btn,Field,Loading,Notice,pick,photoBody,PrivatePhoto,PhotoCredit,u,useLoad} from './ui';
type RegionalFood={region_food_id:number;name_ko:string;name_en:string;food_id:number|null;photo:Photo|null};
type Region={region_id:number;name_ko:string;map_x:number;map_y:number;foods:RegionalFood[];checked?:number;total?:number;progress?:number};
type Check={check_id:number;region_food_id:number;visited_on:string;place:string;memo:string;cover_photo_id:string|null;photos:{photo_id:string;url:string}[]};
const koreanDate=()=>new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10);

export default function TravelScreen({base,user,onLogin,onFood}:{base:string;user:User|null;onLogin:()=>void;onFood:(id:number)=>void}) {
  const {language,t}=useLanguage();
  const regions=useLoad<Region[]>(base,user?'/api/travel-map':'/api/regions',!!user);
  const [selected,setSelected]=useState<number|null>(null);
  const region=regions.data?.find(r=>r.region_id===selected);
  return <View style={u.block}><Text style={u.title}>지역별 음식 지도</Text><Text style={u.text}>지역을 골라 대표 음식을 살펴보고, 먹어본 음식을 기록하세요.</Text><Loading active={regions.loading}/><Notice text={regions.error}/>
    <Text style={u.small}>지역 표시를 누르거나 아래 목록에서 선택하세요.</Text><KoreaMap regions={regions.data||[]} selected={selected} onSelect={setSelected}/><Text style={u.small}>시·도 경계 참고 지도 · 세종은 음식 기록 준비 중</Text>
    {region&&<View style={u.card}><Text style={u.subtitle}>{region.name_ko}의 대표 음식</Text><ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{gap:12,paddingBottom:8}}>{region.foods.map(f=><View key={f.region_food_id} style={{width:220,gap:8}}>{f.photo?<><Image source={{uri:base+f.photo.url}} style={{width:220,height:145,borderRadius:14}} resizeMode="cover"/><PhotoCredit photo={f.photo}/></>:<View style={{height:145,borderRadius:14,backgroundColor:'#DDE7D6',alignItems:'center',justifyContent:'center',padding:16}}><Text style={u.text}>대표 음식 사진 준비 중</Text></View>}<Text style={u.subtitle}>{language==='en'?(f.name_en||t(f.name_ko)):f.name_ko}</Text>{f.food_id&&<Btn title="상세 보기" ghost onPress={()=>onFood(f.food_id!)}/>}</View>)}</ScrollView></View>}

    <View style={u.row}>{regions.data?.map(r=><Btn key={r.region_id} title={`${r.name_ko} ${r.progress??0}%`} ghost={selected!==r.region_id} onPress={()=>setSelected(r.region_id)}/>)}</View>
    {!user&&<Btn title="로그인하고 음식 기록하기" onPress={onLogin}/>}
    {region&&user&&<RegionChecks key={`${region.region_id}-${user.user_id}`} base={base} region={region} onChange={regions.reload}/>}
  </View>;
}
function RegionChecks({base,region,onChange}:{base:string;region:Region;onChange:()=>void}) {
  const {language}=useLanguage();
  const checks=useLoad<Check[]>(base,'/api/travel-checks',true);
  const [selected,setSelected]=useState<RegionalFood|null>(null);
  const [date,setDate]=useState(koreanDate());const [place,setPlace]=useState('');const [memo,setMemo]=useState('');const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
  const saved=checks.data?.find(c=>c.region_food_id===selected?.region_food_id);
  function choose(f:RegionalFood){setSelected(f);const row=checks.data?.find(c=>c.region_food_id===f.region_food_id);setDate(row?.visited_on||koreanDate());setPlace(row?.place||'');setMemo(row?.memo||'');setNotice('');}
  async function run(action:()=>Promise<void>){setBusy(true);setNotice('');try{await action();checks.reload();onChange();}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
  return <View style={u.block}>{region.foods.map(f=><Btn key={f.region_food_id} title={`${checks.data?.some(c=>c.region_food_id===f.region_food_id)?'✓':'○'} ${language==='en'?f.name_en:f.name_ko}`} ghost={selected?.region_food_id!==f.region_food_id} onPress={()=>choose(f)}/>)}
    {selected&&<View style={u.card}><Text style={u.subtitle}>{selected.name_ko}의 음식 기록</Text><Field label="방문 날짜 YYYY-MM-DD" value={date} onChange={setDate}/><Field label="어디에서 먹었나요?" value={place} onChange={setPlace}/><Field label="음식 기록 메모" value={memo} onChange={setMemo} multiline/><Btn title="먹어본 음식으로 저장" disabled={busy} onPress={()=>run(async()=>{await authRequest(base,`/api/travel-checks/${selected.region_food_id}`,jsonBody({visited_on:date,place,memo},'PUT'));setNotice('음식 기록을 저장했어요.');})}/>
    {saved&&<><Btn title={`사진 추가 (${saved.photos.length}/5)`} disabled={busy||saved.photos.length>=5} ghost onPress={()=>run(async()=>{const asset=await pick();if(asset)await authRequest(base,`/api/travel-checks/${saved.check_id}/photos`,{method:'POST',body:await photoBody(asset)});})}/>{saved.photos.map(photo=><View key={photo.photo_id} style={u.block}><PrivatePhoto base={base} path={photo.url}/><View style={u.row}><Btn title={saved.cover_photo_id===photo.photo_id?'✓ 대표 사진':'대표로 지정'} disabled={busy} ghost onPress={()=>run(async()=>{await authRequest(base,`/api/travel-photos/${photo.photo_id}/cover`,{method:'PUT'});})}/><Btn title="사진 삭제" disabled={busy} ghost onPress={()=>run(async()=>{await authRequest(base,`/api/travel-photos/${photo.photo_id}`,{method:'DELETE'});})}/></View></View>)}<Btn title="체크 해제·기록 삭제" ghost disabled={busy} onPress={()=>run(async()=>{await authRequest(base,`/api/travel-checks/${selected.region_food_id}`,{method:'DELETE'});setMemo('');setPlace('');})}/></>}
    </View>}<Notice text={notice||checks.error}/></View>;
}
