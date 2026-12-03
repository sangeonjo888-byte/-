import {Text as RawText} from 'react-native';
import {Text,useLanguage} from './i18n';
import React,{useState} from 'react';
import {View} from 'react-native';
import {authRequest,clearSession,Food,User} from './api';
import {Btn,Notice,PrivatePhoto,u,useLoad} from './ui';

export default function AccountScreen({base,user,onUser,onFood,onSettings}:{base:string;user:User|null;onUser:(u:User|null)=>void;onFood:(f:Food)=>void;onSettings:()=>void}) {
  const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
  async function run(action:()=>Promise<void>) {setBusy(true);setNotice('');try{await action();}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
  if(!user)return <View style={u.block}><Text style={u.title}>나의 음식 여행</Text><Text style={u.text}>먹어본 음식과 여행의 순간을 모아보세요.</Text><View style={u.card}><Text style={u.subtitle}>Google 계정으로 시작하기</Text><Text style={u.text}>Google 로그인 연동 예정입니다. 연결이 완료되면 개인 기록과 챌린지 참여를 이용할 수 있어요.</Text><Btn title="Google 로그인 · 연동 준비 중" disabled onPress={()=>{}}/></View><Btn title="서버 연결 설정" ghost onPress={onSettings}/></View>;
  return <View style={u.block}><Text style={u.title}>{user.nickname}님의 기록</Text><Text style={u.text}>{user.email}</Text>
    <MyRecords base={base} onFood={onFood}/><Notice text={notice}/><Btn title="서버 연결 설정" ghost onPress={onSettings}/><Btn title="로그아웃" ghost disabled={busy} onPress={()=>run(async()=>{try{await authRequest(base,'/api/auth/logout',{method:'POST'});}finally{await clearSession(base);onUser(null);}})}/>
  </View>;
}

type Flags=Food&{favorite:boolean;eaten:boolean;wanted:boolean;collected:boolean};
type Stats={total_exp:number;grade:string;streak:number;next_grade_exp:number};
type RecordRow={record_id:number;total_score:number;exp:number;season:string;photo_url:string};
type ReviewRow={review_id:number;food_id:number;rating:number;memo:string;public:boolean;photo_url:string|null};
type SavedCombo={combination_id:number;name:string};
function MyRecords({base,onFood}:{base:string;onFood:(f:Food)=>void}) {
  const foods=useLoad<Flags[]>(base,'/api/users/me/foods',true);const stats=useLoad<Stats>(base,'/api/users/me/stats',true);const reviews=useLoad<ReviewRow[]>(base,'/api/users/me/reviews',true);const combos=useLoad<SavedCombo[]>(base,'/api/users/me/combinations',true);const challenges=useLoad<RecordRow[]>(base,'/api/users/me/challenges',true);const [notice,setNotice]=useState('');const [section,setSection]=useState('foods');
  async function remove(path:string,reload:()=>void){try{await authRequest(base,path,{method:'DELETE'});reload();stats.reload();setNotice('삭제했어요.');}catch(e){setNotice((e as Error).message);}}
  return <View style={u.block}>{stats.data&&<View style={u.card}><Text style={u.title}>{stats.data.grade}</Text><Text style={u.text}>{stats.data.total_exp} EXP · 연속 참여 {stats.data.streak}일</Text><Text style={u.small}>다음 등급까지 {stats.data.next_grade_exp} EXP</Text></View>}
    <View style={u.row}>{[['foods','도감'],['reviews','리뷰'],['combos','저장 조합'],['challenges','챌린지']].map(([key,label])=><Btn key={key} title={label} ghost={section!==key} onPress={()=>setSection(key)}/>)}</View>
    {section==='foods'&&<>{foods.data?.length===0&&<Text style={u.text}>도감에서 즐겨찾기나 먹어본 음식을 저장해 보세요.</Text>}{foods.data?.map(f=><View key={f.food_id} style={u.card}><Text style={u.subtitle}>{f.name_ko}</Text><Text style={u.text}>{[f.favorite&&'즐겨찾기',f.eaten&&'먹어봄',f.wanted&&'먹고 싶음',f.collected&&'챌린지 수집'].filter(Boolean).join(' · ')}</Text><View style={u.row}><Btn title="상세 보기" onPress={()=>onFood(f)}/><Btn title="기록 삭제" ghost onPress={()=>remove(`/api/users/me/foods/${f.food_id}`,foods.reload)}/></View></View>)}</>}
    {section==='reviews'&&<>{reviews.data?.length===0&&<Text style={u.text}>아직 리뷰가 없어요.</Text>}{reviews.data?.map(r=><View key={r.review_id} style={u.card}><Text style={u.subtitle}>{'★'.repeat(r.rating)} · {r.public?'공개':'나만 보기'}</Text><RawText style={u.text}>{r.memo}</RawText>{r.photo_url&&<PrivatePhoto base={base} path={r.photo_url}/>}<Btn title="리뷰 삭제" ghost onPress={()=>remove(`/api/reviews/${r.review_id}`,reviews.reload)}/></View>)}</>}
    {section==='combos'&&<>{combos.data?.length===0&&<Text style={u.text}>편의점 메뉴에서 조합을 저장해 보세요.</Text>}{combos.data?.map(c=><View key={c.combination_id} style={u.card}><Text style={u.subtitle}>{c.name}</Text><Btn title="저장 해제" ghost onPress={()=>remove(`/api/users/me/combinations/${c.combination_id}`,combos.reload)}/></View>)}</>}
    {section==='challenges'&&<>{challenges.data?.length===0&&<Text style={u.text}>첫 촬영 미션에 참여해 보세요.</Text>}{challenges.data?.map(c=><View key={c.record_id} style={u.card}><Text style={u.subtitle}>{c.total_score}점 · +{c.exp} EXP</Text><Text style={u.small}>{c.season}</Text>{c.photo_url&&<PrivatePhoto base={base} path={c.photo_url}/>}<Btn title="제출 사진 삭제" ghost onPress={()=>remove(`/api/challenge-records/${c.record_id}/photo`,challenges.reload)}/><Btn title="참여 기록 삭제 (점수·경험치 회수)" ghost onPress={()=>remove(`/api/challenge-records/${c.record_id}`,challenges.reload)}/></View>)}</>}
    <Notice text={notice||foods.error||stats.error||reviews.error||combos.error||challenges.error}/>
  </View>;
}
