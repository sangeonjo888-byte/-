import React from 'react';
import {View} from 'react-native';
import Svg,{Path,Circle,G,Line,Text as SvgText} from 'react-native-svg';
import {koreaRegions} from './koreaRegions';
import {useLanguage} from './i18n';
const locations:[string,number,number,number,number][]=[
  ['서울',126.98,37.56,153,84],['인천',126.7,37.45,76,112],['경기',127.25,37.28,198,130],['강원',128.3,37.8,248,67],
  ['충북',127.7,36.8,211,164],['충남',126.8,36.6,85,164],['대전',127.38,36.35,156,204],['전북',127.1,35.8,102,225],
  ['광주',126.85,35.16,73,266],['전남',126.8,34.8,130,305],['경북',128.75,36.3,267,183],['대구',128.6,35.87,240,227],
  ['경남',128.15,35.35,175,274],['울산',129.3,35.55,302,249],['부산',129.07,35.18,271,291],['제주',126.55,33.38,112,395]
];
type Region={region_id:number;name_ko:string;progress?:number};
export default function KoreaMap({regions,selected,onSelect}:{regions:Region[];selected:number|null;onSelect:(id:number)=>void}){
  const {t}=useLanguage();
  return <View style={{width:'100%',aspectRatio:340/420,backgroundColor:'#E8F0ED',borderRadius:20,overflow:'hidden'}}>
    <Svg width="100%" height="100%" viewBox="0 0 340 420" accessibilityLabel={t('한국 지역별 음식 지도')}>
      {koreaRegions.map((area,i)=>{const region=regions.find(r=>r.name_ko===area.name);const active=region?.region_id===selected;return <Path key={area.name} d={area.path} fill={active?'#E7B48E':region?.progress?'#ABC5A4':['#D9E5CF','#CDDEC7','#E6E9D4'][i%3]} stroke="#FFFFFF" strokeWidth={1.3} strokeLinejoin="round" onPress={()=>region&&onSelect(region.region_id)} accessibilityLabel={t(area.name)}/>;})}
      {locations.map(([name,lon,lat,lx,ly])=>{const region=regions.find(r=>r.name_ko===name);if(!region)return null;const x=(lon-124.5)*65*Math.cos(Math.PI/5)+15;const y=(39-lat)*65+10;const active=selected===region.region_id;const color=active?'#B65F3E':region.progress?'#32684A':'#68856A';return <G key={name} onPress={()=>onSelect(region.region_id)} accessibilityRole="button" accessibilityLabel={`${t(name)} ${region.progress??0}%`}>
        <Line x1={x} y1={y} x2={lx} y2={ly-3} stroke={color} strokeWidth={0.8}/>
        {active?<G><Path d={`M ${x} ${y} C ${x-4} ${y-6} ${x-12} ${y-14} ${x-12} ${y-21} A 12 12 0 1 1 ${x+12} ${y-21} C ${x+12} ${y-14} ${x+4} ${y-6} ${x} ${y} Z`} fill="#B65F3E" stroke="white" strokeWidth={2}/><Circle cx={x} cy={y-21} r={4} fill="white"/></G>:<Circle cx={x} cy={y} r={4} fill={color} stroke="#FAF9F4" strokeWidth={2}/>}
        <Circle cx={x} cy={y} r={17} fill="transparent"/>
        <SvgText x={lx} y={ly} fill={active?'#A6492E':'#294B3B'} fontSize={10} fontWeight={active?'800':'600'} textAnchor="middle">{t(name)}</SvgText>
      </G>;})}
    </Svg>
  </View>;
}
