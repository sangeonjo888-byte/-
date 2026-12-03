import {Text,useLanguage} from './i18n';
import React,{useState} from 'react';
import {Image,View} from 'react-native';
import {jsonBody,Photo,request} from './api';
import {Btn,Notice,PhotoCredit,u} from './ui';
export type SearchState={search_id:string;search_token?:string;candidates:{food_id:number;name_ko:string;name_en:string;score:number;adjusted_score:number;photo:Photo|null}[];question:{question_id:string;text:string;options:{option_id:string;label:string}[]}|null;answers:Record<string,string>;final_food_id:number|null;score_note:string};
export default function SearchResults({base,initial,onFood,onNew}:{base:string;initial:SearchState;onFood:(id:number)=>void;onNew:()=>void}) {
  const [state,setState]=useState(initial);const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
  async function action(path:string,options:RequestInit){setBusy(true);setNotice('');try{setState(await request<SearchState>(base,`/api/searches/${state.search_id}${path}`,{...options,headers:{...options.headers,'X-Search-Token':initial.search_token||''}}));}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}
  return <View style={u.block}><Text style={u.subtitle}>이 음식과 닮았어요</Text><Text style={u.small}>{state.score_note}</Text>{state.candidates.map(c=><View key={c.food_id} style={u.card}>{c.photo&&<><Image source={{uri:base+c.photo.url}} style={u.photo}/><PhotoCredit photo={c.photo}/></>}<Text style={u.subtitle}>{c.name_ko} · {c.name_en}</Text><Text style={u.text}>검색 유사도 {c.score} · 질문 반영 {c.adjusted_score}</Text><Btn title={state.final_food_id===c.food_id?'선택한 음식 상세 보기':'이 음식으로 선택'} disabled={busy|| (!!state.final_food_id&&state.final_food_id!==c.food_id)} onPress={async()=>{if(state.final_food_id){onFood(c.food_id);return;}setBusy(true);try{const result=await request<SearchState>(base,`/api/searches/${state.search_id}/confirm`,{...jsonBody({food_id:c.food_id}),headers:{'Content-Type':'application/json','X-Search-Token':initial.search_token||''}});setState(result);onFood(c.food_id);}catch(e){setNotice((e as Error).message);}finally{setBusy(false);}}}/></View>)}
    {!state.final_food_id&&state.question&&<View style={u.card}><Text style={u.subtitle}>{state.question.text}</Text>{state.question.options.map(o=><Btn key={o.option_id} title={o.label} disabled={busy} ghost onPress={()=>action('/answers',jsonBody({question_id:state.question!.question_id,option_id:o.option_id}))}/>)}</View>}
    {!state.final_food_id&&Object.keys(state.answers).length>0&&<Btn title="이전 질문으로" ghost disabled={busy} onPress={()=>action('/answers/latest',{method:'DELETE'})}/>}
    <Notice text={notice}/><Btn title="새 사진·설명으로 다시 찾기" ghost onPress={onNew}/>
  </View>;
}
