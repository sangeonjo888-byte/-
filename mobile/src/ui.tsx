import {Text,useLanguage} from './i18n';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { accessToken, Photo, request, authRequest } from './api';

export const u = StyleSheet.create({
  block:{gap:14}, row:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'}, title:{fontSize:25,fontWeight:'800',color:'#234533'}, subtitle:{fontSize:17,fontWeight:'700',color:'#2E503A'}, text:{fontSize:13,color:'#61715C',lineHeight:22}, small:{fontSize:11,color:'#7E8876',lineHeight:18}, card:{backgroundColor:'#EDF0E4',padding:17,borderRadius:16,gap:12}, field:{backgroundColor:'#FFF',borderWidth:1,borderColor:'#D8E0CF',borderRadius:12,padding:14,color:'#243E2D',minHeight:48}, button:{backgroundColor:'#2D5940',padding:13,borderRadius:11,alignItems:'center',minHeight:46}, buttonText:{color:'#FFF',fontWeight:'700',fontSize:13}, ghost:{backgroundColor:'#DFE7D6'}, ghostText:{color:'#34563B'}, error:{backgroundColor:'#F4E2CD',padding:14,borderRadius:12}, photo:{width:'100%',height:210,borderRadius:16}, tag:{backgroundColor:'#DBE5D0',paddingHorizontal:11,paddingVertical:7,borderRadius:9}, divider:{height:1,backgroundColor:'#DCE2D3'}
});
export function Btn({title,onPress,ghost=false,disabled=false}:{title:string;onPress:()=>void;ghost?:boolean;disabled?:boolean}) { return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={onPress} style={[u.button,ghost&&u.ghost,disabled&&{opacity:.5}]}><Text style={[u.buttonText,ghost&&u.ghostText]}>{title}</Text></Pressable>; }
export function Field({label,value,onChange,secure=false,multiline=false}:{label:string;value:string;onChange:(s:string)=>void;secure?:boolean;multiline?:boolean}) { const {t}=useLanguage(); return <TextInput accessibilityLabel={t(label)} placeholder={t(label)} value={value} onChangeText={onChange} style={[u.field,multiline&&{minHeight:95,textAlignVertical:'top'}]} secureTextEntry={secure} multiline={multiline} autoCapitalize="none" placeholderTextColor="#959F8D" />; }
export function Notice({text}:{text:string}) { return text ? <View accessibilityRole="alert" style={u.error}><Text style={u.text}>{text}</Text></View> : null; }
export function PhotoCredit({photo}:{photo:Photo}) { const {language}=useLanguage(); const author=language==='en'&&photo.author==='수집 DB 원출처'?'Source catalog':photo.author; const license=language==='en'&&photo.license==='이용조건 확인 필요 · 개발 검토용'?'Usage rights unverified · development preview':photo.license; return <View style={{gap:3}}><Text style={u.small}>사진: {author} · {license}</Text><View style={u.row}><Pressable accessibilityRole="link" onPress={()=>Linking.openURL(photo.source_url)}><Text style={u.small}>원본·출처 ↗</Text></Pressable><Pressable accessibilityRole="link" onPress={()=>Linking.openURL(photo.license_url)}><Text style={u.small}>라이선스 ↗</Text></Pressable></View><Text style={u.small}>{photo.changes?.startsWith('Background removed;') ? '배경을 제거한 투명 PNG' : photo.changes}</Text></View>; }
export function useLoad<T>(base:string,path:string,authenticated=false) {
  const [data,setData]=useState<T|null>(null); const [error,setError]=useState(''); const [loading,setLoading]=useState(false); const [version,setVersion]=useState(0);
  useEffect(()=>{let active=true;setData(null);setLoading(true);setError('');(authenticated?authRequest:request)<T>(base,path).then(value=>{if(active)setData(value);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[base,path,authenticated,version]);
  return {data,error,loading,reload:()=>setVersion(v=>v+1),setData};
}
export async function pick(camera=false) {
  if(camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('카메라 권한을 허용하거나 사진 선택을 사용하세요.');
  const options: ImagePicker.ImagePickerOptions={mediaTypes:['images'],quality:.8,allowsEditing:true,exif:false};
  const result=camera?await ImagePicker.launchCameraAsync(options):await ImagePicker.launchImageLibraryAsync(options);
  if(result.canceled)return null;
  if((result.assets[0].fileSize||0)>10*1024*1024)throw new Error('10MB 이하 사진을 선택해 주세요.');
  return result.assets[0];
}
export async function photoBody(asset: ImagePicker.ImagePickerAsset, values: Record<string,string>={}) {
  const form=new FormData();Object.entries(values).forEach(([k,v])=>form.append(k,v));
  if(Platform.OS==='web')form.append('image_file',await (await fetch(asset.uri)).blob(),asset.fileName||'photo.jpg');
  else form.append('image_file',{uri:asset.uri,name:asset.fileName||'photo.jpg',type:asset.mimeType||'image/jpeg'} as unknown as Blob);
  return form;
}
export function PrivatePhoto({base,path}:{base:string;path:string}) {
  const [uri,setUri]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{let active=true;let objectUrl='';
    setUri('');setError('');
    authRequest(base,'/api/auth/me').then(async()=>{
      if(!active)return;
      if(Platform.OS==='web'){
        const response=await fetch(base+path,{headers:{Authorization:`Bearer ${accessToken(base)||''}`}});
        if(!response.ok)throw new Error('사진을 불러오지 못했어요.');
        objectUrl=URL.createObjectURL(await response.blob());if(active)setUri(objectUrl);else URL.revokeObjectURL(objectUrl);
      }else setUri(base+path);
    }).catch(e=>{if(active)setError(e.message);});
    return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[base,path]);
  return uri?<Image onError={()=>{setUri('');setError('사진을 불러오지 못했어요.');}} source={{uri,headers:Platform.OS==='web'?undefined:{Authorization:`Bearer ${accessToken(base)||''}`}}} style={u.photo}/>:<Text style={u.small}>{error||'사진 불러오는 중'}</Text>;
}
export function Loading({active}:{active:boolean}) {return active?<ActivityIndicator color="#32573B"/>:null;}
