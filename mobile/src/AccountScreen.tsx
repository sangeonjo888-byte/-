import {Linking, Platform, Text as RawText, View} from 'react-native';
import {Text} from './i18n';
import React,{useEffect,useRef,useState} from 'react';
import {authRequest,clearSession,Food,jsonBody,request,storeTokens,User} from './api';
import {Btn,Field,Notice,PrivatePhoto,u,useLoad} from './ui';

export default function AccountScreen({base,user,onUser,onFood,onSettings}:{base:string;user:User|null;onUser:(u:User|null)=>void;onFood:(f:Food)=>void;onSettings:()=>void}) {
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [nickname,setNickname]=useState('');
  const [confirmEmail,setConfirmEmail]=useState<string|null>(null);
  const loginAttempt=useRef<AbortController|null>(null);
  useEffect(()=>()=>loginAttempt.current?.abort(),[base]);

  async function run(action:()=>Promise<void>) {
    setBusy(true);
    setNotice('');
    try {
      await action();
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function signIn() {
    if (loginAttempt.current) return;
    const popup = Platform.OS==='web' ? window.open('about:blank','_blank','popup,width=500,height=650') : null;
    if (Platform.OS==='web' && !popup) {
      setNotice('팝업을 허용한 뒤 Google 로그인을 다시 눌러 주세요.');
      return;
    }
    if (popup) popup.opener=null;
    const controller=new AbortController();
    loginAttempt.current=controller;
    void run(async()=>{
      try {
        const auth='/api/auth/google';
        const flow=await request<{state:string;proof:string;authorize_url:string}>(base,auth+'/start',{method:'POST'});
        if (controller.signal.aborted) return;
        if (popup) popup.location.replace(flow.authorize_url);
        else await Linking.openURL(flow.authorize_url);
        const deadline=Date.now()+5*60*1000;
        while (!controller.signal.aborted && !popup?.closed && Date.now()<deadline) {
          const {status}=await request<{status:string}>(base,auth+'/status?state='+encodeURIComponent(flow.state),{
            headers:{Authorization:'Bearer '+flow.proof},
          });
          if (controller.signal.aborted || popup?.closed) return;
          if(status==='failed') throw new Error('Google 계정 확인을 완료하지 못했어요. 다시 시도해 주세요.');
          if(status==='ready'){
            const session=await request<{access_token:string;refresh_token:string;user:User}>(
              base,auth+'/complete',jsonBody({state:flow.state,proof:flow.proof})
            );
            if(controller.signal.aborted) return;
            await storeTokens(base,session);
            onUser(session.user);
            return;
          }
          await new Promise(resolve=>setTimeout(resolve,1500));
        }
        if (!controller.signal.aborted && !popup?.closed) throw new Error('Google 로그인 시간이 지났어요. 다시 시도해 주세요.');
      } finally {
        popup?.close();
        loginAttempt.current=null;
      }
    });
  }

  if(!user)return <View style={u.block}>
    <Text style={u.title}>나의 음식 여행</Text>
    <Text style={u.text}>먹어본 음식과 여행의 순간을 모아보세요.</Text>
    <View style={u.card}>
      <Btn title={busy?'Google 계정 확인 중…':'Google 로그인'} disabled={busy} onPress={signIn}/>
      {busy && <Btn title="로그인 취소" ghost onPress={()=>loginAttempt.current?.abort()}/>}
    </View>
    <Notice text={notice}/>
    <Btn title="서버 연결 설정" ghost disabled={busy} onPress={onSettings}/>
  </View>;
  return <View style={u.block}>
    <Text style={u.title}>{user.nickname}님의 기록</Text>
    <RawText style={u.text}>{user.email}</RawText>
    {user.nickname_configured===false && <View style={u.card}>
      <Field label="사용할 닉네임" value={nickname} onChange={setNickname}/>
      <Btn title="닉네임 저장" disabled={busy||!nickname.trim()} onPress={()=>run(async()=>{
        const updated=await authRequest<User>(base,'/api/auth/me/nickname',jsonBody({nickname},'PUT'));
        onUser(updated);
      })}/>
    </View>}
    <MyRecords base={base} onFood={onFood}/>
    <Notice text={notice}/>
    <Btn title="서버 연결 설정" ghost disabled={busy} onPress={onSettings}/>
    <Btn title="로그아웃" ghost disabled={busy} onPress={()=>run(async()=>{
      try { await authRequest(base,'/api/auth/logout',{method:'POST'}); }
      finally { await clearSession(base);onUser(null); }
    })}/>
    {confirmEmail===null ? <Btn title="회원탈퇴" ghost disabled={busy} onPress={()=>setConfirmEmail('')}/>
    : <View style={u.card}>
      <Text style={u.text}>계정과 개인 기록을 삭제하려면 가입한 이메일을 입력해 주세요.</Text>
      <Field label="가입한 이메일" value={confirmEmail} onChange={setConfirmEmail}/>
      <Btn title="계정 삭제" disabled={busy||confirmEmail.trim().toLowerCase()!==user.email.toLowerCase()}
        onPress={()=>run(async()=>{
          await authRequest(base,'/api/auth/me/withdraw',jsonBody({email:confirmEmail}));
          await clearSession(base);setConfirmEmail(null);onUser(null);
        })}/>
      <Btn title="취소" ghost disabled={busy} onPress={()=>setConfirmEmail(null)}/>
    </View>}
  </View>;
}

type Flags=Food&{favorite:boolean;eaten:boolean;wanted:boolean;collected:boolean};
type Stats={total_exp:number;grade:string;streak:number;next_grade_exp:number};
type RecordRow={record_id:number;total_score:number;exp:number;season:string;photo_url:string};
type ReviewRow={review_id:number;food_id:number;rating:number|null;memo:string;public:boolean;photo_url:string|null};
type SavedCombo={combination_id:number;name:string};
function MyRecords({base,onFood}:{base:string;onFood:(f:Food)=>void}) {
  const foods=useLoad<Flags[]>(base,'/api/users/me/foods',true);const stats=useLoad<Stats>(base,'/api/users/me/stats',true);const reviews=useLoad<ReviewRow[]>(base,'/api/users/me/reviews',true);const combos=useLoad<SavedCombo[]>(base,'/api/users/me/combinations',true);const challenges=useLoad<RecordRow[]>(base,'/api/users/me/challenges',true);const [notice,setNotice]=useState('');const [section,setSection]=useState('foods');
  async function remove(path:string,reload:()=>void){try{await authRequest(base,path,{method:'DELETE'});reload();stats.reload();setNotice('삭제했어요.');}catch(e){setNotice((e as Error).message);}}
  return <View style={u.block}>{stats.data&&<View style={u.card}><Text style={u.title}>{stats.data.grade}</Text><Text style={u.text}>{stats.data.total_exp} EXP · 연속 참여 {stats.data.streak}일</Text><Text style={u.small}>다음 등급까지 {stats.data.next_grade_exp} EXP</Text></View>}
    <View style={u.row}>{[['foods','도감'],['reviews','리뷰'],['combos','저장 조합'],['challenges','챌린지']].map(([key,label])=><Btn key={key} title={label} ghost={section!==key} onPress={()=>setSection(key)}/>)}</View>
    {section==='foods'&&<>{foods.data?.length===0&&<Text style={u.text}>도감에서 즐겨찾기나 먹어본 음식을 저장해 보세요.</Text>}{foods.data?.map(f=><View key={f.food_id} style={u.card}><Text style={u.subtitle}>{f.name_ko}</Text><Text style={u.text}>{[f.favorite&&'즐겨찾기',f.eaten&&'먹어봄',f.wanted&&'먹고 싶음',f.collected&&'챌린지 수집'].filter(Boolean).join(' · ')}</Text><View style={u.row}><Btn title="상세 보기" onPress={()=>onFood(f)}/><Btn title="기록 삭제" ghost onPress={()=>remove(`/api/users/me/foods/${f.food_id}`,foods.reload)}/></View></View>)}</>}
    {section==='reviews'&&<>{reviews.data?.length===0&&<Text style={u.text}>아직 리뷰가 없어요.</Text>}{reviews.data?.map(r=><View key={r.review_id} style={u.card}><Text style={u.subtitle}>{r.rating ? '★'.repeat(r.rating)+' · ' : ''}{r.public?'공개':'나만 보기'}</Text><RawText style={u.text}>{r.memo}</RawText>{r.photo_url&&<PrivatePhoto base={base} path={r.photo_url}/>}<Btn title="리뷰 삭제" ghost onPress={()=>remove(`/api/reviews/${r.review_id}`,reviews.reload)}/></View>)}</>}
    {section==='combos'&&<>{combos.data?.length===0&&<Text style={u.text}>편의점 메뉴에서 조합을 저장해 보세요.</Text>}{combos.data?.map(c=><View key={c.combination_id} style={u.card}><Text style={u.subtitle}>{c.name}</Text><Btn title="저장 해제" ghost onPress={()=>remove(`/api/users/me/combinations/${c.combination_id}`,combos.reload)}/></View>)}</>}
    {section==='challenges'&&<>{challenges.data?.length===0&&<Text style={u.text}>첫 촬영 미션에 참여해 보세요.</Text>}{challenges.data?.map(c=><View key={c.record_id} style={u.card}><Text style={u.subtitle}>{c.total_score}점 · +{c.exp} EXP</Text><Text style={u.small}>{c.season}</Text>{c.photo_url&&<PrivatePhoto base={base} path={c.photo_url}/>}<Btn title="제출 사진 삭제" ghost onPress={()=>remove(`/api/challenge-records/${c.record_id}/photo`,challenges.reload)}/><Btn title="참여 기록 삭제 (점수·경험치 회수)" ghost onPress={()=>remove(`/api/challenge-records/${c.record_id}`,challenges.reload)}/></View>)}</>}
    <Notice text={notice||foods.error||stats.error||reviews.error||combos.error||challenges.error}/>
  </View>;
}
