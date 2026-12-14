import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

// 직접 작성한 일러스트입니다. AI 음식 인식용 기준 사진으로 사용하지 않습니다.
export default function FoodArt({ category = 'rice', size = 180 }: { category?: string; size?: number }) {
  return <Svg width={size} height={size * .72} viewBox="0 0 240 175" accessibilityLabel="음식 일러스트">
    <Ellipse cx="120" cy="151" rx="86" ry="12" fill="#163B3020" />
    <Path d="M30 69 Q35 148 120 151 Q205 148 210 69Z" fill="#E4E9DE" />
    <Path d="M35 84 Q44 140 120 143 Q196 140 205 84" fill="none" stroke="#BAC9B9" strokeWidth="3" />
    <Ellipse cx="120" cy="70" rx="93" ry="49" fill="#FFFDF2" />
    <Ellipse cx="120" cy="70" rx="78" ry="36" fill={['street', 'stew'].includes(category) ? '#C94D29' : '#F0DCC2'} />
    {category === 'noodles' ? <G stroke="#A27539" strokeWidth="5" fill="none">{[0,1,2,3,4].map(i => <Path key={i} d={`M60 ${53+i*7} Q110 ${22+i*9} 170 ${55+i*6} Q198 ${90+i*3} 95 ${78+i*4} Q40 ${65+i*3} 75 ${56+i*5}`} />)}</G>
    : category === 'street' ? <G fill="#FFE3C0" stroke="#DE9D73" strokeWidth="2">{[[-25,-12],[8,-16],[37,0],[-40,10],[-5,15],[22,22]].map(([x,y],i) => <Rect key={i} x={108+x} y={50+y} width="19" height="32" rx="8" transform={`rotate(${i%2 ? -22 : 25} ${118+x} ${66+y})`} />)}</G>
    : category === 'grill' ? <G fill="#84503A" stroke="#613D2C" strokeWidth="2">{[-33,-10,15,36].map((x,i) => <Ellipse key={i} cx={115+x} cy={60+i%2*16} rx="24" ry="13" transform={`rotate(-24 ${115+x} 70)`} />)}</G>
    : <G><Path d="M50 66 Q68 32 106 39 L110 67Z" fill="#4A8858" /><Path d="M128 37 Q170 32 190 65 L140 65Z" fill="#DC7136" /><Path d="M48 77 Q67 103 102 102 L106 77Z" fill="#54483B" /><Path d="M145 78 L188 76 Q179 101 138 104Z" fill="#79A36A" /><Ellipse cx="120" cy="70" rx="29" ry="24" fill="#FFFDF4" /><Circle cx="120" cy="69" r="14" fill="#EFBF4B" /></G>}
    <G stroke="#4B7D45" strokeWidth="4" strokeLinecap="round"><Path d="M75 53L88 60M151 88L165 82M150 48L159 52M79 88L90 83" /></G>
    <Path d="M176 28L225 2M180 34L232 10" stroke="#886346" strokeWidth="5" strokeLinecap="round" />
  </Svg>;
}
