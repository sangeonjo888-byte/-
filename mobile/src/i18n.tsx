import React,{createContext,useContext,useState,useCallback,useEffect,useRef} from 'react';
import {Platform,Text as NativeText,TextProps} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {english} from './translations';
import {foodNames} from './foodNames';
import {defaultBaseUrl,request,jsonBody} from './api';
import {Locale,languages,uiTranslations} from './locales';
import {TranslationQueue} from './translationQueue';
export type Language='ko'|'en';
const modelTranslationEnabled=process.env.EXPO_PUBLIC_MODEL_TRANSLATION!=='false';
const localeKey='kfood.locale.v1';
type TranslationContext={locale:Locale;setLocale:(v:Locale)=>void;base:string;setTranslationBase:(v:string)=>void;cache:Map<string,string>;register:(s:string,translateContent?:boolean)=>void;translating:boolean;translationError:boolean;retryTranslations:()=>void;retryVersion:number};
const LanguageContext=createContext<TranslationContext>({locale:'ko',setLocale:()=>{},base:defaultBaseUrl,setTranslationBase:()=>{},cache:new Map(),register:()=>{},translating:false,translationError:false,retryTranslations:()=>{},retryVersion:0});
const translationKey=(base:string,locale:Locale,text:string)=>JSON.stringify([base,locale,text]);
function sourceText(text:string,locale:Locale){return locale==='ko'?text:translate(text,'en');}
function needsTranslation(text:string,locale:Locale){
  if(uiTranslations[locale][text]||/^(K-Food Lens|K\.|CU|GS25|Google|[\d\s.,/%×+:→↗−★·-]+)$/.test(text))return false;
  if(locale==='en')return /[가-힣]/.test(text);
  if(locale==='ko')return !/[가-힣]/.test(text)&&/[a-zA-Z]/.test(text);
  return /[a-zA-Z가-힣]/.test(text);
}
export function LanguageProvider({children}:{children:React.ReactNode}) {
  const [locale,updateLocale]=useState<Locale>('ko');
  const localeChanged=useRef(false);
  useEffect(()=>{
    let active=true;
    async function restoreLocale(){
      try{
        const saved=Platform.OS==='web'?localStorage.getItem(localeKey):await SecureStore.getItemAsync(localeKey);
        const match=languages.find(item=>item.code===saved);
        if(active&&!localeChanged.current&&match)updateLocale(match.code);
      }catch{}
    }
    void restoreLocale();
    return()=>{active=false;};
  },[]);
  function setLocale(value:Locale){
    localeChanged.current=true;
    updateLocale(value);
    try{
      if(Platform.OS==='web')localStorage.setItem(localeKey,value);
      else void SecureStore.setItemAsync(localeKey,value).catch(()=>{});
    }catch{}
  }
  const [base,setTranslationBase]=useState(defaultBaseUrl);
  const [cache,setCache]=useState(new Map<string,string>());
  const [translating,setTranslating]=useState(false);
  const [translationError,setTranslationError]=useState(false);
  const [retryVersion,setRetryVersion]=useState(0);
  const queue=useRef<TranslationQueue|null>(null);
  const current=useRef({base,locale,cache});current.current={base,locale,cache};
  useEffect(()=>{
    const worker=new TranslationQueue(async item=>{
      const result=await request<{translations:string[]}>(item.base,'/api/localization',jsonBody({language:item.locale,texts:[item.text]}));
      if(!Array.isArray(result.translations)||result.translations.length!==1)throw Object.assign(new Error('Invalid translation response'),{code:'TRANSLATION_UNAVAILABLE'});
      return result.translations[0];
    },(key,text)=>setCache(old=>new Map(old).set(key,text)),(busy,error)=>{setTranslating(busy);setTranslationError(error);});
    queue.current=worker;
    return()=>{worker.dispose();queue.current=null;};
  },[]);
  useEffect(()=>{queue.current?.focus(base,locale);},[base,locale]);
  const register=useCallback((text:string,translateContent=false)=>{
    const {base,locale,cache}=current.current;
    const needsContentTranslation=translateContent&&locale!=='en'&&locale!=='ko';
    if(!modelTranslationEnabled&&!needsContentTranslation&&!translateContent)return;
    const source=sourceText(text,locale);
    if(!needsTranslation(source,locale))return;
    const key=translationKey(base,locale,source);
    if(cache.has(key))return;
    void Promise.resolve().then(()=>queue.current?.enqueue(key,{base,locale,text:source}));
  },[]);
  const retryTranslations=()=>{queue.current?.retry();setRetryVersion(v=>v+1);};
  return <LanguageContext.Provider value={{locale,setLocale,base,setTranslationBase,cache,register,translating,translationError,retryTranslations,retryVersion}}>{children}</LanguageContext.Provider>;
}
export function translate(text:string,language:Language):string {
  if(language==='ko')return text;
  if(english[text]||foodNames[text])return english[text]||foodNames[text];
  const patterns:[RegExp,(...v:string[])=>string][]=[
    [/^(\d+)개의 음식 · 이름 검색$/,n=>`${n} dishes · Name search`],
    [/^매운맛 (\d)\/5$/,n=>`Spice ${n}/5`],
    [/^(.+) 상세 보기$/,s=>`View ${translate(s,language)}`],
    [/^(.+)의 대표 음식$/,s=>`Local dishes in ${translate(s,language)}`],
    [/^(.+)의 음식 기록$/,s=>`${translate(s,language)} · Food record`],
    [/^(.+)님의 기록$/,s=>`${s}’s collection`],
    [/^(.+) 미션$/,s=>`${translate(s,language)} challenge`],
    [/^(.+) 주간 랭킹$/,s=>`${translate(s,language)} weekly ranking`],
    [/^사진 추가 \((\d)\/5\)$/,n=>`Add photo (${n}/5)`],
    [/^(.+)점$/,n=>`${n} pts`],
    [/^(\d+)위$/,n=>`#${n}`],
    [/^다음 등급까지 (\d+) EXP$/,n=>`${n} EXP to the next level`],
    [/^(.+) EXP · 연속 참여 (\d+)일$/,(e,d)=>`${e} EXP · ${d}-day streak`],
    [/^검색 유사도 (.+) · 질문 반영 (.+)$/,(a,b)=>`Similarity ${a} · With answers ${b}`],
    [/^사진: (.+)$/,s=>`Photo: ${s}`],
    [/^(.+) · 같은 난이도의 점수끼리 비교해요\.$/,s=>`${s} · Scores are compared within this level.`],
  ];
  for(const [pattern,format] of patterns){const match=text.match(pattern);if(match)return format(...match.slice(1));}
  // 조합된 화면 문구를 번역합니다. 등록되지 않은 문구나 사용자가 작성한 내용은 그대로 둡니다.
  if(text.startsWith('✓ ')||text.startsWith('○ '))return text.slice(0,2)+translate(text.slice(2),language);
  const percent=text.match(/^(.+) (\d+(?:\.\d+)?%)$/);if(percent)return `${translate(percent[1],language)} ${percent[2]}`;
  if(text.includes(' · '))return text.split(' · ').map(s=>translate(s,language)).join(' · ');
  return text;
}
export function useLanguage(){
  const value=useContext(LanguageContext);
  const language:Language=value.locale==='ko'?'ko':'en';
  const selected=languages.find(item=>item.code===value.locale)!;
  const t=(text:string,translateContent=false)=>{
    const source=sourceText(text,value.locale);
    if(!uiTranslations[value.locale][source]&&!value.cache.has(translationKey(value.base,value.locale,source)))value.register(text,translateContent);
    return uiTranslations[value.locale][source]||value.cache.get(translationKey(value.base,value.locale,source))||
      (!translateContent&&modelTranslationEnabled&&needsTranslation(source,value.locale)?(value.translationError?selected.unavailable:selected.loading):source);
  };
  return {...value,language,setLanguage:value.setLocale,t};
}
/** 앱의 공통 화면 문구에만 사용합니다. 사용자 리뷰와 메모에는 NativeText를 사용합니다. */
export function Text({children,translateContent=false,preserveTypography=false,...props}:TextProps&{translateContent?:boolean;preserveTypography?:boolean}){
  const {t,register,locale,base,retryVersion}=useLanguage();const parts=React.Children.toArray(children);
  const plain=parts.every(p=>typeof p==='string'||typeof p==='number')?parts.join(''):null;
  const fragments=parts.filter(p=>typeof p==='string') as string[];
  const fragmentKey=JSON.stringify(fragments);
  useEffect(()=>{if(plain!==null)register(plain,translateContent);else fragments.forEach(part=>register(part,translateContent));},[plain,fragmentKey,locale,base,retryVersion,translateContent]);
  const content=plain!==null?t(plain,translateContent):parts.map(p=>typeof p==='string'?t(p,translateContent):p);
  return <NativeText {...props} accessibilityLabel={props.accessibilityLabel?t(props.accessibilityLabel):undefined}>{content}</NativeText>;
}
