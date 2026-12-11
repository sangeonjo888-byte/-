import {Text as RawText} from 'react-native';
import {Text,useLanguage} from './i18n';
import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import * as Speech from 'expo-speech';
import {authRequest,Food,jsonBody,User} from './api';
import {Btn,Field,Notice,pick,photoBody,u,useLoad} from './ui';

export default function FoodActions({food,base,user,onLogin,onRelated}:{food:Food;base:string;user:User|null;onLogin:()=>void;onRelated:(id:number)=>void}) {
  const [flags,setFlags]=useState({favorite:false,eaten:false,wanted:false});const [rating,setRating]=useState<number|null>(5);const [memo,setMemo]=useState('');const [isPublic,setPublic]=useState(false);const [notice,setNotice]=useState('');const [reviewId,setReviewId]=useState<number|null>(null);const [busy,setBusy]=useState(false);
  const reviews=useLoad<{review_id:number;nickname:string;rating:number|null;memo:string}[]>(base,`/api/foods/${food.food_id}/reviews`);
  useEffect(()=>{let active=true;if(user){authRequest<(Food&typeof flags)[]>(base,'/api/users/me/foods').then(rows=>{const saved=rows.find(f=>f.food_id===food.food_id);if(active&&saved)setFlags({favorite:saved.favorite,eaten:saved.eaten,wanted:saved.wanted});}).catch(()=>{});authRequest<{review_id:number;food_id:number;rating:number|null;memo:string;public:boolean}[]>(base,'/api/users/me/reviews').then(rows=>{const r=rows.find(r=>r.food_id===food.food_id);if(active&&r){setReviewId(r.review_id);setRating(r.rating);setMemo(r.memo);setPublic(r.public);}}).catch(()=>{});}return()=>{active=false;Speech.stop();};},[food.food_id,user?.user_id]);
  async function run(action:()=>Promise<void>){setBusy(true);try{await action();}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
  return <View style={u.block}><Text style={u.subtitle}>한국어로 말해보세요</Text><View style={u.row}><Btn title="음식 이름 듣기" ghost onPress={()=>{Speech.stop();Speech.speak(food.name_ko,{language:'ko-KR'});}}/><Btn title="이거 하나 주세요" ghost onPress={()=>{Speech.stop();Speech.speak(`${food.name_ko} 하나 주세요.`,{language:'ko-KR'});}}/></View>
    {!!food.related_foods?.length&&<><Text style={u.subtitle}>함께 알아볼 음식</Text><View style={u.row}>{food.related_foods.map(f=><Btn key={f.food_id} title={f.name_ko} ghost onPress={()=>onRelated(f.food_id)}/>)}</View></>}
    <Text style={u.subtitle}>나의 음식 도감에 기록</Text>{user?<><View style={u.row}>{(['favorite','eaten','wanted'] as const).map((key,i)=><Btn key={key} title={`${flags[key]?'✓ ':''}${['즐겨찾기','먹어봤어요','먹고 싶어요'][i]}`} disabled={busy} ghost={!flags[key]} onPress={()=>run(async()=>{const next={...flags,[key]:!flags[key]};await authRequest(base,`/api/users/me/foods/${food.food_id}`,jsonBody(next,'PUT'));setFlags(next);})}/>)}</View>
    <Text style={u.subtitle}>나의 리뷰</Text><View style={u.row}>{[1,2,3,4,5].map(n=><Btn key={n} title={`${n}★`} ghost={rating!==n} onPress={()=>setRating(n)}/>)}</View><Field label="먹어본 느낌을 남겨주세요" value={memo} onChange={setMemo} multiline/><Btn title={isPublic?'공개 리뷰':'나만 보는 리뷰'} ghost onPress={()=>setPublic(v=>!v)}/><Btn title="리뷰 저장" disabled={busy} onPress={()=>run(async()=>{const r=await authRequest<{review_id:number}>(base,`/api/foods/${food.food_id}/review`,jsonBody({rating,memo,public:isPublic},'PUT'));setReviewId(r.review_id);setNotice('리뷰를 저장했어요.');reviews.reload();})}/>{reviewId&&<Btn title="리뷰 사진 추가·교체" ghost disabled={busy} onPress={()=>run(async()=>{const asset=await pick();if(asset){await authRequest(base,`/api/reviews/${reviewId}/photo`,{method:'POST',body:await photoBody(asset)});setNotice('사진을 저장했어요. 내 기록에서 확인할 수 있어요.');}})}/>}</>:<Btn title="로그인하고 기록하기" onPress={onLogin}/>}
    <Notice text={notice||reviews.error}/><Text style={u.subtitle}>다른 여행자의 리뷰</Text>{reviews.data?.length===0&&<Text style={u.text}>아직 공개 리뷰가 없어요.</Text>}{reviews.data?.map(r=><View key={r.review_id} style={u.card}><Text style={u.subtitle}>{r.nickname}{r.rating ? ' · '+'★'.repeat(r.rating) : ''}</Text><RawText style={u.text}>{r.memo}</RawText></View>)}
  </View>;
}
