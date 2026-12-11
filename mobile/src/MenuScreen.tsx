import React,{useEffect,useRef,useState} from 'react';
import {Image,Modal,Pressable,ScrollView,StyleSheet,Text as NativeText,useWindowDimensions,View} from 'react-native';
import type {ImagePickerAsset} from 'expo-image-picker';
import {Text,useLanguage} from './i18n';
import {Photo,request} from './api';
import {menuOverlay} from './menuOverlay';
import type {Locale} from './locales';
import {Btn,Loading,Notice,PhotoCredit,pick,photoBody,u} from './ui';

export type MenuCandidate={food_id:number;name_ko:string;name_en:string;name_localized?:string|null;photos:Photo[]};
export type MenuItem={original:string;name:string;price:string;price_original?:string;price_status?:string;origin?:string[];origin_en?:string[];origin_translation?:(string|null)[];notes?:string[];notes_en?:string[];notes_translation?:(string|null)[];translation:string;short_translation?:string;translation_status:string;match_status:string;bbox:[number,number,number,number]|null;candidates:MenuCandidate[]};
type ScanResult={text:string;language:Locale;items:MenuItem[];notes:string[];notes_en?:string[];notes_translation?:(string|null)[];image:{width:number;height:number}|null};

/** 메뉴판 좌표에 번역을 겹쳐 표시하고 선택한 음식만 팝업으로 엽니다. */
export default function MenuScreen({base}:{base:string}) {
  const {language,locale}=useLanguage();
  const targetLocale=locale==='ko'?'en':locale;
  const L=(ko:string,en:string)=>language==='en'?en:ko;
  const window=useWindowDimensions();
  const [preview,setPreview]=useState('');
  const [result,setResult]=useState<ScanResult|null>(null);
  const [selected,setSelected]=useState<number|null>(null);
  const [showNotes,setShowNotes]=useState(false);
  const [choice,setChoice]=useState(0);
  const [showOriginal,setShowOriginal]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [width,setWidth]=useState(320);
  const [zoom,setZoom]=useState(1);
  const [translated,setTranslated]=useState(true);
  const [broken,setBroken]=useState<Record<string,boolean>>({});
  const photo=useRef<ImagePickerAsset|null>(null);
  const run=useRef(0);
  useEffect(()=>{
    run.current++;photo.current=null;setPreview('');setResult(null);setSelected(null);
    setShowNotes(false);setBusy(false);setError('');setZoom(1);setBroken({});
    return()=>{run.current++;};
  },[base]);

  useEffect(()=>{
    if(photo.current) void scan(false,true);
  },[targetLocale]);

  async function scan(camera:boolean,retry=false) {
    const id=++run.current;setBusy(true);setError('');
    try {
      const asset=retry?photo.current:await pick(camera);
      if(id!==run.current||!asset)return;
      photo.current=asset;setPreview(asset.uri);setResult(null);setSelected(null);setShowNotes(false);setZoom(1);
      const value=await request<ScanResult>(base,'/api/menu/scan',{method:'POST',body:await photoBody(asset,{language:targetLocale})});
      if(id!==run.current)return;
      if(!Array.isArray(value.items)||!value.image)throw new Error(L('메뉴 위치를 찾지 못했어요. 다시 촬영해 주세요.','Menu positions could not be found. Please retake the photo.'));
      setResult(value);
      // 작은 글자는 처음부터 확대해 번역 버튼을 누를 수 있게 합니다.
      const heights=value.items.flatMap(i=>i.bbox?[i.bbox[3]*width*value.image!.height/value.image!.width]:[]).sort((a,b)=>a-b);
      if(heights.length)setZoom(Math.min(4,Math.max(1,Math.ceil(16/Math.max(1,heights[Math.floor(heights.length/2)])))));
    }catch(e){if(id===run.current)setError(e instanceof Error?e.message:L('분석하지 못했어요. 다시 시도해 주세요.','Analysis failed. Please retry.'));}
    finally{if(id===run.current)setBusy(false);}
  }

  const dimensions=result?.image||photo.current;
  const ratio=dimensions?.width&&dimensions?.height?dimensions.height/dimensions.width:.7;
  const canvasWidth=width*zoom;
  const canvasHeight=canvasWidth*ratio;
  const overlay=menuOverlay(result?.items.map(item=>item.bbox)||[]);
  const labelFontSize=Math.max(8,Math.min(17,overlay.textHeight*canvasHeight*.42));
  const viewportHeight=Math.min(Math.max(120,width*ratio),window.height*.52);
  const item=selected!==null?result?.items[selected]:null;
  const candidate=item?.candidates[choice];
  const image=candidate?.photos[0];
  const imageUrl=image?base.replace(/\/$/,'')+image.url:'';
  const untranslated=result?.items.filter(entry=>!entry.translation).length||0;
  const close=()=>{setSelected(null);setShowNotes(false);setShowOriginal(false);};

  return <View style={u.block}>
    <Text style={u.title}>{L('메뉴판 번역','Menu translation')}</Text>
    <Text style={u.text}>{L('사진 위의 번역된 메뉴를 누르면 음식 사진이 열려요.','Tap a translated menu label on the photo to view the dish.')}</Text>
    <View style={u.row}>
      <View style={{flex:1}}><Btn title={L('촬영','Take photo')} disabled={busy} onPress={()=>scan(true)}/></View>
      <View style={{flex:1}}><Btn title={L('사진 선택','Choose photo')} disabled={busy} ghost onPress={()=>scan(false)}/></View>
    </View>
    <Loading active={busy}/><Notice text={error}/>
    {busy&&<Text style={u.small}>{L('메뉴 위치와 번역을 확인하고 있어요…','Finding menu positions and translating…')}</Text>}
    {!!preview&&<>
      <View style={u.row}>
        <Btn title={translated?L('원본 보기','Show original'):L('번역 보기','Show translation')} ghost onPress={()=>setTranslated(v=>!v)}/>
        <Btn title="−" ghost disabled={zoom<=1} onPress={()=>setZoom(v=>Math.max(1,v-1))}/>
        <NativeText style={u.text}>{zoom}×</NativeText>
        <Btn title="＋" ghost disabled={zoom>=4} onPress={()=>setZoom(v=>Math.min(4,v+1))}/>
      </View>
      <View onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={{height:viewportHeight,borderRadius:12,overflow:'hidden',backgroundColor:'#DCE2D3'}}>
        <ScrollView nestedScrollEnabled style={{flex:1}} contentContainerStyle={{height:canvasHeight}}>
          <ScrollView horizontal nestedScrollEnabled contentContainerStyle={{width:canvasWidth,height:canvasHeight}}>
            <View style={{width:canvasWidth,height:canvasHeight,position:'relative'}}>
              <Image source={{uri:preview}} resizeMode="stretch" style={StyleSheet.absoluteFill} accessibilityLabel={L('메뉴판 원본과 번역','Menu photo and translations')}/>
              {translated&&result?.items.map((entry,index)=>{
                const box=overlay.boxes[index];
                if(!box)return null;
                const [x,y,w,h]=box;
                return <Pressable key={index} accessibilityRole="button" accessibilityLabel={`${entry.translation||entry.name} ${entry.price_status==='uncertain'?L('가격 확인 필요','Price unclear'):entry.price}`}
                  hitSlop={{top:2,bottom:2,left:0,right:0}}
                  onPress={()=>{setSelected(index);setChoice(entry.match_status==='exact'?0:-1);setShowOriginal(false);}}
                  style={{position:'absolute',left:x*canvasWidth,top:y*canvasHeight,width:w*canvasWidth,height:h*canvasHeight,
                    backgroundColor:'#FFF9EDEE',borderWidth:1,borderColor:entry.match_status==='exact'?'#315E42':'#B67B3E',borderRadius:3,justifyContent:'center',paddingHorizontal:2,overflow:'hidden'}}>
                  <NativeText numberOfLines={h*canvasHeight<24?1:2} adjustsFontSizeToFit minimumFontScale={.5}
                    style={{fontSize:labelFontSize,fontWeight:'700',color:'#234533',textAlign:'center'}}>{entry.short_translation||entry.translation||`${entry.name} ?`}</NativeText>
                </Pressable>;
              })}
            </View>
          </ScrollView>
        </ScrollView>
      </View>
      <Text style={u.small}>{L('작은 글자는 ＋로 확대하고 사진을 밀어서 확인하세요. 번역 영역을 누르면 상세가 열립니다.','Use ＋ to enlarge small text and pan the photo. Tap a translation to open details.')}</Text>
      {untranslated>0&&<Notice text={L(`미번역 메뉴 ${untranslated}개: ? 표시에는 영어 번역이 없으며 인식한 원문을 표시합니다.`,`${untranslated} untranslated menu item(s): labels with ? show the recognized original text, not an English translation.`)}/>}
      <View style={u.row}>
        <Btn title={L('다시 분석','Analyze again')} ghost disabled={busy} onPress={()=>scan(false,true)}/>
        {!!result?.notes.length&&<Btn title={L('공통 안내','Menu notes')} ghost onPress={()=>setShowNotes(true)}/>}
      </View>
    </>}
    <Modal visible={!!item||showNotes} transparent animationType="fade" onRequestClose={close}>
      <View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',alignItems:'center',padding:16}}>
        <Pressable accessibilityLabel={L('팝업 닫기','Close dialog')} onPress={close} style={StyleSheet.absoluteFill}/>
        <View accessibilityViewIsModal style={{width:'100%',maxWidth:560,maxHeight:'90%',backgroundColor:'#FAF9F4',borderRadius:20,padding:18,gap:12}}>
          <Btn title={L('닫기 ×','Close ×')} ghost onPress={close}/>
          <ScrollView contentContainerStyle={{gap:12}}>
            {item?<>
              <NativeText style={u.title}>{item.translation||L('메뉴 이름 확인 필요','Menu name needs verification')}</NativeText>
              {item.translation_status==='unavailable'&&<Text style={u.small}>{L('이 메뉴의 영어 이름은 아직 확인되지 않았습니다.','An English name for this dish has not been verified yet.')}</Text>}
              <NativeText style={u.subtitle}>{item.name}</NativeText>
              <Text preserveTypography translateContent style={u.text}>{item.price_status==='uncertain'?L('가격을 정확히 읽지 못했어요. 메뉴판 원본을 확인해 주세요.','Price is unclear. Please check the original menu.'):(item.price||L('가격 미표기','Price not shown'))}</Text>
              {item.price_status==='ocr_corrected'&&<NativeText style={u.small}>{L('숫자 인식 보정 · 원본: ','OCR number correction · original: ')}{item.price_original}</NativeText>}
              {(item.candidates.length>1||item.match_status!=='exact')&&<View style={u.row}>{item.candidates.map((c,i)=><Btn key={c.food_id} title={c.name_localized||(language==='en'?(c.name_en||c.name_ko):c.name_ko)} ghost={i!==choice} onPress={()=>setChoice(i)}/>)}</View>}
              {candidate?<>
                {item.match_status!=='exact'&&<Notice text={L('관련 음식의 참고 사진입니다. 실제 메뉴와 다를 수 있어요.','Related dish for reference; it may differ from the actual menu.')}/>}
                {image&&!broken[imageUrl]?<><Image source={{uri:imageUrl}} style={u.photo} resizeMode="contain" onError={()=>setBroken(v=>({...v,[imageUrl]:true}))}/><PhotoCredit photo={image}/></>:<Text style={u.text}>{L('이 음식의 사진을 준비 중입니다.','A photo of this dish is not available yet.')}</Text>}
                <NativeText style={u.subtitle}>{candidate.name_ko}{candidate.name_en?` · ${candidate.name_en}`:''}</NativeText>
              </>:<Text style={u.text}>{item.candidates.length?L('음식 이름을 확인한 뒤 후보를 선택하면 참고 사진을 볼 수 있습니다.','Choose a candidate after checking the dish name to view its reference photo.'):L('이 메뉴에 정확히 연결된 사진이 없어 다른 음식 사진은 표시하지 않습니다.','No matching photo is available. Photos of other dishes are not shown.')}</Text>}
              {!!item.origin?.length&&<View style={u.card}><Text style={u.subtitle}>{L('원산지 · 메뉴판 표기','Ingredient origin · as printed')}</Text>{item.origin.map((line,i)=><NativeText key={i} style={u.text}>{item.origin_translation?.[i]||line}</NativeText>)}</View>}
              {!!item.notes?.length&&<View style={u.card}><Text style={u.subtitle}>{L('메뉴 안내','Dish notes')}</Text>{item.notes.map((line,i)=><NativeText key={i} style={u.text}>{item.notes_translation?.[i]||line}</NativeText>)}</View>}
              <Btn title={showOriginal?L('원문 숨기기','Hide original'):L('원문 보기','View original')} ghost onPress={()=>setShowOriginal(v=>!v)}/>
              {showOriginal&&<View style={u.card}><NativeText style={u.small}>{item.original}</NativeText>{[...(item.origin||[]),...(item.notes||[])].map((line,i)=><NativeText key={i} style={u.small}>{line}</NativeText>)}</View>}
              <Text style={u.small}>{L('자동 인식·번역은 틀릴 수 있으며 대표 사진은 실제 매장 음식과 다를 수 있습니다.','Automatic recognition and translation may contain errors. Photos may differ from the restaurant’s dish.')}</Text>
            </>:<><Text style={u.title}>{L('메뉴판 안내','Menu notes')}</Text>{result?.notes.map((line,i)=><NativeText key={i} style={u.text}>{result.notes_translation?.[i]||line}</NativeText>)}</>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  </View>;
}
