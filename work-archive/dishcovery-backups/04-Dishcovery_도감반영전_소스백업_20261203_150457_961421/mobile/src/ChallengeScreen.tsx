import {Text,useLanguage} from './i18n';
import React,{useState} from 'react';
import {Image,View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {authRequest,Food,Photo,User} from './api';
import {Btn,Loading,Notice,pick,photoBody,PhotoCredit,u,useLoad} from './ui';
type Level='beginner'|'intermediate'|'advanced';
const levels:{key:Level;label:string}[]=[{key:'beginner',label:'초보'},{key:'intermediate',label:'중수'},{key:'advanced',label:'고수'}];
type Mission={mission_id:number;mission_date:string;difficulty:Level;label:string;guide:string;weights:Record<string,number>;food:Food;reference:Photo;notice:string};
type Ranking={season:string;entries:{rank:number;nickname:string;score:number;user_id:number}[]};
type Score={subscores:Record<string,number>;weights:Record<string,number>;total_score:number;exp:number;stats:{grade:string;total_exp:number}};
export default function ChallengeScreen({base,user,onLogin}:{base:string;user:User|null;onLogin:()=>void}) {
  const [level,setLevel]=useState<Level>('beginner');
  return <View style={u.block}><Text style={u.title}>오늘의 K-Food 챌린지</Text><Text style={u.text}>처음이라면 초보부터! 나에게 맞는 난이도를 선택하세요.</Text><View style={u.row}>{levels.map(l=><Btn key={l.key} title={l.label} ghost={l.key!==level} onPress={()=>setLevel(l.key)}/>)}</View><LevelMission key={level} base={base} user={user} onLogin={onLogin} level={level}/></View>;
}
function LevelMission({base,user,onLogin,level}:{base:string;user:User|null;onLogin:()=>void;level:Level}) {
  const mission=useLoad<Mission>(base,`/api/challenges/today?difficulty=${level}`);const ranking=useLoad<Ranking>(base,`/api/rankings?difficulty=${level}`);
  const [photo,setPhoto]=useState<ImagePicker.ImagePickerAsset|null>(null);const [result,setResult]=useState<Score|null>(null);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');
  async function choose(camera:boolean){try{const p=await pick(camera);if(p)setPhoto(p);}catch(e){setNotice((e as Error).message);}}
  async function submit(){if(!photo||!mission.data||busy)return;setBusy(true);setNotice('');try{setResult(await authRequest<Score>(base,'/api/challenge-records',{method:'POST',body:await photoBody(photo,{mission_id:String(mission.data.mission_id)})}));ranking.reload();}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
  const names:Record<string,string>={food:'동일 음식',shape:'형태',color:'색감',composition:'구도',plating:'담음새'};
  return <View style={u.block}><Loading active={mission.loading}/><Notice text={notice||mission.error}/>{mission.data&&<>
    <View style={u.card}><Text style={u.subtitle}>{mission.data.label} 미션</Text><Text style={u.text}>{mission.data.guide}</Text><Text style={u.small}>{Object.entries(mission.data.weights).filter(([,w])=>w>0).map(([k,w])=>`${names[k]} ${w}%`).join(' · ')}</Text></View>
    <Image source={{uri:base+mission.data.reference.url}} style={u.photo} resizeMode="contain"/><PhotoCredit photo={mission.data.reference}/><Text style={u.subtitle}>{mission.data.food.name_ko} · {mission.data.mission_date}</Text><Text style={u.small}>{mission.data.notice}</Text>
    {user?<><View style={u.row}><Btn title="카메라 촬영" disabled={busy||!!result} onPress={()=>choose(true)}/><Btn title="사진 선택" ghost disabled={busy||!!result} onPress={()=>choose(false)}/></View>{photo&&<Image source={{uri:photo.uri}} style={u.photo}/>}<Btn title={busy?'사진을 비교하고 있어요…':'미션 제출'} disabled={busy||!photo||!!result} onPress={submit}/><Text style={u.small}>개발 버전은 갤러리 사진도 제출할 수 있어요. 점수는 맛·품질을 평가하지 않아요.</Text></>:<Btn title="Google 로그인 연동 안내" onPress={onLogin}/>}</>}
    {result&&<View style={u.card}><Text style={u.title}>{result.total_score}점</Text><Text style={u.subtitle}>+{result.exp} EXP · {result.stats.grade}</Text>{Object.entries(result.subscores).filter(([key])=>result.weights[key]>0).map(([key,value])=><Text key={key} style={u.text}>{names[key]}: {value.toFixed(1)}점 × {result.weights[key]}%</Text>)}<Text style={u.small}>60점 이상이면 개인 수집 도감에 추가돼요.</Text></View>}
    <Text style={u.subtitle}>{levels.find(l=>l.key===level)?.label} 주간 랭킹</Text><Text style={u.small}>{ranking.data?.season} · 같은 난이도의 점수끼리 비교해요.</Text>{ranking.data?.entries.length===0&&<Text style={u.text}>이번 주 첫 참여자가 되어 보세요.</Text>}{ranking.data?.entries.map(r=><View key={r.user_id} style={[u.card,u.row]}><Text style={u.subtitle}>{r.rank}위</Text><Text style={u.text}>{r.nickname}</Text><Text style={u.subtitle}>{r.score}점</Text></View>)}<Notice text={ranking.error}/>
  </View>;
}
