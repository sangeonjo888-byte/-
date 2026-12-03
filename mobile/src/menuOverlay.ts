export type MenuBox=[number,number,number,number];

/** OCR이 여러 열을 한 영역으로 묶어도 번역 상자가 옆 메뉴를 덮지 않도록 제한합니다. */
export function menuOverlay(boxes:(MenuBox|null)[]) {
  const valid=boxes.filter((box):box is MenuBox=>!!box&&box[2]>0&&box[3]>0);
  const median=(values:number[])=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)/2)]||0;
  const usualWidth=median(valid.map(b=>b[2]));
  const usualHeight=median(valid.map(b=>b[3]));
  return {
    textHeight:usualHeight,
    boxes:boxes.map((box):MenuBox|null=>{
      if(!box)return null;
      const [x,y,w,h]=box;
      let width=Math.min(w,usualWidth*1.4,1-x);
      const height=Math.min(h,usualHeight*1.2,1-y);
      for(const other of valid){
        if(other===box||other[0]<=x)continue;
        const overlap=Math.min(y+height,other[1]+other[3])-Math.max(y,other[1]);
        if(overlap>0)width=Math.min(width,Math.max(0,other[0]-x-.004));
      }
      return [x,y,width,height];
    }),
  };
}
