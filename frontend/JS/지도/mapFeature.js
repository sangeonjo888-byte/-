import { asFood, getSessionVersion, imageUrl, loadFoodPhotoIndex, loadRegions, mergeFoodPhotos } from '../공통/backendApi.js';
import { mapUiText, provinceMapLabelName, provinceOptionName, provinceShortMapLabelName } from '../../REACT/공통/i18n/mapLanguage.js';
import { regionalFoodDescriptionsZh } from '../../REACT/공통/i18n/reviewedTranslationOverrides.js';

const mapHeadingHints = {
  ko: ['지도 확대 및 축소 가능', '방문 기록 작성 시 마커가 생성됩니다.'],
  en: ['Zoom in and out on the map', 'Logging a visit adds a map marker.'],
  ja: ['地図の拡大・縮小が可能です', '訪問を記録するとマーカーが表示されます。'],
  'zh-CN': ['地图可放大和缩小', '添加访问记录后，地图上会出现标记。'],
  'zh-TW': ['地圖可放大和縮小', '新增造訪紀錄後，地圖上會顯示標記。'],
  vi: ['Có thể phóng to và thu nhỏ bản đồ', 'Ghi lại chuyến ghé thăm để thêm ghim trên bản đồ.'],
  th: ['ซูมเข้าและออกบนแผนที่ได้', 'เมื่อบันทึกการเยี่ยมชม หมุดจะปรากฏบนแผนที่'],
  id: ['Peta dapat diperbesar dan diperkecil', 'Mencatat kunjungan akan menambahkan penanda pada peta.'],
};

const regionApiNames = {
  서울특별시: '서울', 인천광역시: '인천', 대전광역시: '대전',
  광주광역시: '광주', 대구광역시: '대구', 울산광역시: '울산',
  부산광역시: '부산', 세종특별자치시: '세종',
  경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북',
  충청남도: '충남', 전북특별자치도: '전북', 전라남도: '전남',
  경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주',
};

const regionEnglishOverrides = {
  '경기도 수원시':'Suwon-si',
  '경기도 성남시':'Seongnam-si',
  '경기도 안양시':'Anyang-si',
  '경기도 안산시':'Ansan-si',
  '경기도 고양시':'Goyang-si',
  '경기도 용인시':'Yongin-si',
  '충청북도 청주시':'Cheongju-si',
  '충청남도 천안시':'Cheonan-si',
  '전북특별자치도 전주시':'Jeonju-si',
  '경상북도 포항시':'Pohang-si',
  '경상남도 창원시':'Changwon-si'
};

const regionalFoodNamesZh = {
  '간장게장':['酱油腌蟹','醬油醃蟹'],'갈비':['烤排骨','烤排骨'],'갈치조림':['炖带鱼','燉帶魚'],
  '감자옹심이':['土豆团子汤','馬鈴薯丸子湯'],'감자전':['土豆煎饼','馬鈴薯煎餅'],'고기국수':['猪肉面','豬肉麵'],
  '과메기':['半干秋刀鱼','半乾秋刀魚'],'광양불고기':['光阳烤牛肉','光陽烤牛肉'],'꼬막정식':['血蚶套餐','血蚶套餐'],
  '꼬막찜':['蒸血蚶','蒸血蚶'],'납작만두':['大邱扁饺子','大邱扁餃子'],'닭갈비':['铁板辣炒鸡','鐵板辣炒雞'],
  '대게':['雪蟹','雪蟹'],'대통밥':['竹筒饭','竹筒飯'],'도리뱅뱅이':['香煎小鱼','香煎小魚'],
  '도토리묵':['橡子凉粉','橡子涼粉'],'동래파전':['东莱葱饼','東萊蔥餅'],'돼지국밥':['猪肉汤饭','豬肉湯飯'],
  '된장찌개':['大酱汤','大醬湯'],'두부두루치기':['香辣炖豆腐','香辣燉豆腐'],'떡갈비':['韩式烤肉饼','韓式烤肉餅'],
  '떡볶이':['韩式辣炒年糕','韓式辣炒年糕'],'막국수':['荞麦冷面','蕎麥冷麵'],'막창구이':['烤猪肠','烤豬腸'],
  '매운탕':['辣鱼汤','辣魚湯'],'물회':['韩式冷拌生鱼汤','韓式冷拌生魚湯'],'밀면':['小麦冷面','小麥冷麵'],
  '부대찌개':['部队锅','部隊鍋'],'비빔밥':['韩式拌饭','韓式拌飯'],'삼겹살':['烤五花肉','烤五花肉'],
  '상추튀김':['生菜包炸物','生菜包炸物'],'설렁탕':['牛骨汤','牛骨湯'],'수육':['白切肉','白切肉'],
  '쌀밥':['米饭','米飯'],'아귀찜':['香辣炖安康鱼','香辣燉鮟鱇魚'],'어리굴젓':['盐渍牡蛎','鹽漬牡蠣'],
  '어묵':['鱼糕','魚糕'],'언양불고기':['蔚阳式烤牛肉','蔚陽式烤牛肉'],'올갱이국':['淡水螺蛳汤','淡水螺螄湯'],
  '육개장':['香辣牛肉汤','香辣牛肉湯'],'장어구이':['烤鳗鱼','烤鰻魚'],'전복죽':['鲍鱼粥','鮑魚粥'],
  '전주비빔밥':['全州拌饭','全州拌飯'],'족발':['韩式酱猪蹄','韓式醬豬蹄'],'짜장면':['韩式炸酱面','韓式炸醬麵'],
  '쫄면':['韩式辣拌面','韓式辣拌麵'],'찜닭':['韩式炖鸡','韓式燉雞'],'충무김밥':['忠武紫菜包饭','忠武紫菜包飯'],
  '칼국수':['刀切面','刀切麵'],'콩나물국밥':['豆芽汤饭','豆芽湯飯'],'호두과자':['核桃饼','核桃餅'],
  '홍어삼합':['发酵鳐鱼猪肉泡菜拼盘','發酵魟魚豬肉泡菜拼盤'],'황남빵':['庆州红豆饼','慶州紅豆餅'],
};

const regionalFoodNamesJa = {
  '꼬막정식': '血蚶（ハイガイ）定食',
  '꼬막찜': '血蚶（ハイガイ）の蒸し物',
  '광양불고기': '光陽式プルコギ',
  '대통밥': '竹筒ご飯',
  '홍어삼합': '発酵エイ・豚肉・キムチの盛り合わせ',
  '찜조개': '貝の蒸し物',
  '蒸し貝': '貝の蒸し物',
};

const mapDataCache = new Map();

function loadMapData(url) {
  if (!mapDataCache.has(url)) {
    const request = fetch(url).then(response => {
      if (!response.ok) throw new Error('지도 SVG 파일을 읽지 못했어요.');
      return response.text();
    }).then(source => {
      const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
      if (parsed.querySelector('parsererror')) throw new Error('지도 SVG 파일을 해석하지 못했어요.');
      const root = parsed.documentElement;
      const paths = selector => [...root.querySelectorAll(selector)].map(path => path.getAttribute('d'));
      return {
        regions: [...root.querySelectorAll('#administrative-areas > .source-region')].map(group => ({
          id: group.dataset.regionId,
          name: group.dataset.name,
          english: group.dataset.english,
          sido: group.dataset.sido,
          code: group.dataset.code,
          center: { x: Number(group.dataset.centerX), y: Number(group.dataset.centerY), area: Number(group.dataset.area) },
          paths: [...group.querySelectorAll(':scope > path')].map(path => path.getAttribute('d'))
        })).sort((a, b) => a.sido.localeCompare(b.sido, 'ko') || a.name.localeCompare(b.name, 'ko')),
        provinceLabels: [...root.querySelectorAll('#province-labels > text')].map(label => ({
          name: label.dataset.name,
          major: label.dataset.major === 'true',
          x: Number(label.dataset.labelX),
          y: Number(label.dataset.labelY),
          minX: Number(label.dataset.minX),
          maxX: Number(label.dataset.maxX),
          minY: Number(label.dataset.minY),
          maxY: Number(label.dataset.maxY)
        })),
        provinces: [...root.querySelectorAll('#province-outlines-8do > path')]
          .map(path => ({ name: path.dataset.province, d: path.getAttribute('d') })),
        northKorea: paths('#north-korea > path').join(' ')
      };
    }).catch(error => {
      mapDataCache.delete(url);
      throw error;
    });
    mapDataCache.set(url, request);
  }
  return mapDataCache.get(url);
}

export function mountMapFeature(map, { mapDataUrl, userId, onLogin, onRepresentativeFoodClick, initialView = '' }) {
  const listenerController = new AbortController();
  const sessionVersion = getSessionVersion();
  // 소유자를 확인할 수 없는 기존 공용 기록은 읽거나 이관하지 않습니다.
  const storageKey = userId ? 'kfoodTravelRecords:user:' + userId : null;
  const viewBox = { x: 12, y: 10, width: 556, height: 730 };
  const legacyRecordProvinceAliases={'서울특별시':'경기도','인천광역시':'경기도','세종특별자치시':'충청남도','대전광역시':'충청남도','광주광역시':'전라남도','대구광역시':'경상북도','부산광역시':'경상남도','울산광역시':'경상남도'};
  let regions = [], provinces = [], provinceLabels = [], northKorea = '', page = initialView === 'records' ? 'list' : 'map', allRecordsView = initialView === 'records', recordProvinceFilter = '', recordListCurrentPage = 1, selected = '', selectedProvince = '', editing = null, recordFormOrigin = 'map', selectionMode = false, selectedRecordIds = new Set(), suppressRecordClick = false, zoom = 1, mapView = {...viewBox}, panGesture = null, pinchGesture = null, pressedRegionId = null, pressedProvinceName = '', suppressMapClick = false, disposed = false, calendarCursor = new Date();
  let foodsByRegion = new Map();
  let regionFoodStatus = 'idle';
  let labelFrame = 0;
  let labelMeasureSvg;
  let photoPreviewUrls = [];
  let pendingPhotoFiles = [];
  let retainedSavedPhotos = [];
  let markerPhotoSelection = null;
  const maxTravelPhotos = 10;
  const recordPageSize = 5;
  const photoLimitHelp = {
    ko: '사진은 최대 10장까지 업로드할 수 있어요.',
    en: 'You can upload up to 10 photos.',
    ja: '写真は最大10枚までアップロードできます。',
    'zh-CN': '最多可上传10张照片。',
    'zh-TW': '最多可上傳10張照片。',
    vi: 'Bạn có thể tải lên tối đa 10 ảnh.',
    th: 'อัปโหลดรูปภาพได้สูงสุด 10 รูป',
    id: 'Anda dapat mengunggah maksimal 10 foto.'
  };
  const photoLimitReached = {
    ko: '사진은 최대 10장까지 업로드할 수 있어요. 10장까지만 추가했어요.',
    en: 'You can upload up to 10 photos. Only the remaining slots were added.',
    ja: '写真は最大10枚までです。残りの枚数だけ追加しました。',
    'zh-CN': '最多可上传10张照片，已添加剩余可上传数量。',
    'zh-TW': '最多可上傳10張照片，已新增剩餘可上傳數量。',
    vi: 'Bạn chỉ có thể tải lên tối đa 10 ảnh. Đã thêm số ảnh còn lại.',
    th: 'อัปโหลดได้สูงสุด 10 รูป เพิ่มเฉพาะจำนวนที่เหลือแล้ว',
    id: 'Maksimal 10 foto. Hanya slot yang tersisa yang ditambahkan.'
  };
  const photoLimitText = (copy, language) => copy[language] || copy.ko;
  const activePointers = new Map();
  const labelGeometry = new Map();
  const provinceLabelRingsCache = new Map();
  const loggedIn = () => Boolean(storageKey) && !disposed && getSessionVersion() === sessionVersion;
  const allRecords = () => {
    if (!loggedIn()) return [];
    try {
      const rows = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(rows) ? rows : [];
    } catch { return []; }
  };
  const sameRecordId = (left, right) => String(left ?? '') === String(right ?? '');
  const recordById = id => allRecords().find(row => sameRecordId(row.id, id));
  const records = () => loggedIn() ? allRecords() : [];
  const saveRecords = rows => {
    if (!loggedIn()) return false;
    localStorage.setItem(storageKey, JSON.stringify(rows));
    return true;
  };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const displayRegionName = region => region?.name === `${region?.sido} ${region?.sido}` ? region.sido : region?.name || '';
  const displayProvinceName = name => ({
    '전북특별자치도': '전라북도',
    '전라남도': '전라남도'
  }[name] || name);
  const provinceRecordWriteLabel = name => {
    const language=document.documentElement.lang||'ko';
    const province=provinceOptionName(name,language);
    const labels={
      en:`Write a record for ${province}`,
      ko:`${province} 작성하기`,
      ja:`${province}の記録を書く`,
      'zh-CN':`记录${province}`,
      'zh-TW':`記錄${province}`,
      vi:`Ghi chép tại ${province}`,
      th:`เขียนบันทึกการเดินทางที่${province}`,
      id:`Tulis catatan kunjungan ${province}`
    };
    return labels[language]||`${province} 작성하기`;
  };
  const displayRegionEnglish = region => regionEnglishOverrides[region?.name] || region?.english?.replace(/,\s*$/u, '') || '';
  const getRegion = id => regions.find(region => region.id === String(id)) || regions[0];
  const recordsFor = id => records().filter(row => row.regionId === String(id)).sort((a,b) => String(b.date||'').localeCompare(String(a.date||'')) || String(b.savedAt||'').localeCompare(String(a.savedAt||'')));
  const provinceForRegion = region => region?.name === '울릉군' ? '경상북도' : region?.sido || '';
  const provinceForRecord = record => {
    if (record?.provinceName) return record.provinceName;
    // 지역명 없이 저장된 이전 방문 기록은 등록 당시의 도에서 찾습니다.
    const name = provinceForRegion(regions.find(region => region.id === String(record?.regionId)));
    return legacyRecordProvinceAliases[name] || name;
  };
  const recordsForProvince = name => records().filter(record => provinceForRecord(record) === name).sort((a,b) => String(b.date||'').localeCompare(String(a.date||'')) || String(b.savedAt||'').localeCompare(String(a.savedAt||'')));
  const regionForProvince = name => regions.find(region => provinceForRegion(region) === name) || regions[0];
  const latestPhoto = row => Array.isArray(row?.photos) ? row.photos.map(imageUrl).find(Boolean) || '' : '';
  const markerPhotoCandidates = row => {
    const photos = Array.isArray(row?.photos) ? row.photos.map(imageUrl).filter(Boolean) : [];
    const preferred = imageUrl(row?.markerPhoto);
    return [...new Set([preferred, ...photos].filter(Boolean))];
  };
  const localDate = value => {
    const [year, month, day] = String(value || '').split('-').map(Number);
    if (!year || !month || !day) return new Date();
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : new Date();
  };
  const dateValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const formatDate = value => {
    const date = localDate(value);
    return new Intl.DateTimeFormat(document.documentElement.lang || 'ko', {
      year: 'numeric', month: 'numeric', day: 'numeric'
    }).format(date);
  };

  function dateCalendarMarkup(selectedDate) {
    const year = calendarCursor.getFullYear(), month = calendarCursor.getMonth();
    const language = document.documentElement.lang || 'ko';
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const selected = String(selectedDate || '');
    const today = dateValue(new Date());
    const days = Array.from({length: 42}, (_, index) => {
      const date = new Date(year, month, index - firstWeekday + 1);
      const value = dateValue(date);
      const classes = ['map-date-day'];
      if (date.getMonth() !== month) classes.push('is-outside');
      if (value === selected) classes.push('is-selected');
      if (value === today) classes.push('is-today');
      return `<button type="button" class="${classes.join(' ')}" data-action="date-select" data-date="${value}" aria-pressed="${value === selected}">${date.getDate()}</button>`;
    }).join('');
    const monthLabel = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'long' }).format(new Date(year, month, 1));
    const weekdays = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(2024, 0, 1 + index);
      return new Intl.DateTimeFormat(language, { weekday: 'short' }).format(date);
    });
    return `<div class="map-date-calendar-head"><button type="button" data-action="date-prev" aria-label="이전 달">‹</button><strong>${monthLabel}</strong><button type="button" data-action="date-next" aria-label="다음 달">›</button></div><div class="map-date-weekdays" aria-hidden="true">${weekdays.map((day,index)=>`<span data-weekday-index="${index}">${day}</span>`).join('')}</div><div class="map-date-days">${days}</div><div class="map-date-calendar-foot"><button type="button" data-action="date-today">오늘</button><button type="button" data-action="date-close">닫기</button></div>`;
  }

  function representativeFoodsFor(sido) {
    return (foodsByRegion.get(regionApiNames[sido]) || []).map(asFood);
  }

  async function loadRegionFoods() {
    if (disposed || regionFoodStatus === 'loading') return;
    regionFoodStatus = 'loading';
    try {
      const [rows, photoIndex] = await Promise.all([
        loadRegions(),
        loadFoodPhotoIndex()
      ]);
      if (disposed) return;
      foodsByRegion = new Map(rows.map(region => [region.name_ko, (region.foods || []).map(food => {
        const catalogPhotos = photoIndex.get(Number(food.food_id)) || [];
        return { ...food, photos: mergeFoodPhotos(catalogPhotos, [food.photo], food.photos) };
      })]));
      regionFoodStatus = 'ready';
    } catch {
      regionFoodStatus = 'error';
    }
    if (!disposed && regions.length && (page === 'region' || (page === 'map' && (selected || selectedProvince)))) {
      render();
    }
  }

  function openMap() {
    if (!regions.length) render();
    loadMapData(mapDataUrl).then(data => {
      if (disposed) return;
      ({ regions, provinces, provinceLabels, northKorea } = data);
      if (!regions.some(region => region.id === selected)) selected = '';
      const foodReturnState=sessionStorage.getItem('kfoodMapFoodReturnState');
      const returnState = sessionStorage.getItem('kfoodMapReturnState');
      if(foodReturnState){
        try{const state=JSON.parse(foodReturnState);page='map';selected=state.selected||'';selectedProvince=state.selectedProvince||'';if(selectedProvince)map.dataset.selectedProvince=selectedProvince;}
        catch{page='map';}
        sessionStorage.removeItem('kfoodMapFoodReturnState');
      }else if (returnState && loggedIn()) {
        try { const state=JSON.parse(returnState); page=state.page||'map'; selected=state.selected||''; selectedProvince=state.selectedProvince||''; if(selectedProvince)map.dataset.selectedProvince=selectedProvince; editing=state.editing||null; allRecordsView=Boolean(state.allRecordsView); }
        catch { page='map'; }
        sessionStorage.removeItem('kfoodMapReturnState');
      } else page=allRecordsView?'list':'map';
      if (page === 'map' && !selected && selectedProvince
          && provinceLabels.some(province => province.name === selectedProvince)) {
        zoomToProvince(selectedProvince);
      } else {
        render();
      }
      requestAnimationFrame(()=>{if(!disposed)map.scrollTop=0;});
    }).catch(error=>{
      if (disposed) return;
      map.innerHTML=`<div class="travel-view map-heading"><h1 class="page-title">지도를 불러오지 못했어요</h1><p>${esc(error.message)}</p><button class="button button-outline" data-action="retry">다시 시도</button></div>`;
    });
  }
  function svgMap(){
    const selectedRegion=regions.find(region=>region.id===selected);
    const latestRecordsByProvince=new Map();
    records().forEach(record=>{
      const province=provinceForRecord(record);
      if(!province)return;
      const current=latestRecordsByProvince.get(province);
      if(!current||String(record.date||'').localeCompare(String(current.date||''))>0||(
        record.date===current.date&&String(record.savedAt||'').localeCompare(String(current.savedAt||''))>0
      ))latestRecordsByProvince.set(province,record);
    });
    const provinceColors={
      '경기도':'#9aa85f','서울특별시':'#9aa85f','인천광역시':'#9aa85f',
      '강원특별자치도':'#b4a25f',
      '충청북도':'#5e9f8e',
      '충청남도':'#618fb0','세종특별자치시':'#618fb0','대전광역시':'#618fb0',
      '전북특별자치도':'#c3914b',
      '전라남도':'#c47752','광주광역시':'#c47752',
      '경상북도':'#787eb0','대구광역시':'#787eb0',
      '경상남도':'#b37491','부산광역시':'#b37491','울산광역시':'#b37491',
      '제주특별자치도':'#56a895'
    };
    const provinceAreas=provinces.map(province=>{
      const record=latestRecordsByProvince.get(province.name);
      const recordColorClass=record?(record.ateSignature==='yes'?'has-gold-record':'has-silver-record'):'';
      const color=provinceColors[province.name]||'#657653';
      return `<path class="province-fill ${recordColorClass}" style="--province-fill:${color}" d="${province.d}"/>`;
    }).join('');
    const cityNames = new Set(provinceLabels.filter(province => !province.major).map(province => province.name));
    const shapes=regions.map(region=>{
      const color=provinceColors[region.sido]||'#657653';
      const province=provinceForRegion(region),latestRecord=latestRecordsByProvince.get(province);
      const recordColorClass=latestRecord?(latestRecord.ateSignature==='yes'?'has-gold-record':'has-silver-record'):'';
      const paths=region.paths.map((d,index)=>{
        const isDokdo=region.name==='울릉군'&&index<2;
        return `<path class="map-area${cityNames.has(region.sido) ? ' map-area-city' : ''} ${selected===region.id?'selected':''} ${selectedProvince===region.sido?'province-marked':''} ${recordColorClass}${isDokdo?' dokdo-island':''}" style="--province-fill:${color}" d="${d}"${isDokdo?' pointer-events="none" aria-hidden="true"':''}${isDokdo?'':' data-action="region" data-id="'+esc(region.id)+'"'}>${isDokdo?'':'<title>'+esc(displayRegionName(region))+'</title>'}</path>`;
      }).join('');
      // Dokdo's two source polygons are sub-pixel at national scale. Enlarge them modestly
      // for visibility while keeping them clearly smaller than Ulleungdo.
      const dokdo=region.name==='울릉군'?region.paths.slice(0,2).map(d=>`<path class="map-area dokdo-island ${recordColorClass}" style="--province-fill:${color}" d="${d}" transform="translate(554.7 190) scale(8) translate(-554.7 -190)" pointer-events="none" aria-hidden="true"/>`).join(''):'';
      return paths+dokdo;
    }).join('');
    const labels=regions.map(region=>{
      const name=mapRegionLabel(region.name);
      return `<g class="map-label-group" data-label-id="${esc(region.id)}" data-sido="${esc(region.sido)}" data-center-x="${region.center.x}" data-center-y="${region.center.y}" data-area="${region.center.area}" transform="translate(${region.center.x.toFixed(1)} ${region.center.y.toFixed(1)})"><text class="map-label" data-action="region" data-id="${esc(region.id)}" x="0" y="0" text-anchor="middle" dominant-baseline="middle"><title>${esc(displayRegionName(region))}</title>${esc(name)}</text></g>`;
    }).join('');
    const provinceLabelPositions={
      '경기도':{x:181,y:169},'강원특별자치도':{x:267,y:130},
      '충청북도':{x:243,y:252},'충청남도':{x:165,y:283},
      '전북특별자치도':{x:188,y:382},'전라남도':{x:161,y:481},
      '경상북도':{x:297,y:305},'경상남도':{x:269,y:428},
      '제주특별자치도':{x:136,y:679}
    };
    const provinceMarkerPositions={
      '경기도':{x:205,y:135},'강원특별자치도':{x:298,y:110},
      '충청북도':{x:265,y:244},'충청남도':{x:185,y:278},
      '전북특별자치도':{x:213,y:363},'전라남도':{x:216,y:454},
      '경상북도':{x:340,y:280},'경상남도':{x:316,y:426},
      '제주특별자치도':{x:168.5,y:670.5}
    };
    const nationalLabels = [...provinceLabels].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const markerProvinces=selectedProvince
      ?nationalLabels.filter(province=>province.name===selectedProvince)
      :nationalLabels.filter(province=>latestRecordsByProvince.has(province.name));
    const provinceMarkers=markerProvinces.map((province,index)=>{
      const record=latestRecordsByProvince.get(province.name);
      const markerPoint=provinceMarkerPositions[province.name]||{x:province.x,y:province.y};
      const location=`data-province="${esc(province.name)}" data-x="${markerPoint.x}" data-y="${markerPoint.y}"`;
      const pin=`<path class="marker-pin" d="M0 0C-4-10-31-34-31-51A31 31 0 1 1 31-51C31-34 4-10 0 0Z"/>`;
      const photos=record?markerPhotoCandidates(record):[];
      if(!photos.length)return `<g class="map-record-marker ${record?'is-saved':'is-preview'}" ${location} aria-hidden="true">${pin}<circle class="marker-center" cx="0" cy="-53" r="25"/><title>${esc(displayProvinceName(province.name))} ${mapUiText('기본 마커', document.documentElement.lang || 'ko')}</title></g>`;
      const clipId=`province-food-photo-${index}`;
      return `<g class="map-photo-marker" ${location} data-photo-candidates="${esc(JSON.stringify(photos))}" data-photo-index="-1" aria-hidden="true"><defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><circle cx="0" cy="-53" r="25"/></clipPath></defs>${pin}<image class="map-photo" x="-25" y="-78" width="50" height="50" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/><circle class="marker-photo-ring" cx="0" cy="-53" r="26.5"/><title>${esc(displayProvinceName(province.name))} ${mapUiText('방문 음식 사진', document.documentElement.lang || 'ko')}</title></g>`;
    }).join('');
    const provinceNames=nationalLabels.map(province=>{
      const labelPoint=provinceLabelPositions[province.name]||{x:province.x,y:province.y};
      const labelX=labelPoint.x,labelY=labelPoint.y;
      const area=Math.max(0,(province.maxX-province.minX)*(province.maxY-province.minY));
      return `<text class="province-label${province.major?'':' province-label-city'}" data-action="province" data-sido="${esc(province.name)}" data-major="${province.major?'true':'false'}" data-area="${area}" data-base-x="${labelX.toFixed(1)}" data-base-y="${labelY.toFixed(1)}" x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${esc(provinceShortMapLabelName(province.name))}</text>`;
    }).join('');
    return `<svg id="koreaSvg" class="province-map" viewBox="${mapView.x} ${mapView.y} ${mapView.width} ${mapView.height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(mapUiText('지역 선택'))}"><title>지역 대표 음식</title><defs><linearGradient id="province-gold-fill" gradientUnits="userSpaceOnUse" x1="80" y1="40" x2="440" y2="650"><stop offset="0" stop-color="#b77810"/><stop offset=".12" stop-color="#e2a51d"/><stop offset=".26" stop-color="#ffd966"/><stop offset=".31" stop-color="#fff5c2"/><stop offset=".35" stop-color="#eab533"/><stop offset=".5" stop-color="#cf8f0e"/><stop offset=".61" stop-color="#f4c343"/><stop offset=".66" stop-color="#fff4af"/><stop offset=".71" stop-color="#dca11b"/><stop offset=".86" stop-color="#bb780a"/><stop offset="1" stop-color="#f3cc5b"/></linearGradient><linearGradient id="province-silver-fill" gradientUnits="userSpaceOnUse" x1="80" y1="40" x2="440" y2="650"><stop offset="0" stop-color="#87969b"/><stop offset=".22" stop-color="#d8e0dd"/><stop offset=".42" stop-color="#aab8bc"/><stop offset=".62" stop-color="#f0f1eb"/><stop offset=".82" stop-color="#9aa8ad"/><stop offset="1" stop-color="#d4dbd8"/></linearGradient></defs><path class="north-korea-shape" d="${northKorea}"/><text class="north-label" x="285" y="-105">North Korea</text><g class="province-fill-layer" aria-hidden="true">${provinceAreas}</g><g>${shapes}</g>${provinces.map(province=>`<path class="province-outline" d="${province.d}"/>`).join('')}<g id="provinceLabelLeaderLayer" aria-hidden="true"></g>${provinceMarkers}<text class="sea-label" x="92" y="220">Yellow Sea</text><text class="sea-label" x="495" y="230">East Sea</text><text class="sea-label" x="276" y="438">South Sea</text><g id="provinceLabelLayer">${provinceNames}</g><g id="regionLabelLayer">${labels}</g></svg>`;
  }
  function mapRegionLabel(name){
    return name.trim().split(/\s+/u).at(-1)||name;
  }
  function layoutMapPhotoMarkers(){
    const svg=map.querySelector('#koreaSvg');
    if(!svg)return;
    // Keep the saved-food/photo pin at its native map size. A fixed 0.68
    // multiplier made it look progressively undersized as the map layout was
    // adjusted; zoom now adds a small capped boost on top of the map's own zoom.
    const markerScale=1+Math.min(.3,Math.max(0,zoom-1)*.04);
    svg.querySelectorAll('.map-record-marker,.map-photo-marker').forEach(marker=>{
      const x=Number(marker.dataset.x),y=Number(marker.dataset.y);
      marker.setAttribute('transform',`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${markerScale.toFixed(3)})`);
    });
  }
  function parseRegionRings(paths){
    const rings=[];
    for(const path of paths){
      const tokens=path.match(/[MLZ]|[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?/giu)||[];
      let ring=[];
      for(let index=0;index<tokens.length;index++){
        const command=tokens[index].toUpperCase();
        if(command==='M'){
          if(ring.length>2)rings.push(ring);
          ring=[];
          ring.push({x:Number(tokens[++index]),y:Number(tokens[++index])});
        }else if(command==='L'){
          ring.push({x:Number(tokens[++index]),y:Number(tokens[++index])});
        }else if(command==='Z'){
          if(ring.length>2)rings.push(ring);
          ring=[];
        }
      }
      if(ring.length>2)rings.push(ring);
    }
    return rings.filter(ring=>Math.abs(ringArea(ring))>.01);
  }
  function ringArea(ring){
    let area=0;
    for(let index=0;index<ring.length;index++){
      const a=ring[index],b=ring[(index+1)%ring.length];
      area+=a.x*b.y-b.x*a.y;
    }
    return area/2;
  }
  function ringBounds(ring){
    return ring.reduce((bounds,point)=>({left:Math.min(bounds.left,point.x),top:Math.min(bounds.top,point.y),right:Math.max(bounds.right,point.x),bottom:Math.max(bounds.bottom,point.y)}),{left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity});
  }
  function pointInsideRing(x,y,ring){
    let inside=false;
    for(let index=0,previous=ring.length-1;index<ring.length;previous=index++){
      const a=ring[index],b=ring[previous];
      if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  function pointRingClearance(x,y,ring){
    let inside=false,minDistance=Infinity;
    for(let index=0,previous=ring.length-1;index<ring.length;previous=index++){
      const a=ring[index],b=ring[previous],dx=b.x-a.x,dy=b.y-a.y;
      if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
      const lengthSquared=dx*dx+dy*dy;
      const along=lengthSquared?Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/lengthSquared)):0;
      const distanceX=x-(a.x+along*dx),distanceY=y-(a.y+along*dy);
      minDistance=Math.min(minDistance,distanceX*distanceX+distanceY*distanceY);
    }
    return inside?Math.sqrt(minDistance):0;
  }
  function findPolylabel(ring){
    const bounds=ringBounds(ring),width=bounds.right-bounds.left,height=bounds.bottom-bounds.top;
    if(width<=0||height<=0)return{x:(bounds.left+bounds.right)/2,y:(bounds.top+bounds.bottom)/2,clearance:0};
    let best={x:(bounds.left+bounds.right)/2,y:(bounds.top+bounds.bottom)/2,clearance:0};
    const center=ring.reduce((result,point)=>({x:result.x+point.x/ring.length,y:result.y+point.y/ring.length}),{x:0,y:0});
    for(const point of [center,{x:(bounds.left+bounds.right)/2,y:(bounds.top+bounds.bottom)/2}]){
      const clearance=pointRingClearance(point.x,point.y,ring);
      if(clearance>best.clearance)best={...point,clearance};
    }
    let stepX=width/16,stepY=height/16;
    const scan=(cx,cy,sx,sy,range)=>{
      for(let row=-range;row<=range;row++)for(let column=-range;column<=range;column++){
        const x=cx+column*sx,y=cy+row*sy,clearance=pointRingClearance(x,y,ring);
        if(clearance>best.clearance)best={x,y,clearance};
      }
    };
    scan((bounds.left+bounds.right)/2,(bounds.top+bounds.bottom)/2,stepX,stepY,8);
    for(let refinement=0;refinement<4;refinement++){
      stepX/=2;stepY/=2;scan(best.x,best.y,stepX,stepY,2);
    }
    return best;
  }
  function geometryForRegion(region){
    if(labelGeometry.has(region.id))return labelGeometry.get(region.id);
    const rings=parseRegionRings(region.paths).sort((a,b)=>Math.abs(ringArea(b))-Math.abs(ringArea(a)));
    if(!rings.length){const fallback={ring:null,anchor:region.center,polylabel:region.center,clearance:0};labelGeometry.set(region.id,fallback);return fallback;}
    const containing=rings.filter(ring=>pointInsideRing(region.center.x,region.center.y,ring));
    const ring=containing[0]||rings[0],isCenterInside=containing.length>0;
    const polylabel=isCenterInside?null:findPolylabel(ring),anchor=isCenterInside?region.center:polylabel;
    const result={ring,anchor,polylabel,clearance:isCenterInside?pointRingClearance(region.center.x,region.center.y,ring):anchor.clearance};
    labelGeometry.set(region.id,result);
    return result;
  }
  function provinceLabelRings(name){
    if(provinceLabelRingsCache.has(name))return provinceLabelRingsCache.get(name);
    const rings=regions
      .filter(region => provinceForRegion(region) === name && region.name !== '울릉군')
      .flatMap(region=>parseRegionRings(region.paths))
      .map(ring=>({ring,bounds:ringBounds(ring)}));
    provinceLabelRingsCache.set(name,rings);
    return rings;
  }
  function cancelLabelLayout() {
    if (labelFrame) cancelAnimationFrame(labelFrame);
    labelFrame = 0;
  }

  function scheduleMapLabels() {
    cancelLabelLayout();
    const svg = map.querySelector('#koreaSvg');
    if (disposed || !svg) return;
    const layout = calculateMapLabels(svg);
    // 후보 위치를 찾는 동안에도 브라우저가 탭 입력을 처리할 시간을 남깁니다.
    function advance() {
      labelFrame = 0;
      if (disposed || !map.contains(svg)) return;
      const deadline = performance.now() + 7;
      do {
        if (layout.next().done) return;
      } while (performance.now() < deadline);
      labelFrame = requestAnimationFrame(advance);
    }
    labelFrame = requestAnimationFrame(advance);
  }

  function* calculateMapLabels(svg){
    const leaderLayer=svg.querySelector('#provinceLabelLeaderLayer');
    const rect=svg.getBoundingClientRect(),scale=Math.min(rect.width/Math.max(1,mapView.width),rect.height/Math.max(1,mapView.height));
    const matrix = svg.getScreenCTM();
    if (!scale || !matrix) return;
    const showDetailedLabels=false;
    // Province names are useful in the national overview. Once the user zooms
    // in, let the map and visit markers take visual priority without labels.
    const provinceLabelMode=selectedProvince?'selected':zoom<=4?'all':'none';
    const provincesWithRecordMarkers=new Set([...svg.querySelectorAll('.map-record-marker.is-saved,.map-photo-marker')].map(marker=>marker.dataset.province).filter(Boolean));
    const allLabels = [...svg.querySelectorAll('.province-label')];
    const provinceText=allLabels.filter(label=>{
      const inCurrentZoom=provinceLabelMode==='all'||(provinceLabelMode==='selected'&&label.dataset.sido===selectedProvince);
      return inCurrentZoom&&!provincesWithRecordMarkers.has(label.dataset.sido);
    });
    // Keep every province label visible. Compact per-language names and small
    // geographic offsets keep labels readable without dropping provinces.
    // Place the tightest province labels first so broad provinces do not use
    // the only clear spaces available to Chungbuk and Chungnam.
    const stableOrder=provinceText.sort((a,b)=>Number(b.dataset.major==='true')-Number(a.dataset.major==='true')||Number(a.dataset.area||0)-Number(b.dataset.area||0));
    if (!labelMeasureSvg) {
      labelMeasureSvg = document.createElementNS(svg.namespaceURI, 'svg');
      labelMeasureSvg.setAttribute('aria-hidden', 'true');
      labelMeasureSvg.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;visibility:hidden;pointer-events:none';
      const measureText = document.createElementNS(svg.namespaceURI, 'text');
      measureText.setAttribute('text-anchor', 'middle');
      measureText.setAttribute('dominant-baseline', 'middle');
      labelMeasureSvg.append(measureText);
      document.body.append(labelMeasureSvg);
    }
    const measureText = labelMeasureSvg.firstElementChild;
    const localBounds = (bounds, origin) => ({
      left: bounds.left - origin.left, right: bounds.right - origin.left,
      top: bounds.top - origin.top, bottom: bounds.bottom - origin.top
    });
    const origin = svg.getBoundingClientRect();
    const markerRects = [...svg.querySelectorAll('.map-record-marker,.map-photo-marker')]
      .map(marker => localBounds(marker.getBoundingClientRect(), origin));
    const mapRect = { left: 0, top: 0, right: origin.width, bottom: origin.height };
    const placedProvinceLabels = [];
    const placements = new Map();
    const leaders = [];
    const labelOffsets=[[0,0]];
    for(let radius=8;radius<=128;radius+=8){
      for(let step=0;step<16;step++){
        const angle=step*Math.PI/8;
        labelOffsets.push([Math.round(Math.cos(angle)*radius),Math.round(Math.sin(angle)*radius)]);
      }
    }
    const overlaps=(a,b,gap=5)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
    // 지도 자체의 레이아웃을 다시 계산하지 않고 같은 글꼴로 글자 크기만 측정합니다.
    function measureLabel(fontPixels) {
      measureText.style.fontSize = `${fontPixels / scale}px`;
      const rect = measureText.getBoundingClientRect();
      const { e, f } = measureText.getScreenCTM();
      return { x: rect.left - e, y: rect.top - f, width: rect.width, height: rect.height };
    }
    function candidateBounds(bounds, x, y) {
      const left = (Number(x.toFixed(1)) + bounds.x) * matrix.a + (matrix.e - origin.left);
      const top = (Number(y.toFixed(1)) + bounds.y) * matrix.d + (matrix.f - origin.top);
      return { left, top, right: left + bounds.width * matrix.a, bottom: top + bounds.height * matrix.d };
    }
    function placeLabel(label, x, y, fontPixels, bounds) {
      placements.set(label, { x, y, fontPixels });
      placedProvinceLabels.push(bounds);
    }
    for(const label of stableOrder){
      yield;
      const baseX=Number(label.dataset.baseX),baseY=Number(label.dataset.baseY);
      const landRings=provinceLabelRings(label.dataset.sido);
      let placed=false;
      const provinceCandidates=[];
      const candidateKeys=new Set();
      const font = getComputedStyle(label);
      measureText.style.fontFamily = font.fontFamily;
      measureText.style.fontWeight = font.fontWeight;
      measureText.style.fontStyle = font.fontStyle;
      measureText.style.letterSpacing = font.letterSpacing;
      measureText.textContent = label.textContent;
      measureText.style.fontSize = `${15 / scale}px`;
      const widthAt15 = measureText.getComputedTextLength() * scale;
      const minLabelPixels=selectedProvince?11:8.5;
      const initialFont = Math.max(minLabelPixels, 15 * Math.min(1, 96 / Math.max(1, widthAt15)));
      for(let fontPixels=initialFont;fontPixels>=minLabelPixels&&!placed;fontPixels-=.5){
        const textBounds = measureLabel(fontPixels);
        for(const [offsetX,offsetY] of labelOffsets){
          yield;
          const x=baseX+offsetX/scale,y=baseY+offsetY/scale;
          if(landRings.length&&!landRings.some(({ring,bounds})=>x>=bounds.left&&x<=bounds.right&&y>=bounds.top&&y<=bounds.bottom&&pointInsideRing(x,y,ring)))continue;
          const rect = candidateBounds(textBounds, x, y);
          const inside=rect.left>=mapRect.left+3&&rect.right<=mapRect.right-3&&rect.top>=mapRect.top+3&&rect.bottom<=mapRect.bottom-3;
          if(inside&&!markerRects.some(marker=>overlaps(rect,marker))&&!placedProvinceLabels.some(other=>overlaps(rect,other))){
            placeLabel(label, x, y, fontPixels, rect);placed=true;break;
          }
        }
      }
      if(!placed){
        // The central provinces have narrow, irregular shapes. Radial offsets
        // from the nominal anchor can miss every usable patch of land, which
        // used to hide labels such as Chungbuk-do. Search the province itself
        // on a small grid before giving up so all province names remain shown.
        for(const {ring,bounds} of landRings){
          yield;
          const step=8;
          for(let y=Math.ceil(bounds.top/step)*step;y<=bounds.bottom;y+=step){
            yield;
            for(let x=Math.ceil(bounds.left/step)*step;x<=bounds.right;x+=step){
              if(!pointInsideRing(x,y,ring))continue;
              const key=`${x},${y}`;
              if(candidateKeys.has(key))continue;
              candidateKeys.add(key);
              provinceCandidates.push({x,y,distance:(x-baseX)**2+(y-baseY)**2});
            }
          }
          const anchor=findPolylabel(ring);
          const key=`${anchor.x.toFixed(1)},${anchor.y.toFixed(1)}`;
          if(!candidateKeys.has(key)){
            candidateKeys.add(key);
            provinceCandidates.push({x:anchor.x,y:anchor.y,distance:(anchor.x-baseX)**2+(anchor.y-baseY)**2});
          }
        }
        provinceCandidates.sort((a,b)=>a.distance-b.distance);
        const textBounds = measureLabel(minLabelPixels);
        for(const point of provinceCandidates){
          yield;
          const rect = candidateBounds(textBounds, point.x, point.y);
          if(rect.left>=mapRect.left+3&&rect.right<=mapRect.right-3&&rect.top>=mapRect.top+3&&rect.bottom<=mapRect.bottom-3&&!markerRects.some(marker=>overlaps(rect,marker))&&!placedProvinceLabels.some(other=>overlaps(rect,other))){
            placeLabel(label, point.x, point.y, minLabelPixels, rect);placed=true;break;
          }
        }
      }
      if (!placed && provinceLabelMode === 'all' && label.dataset.major === 'false' && leaderLayer) {
        // 좁은 도시에서는 가까운 빈 곳에 이름을 두고 실제 위치를 선으로 연결합니다.
        const side = baseX < 250 ? -1 : 1;
        const directions = [[side, 0], [side, -.55], [side, .55], [side, -1], [side, 1], [0, -1], [0, 1], [-side, 0]];
        const textBounds = measureLabel(11);
        for (const distance of [20, 29, 40, 54, 69, 86]) {
          for (const [dx, dy] of directions) {
            yield;
            const x = baseX + dx * distance / scale;
            const y = baseY + dy * distance / scale;
            const rect = candidateBounds(textBounds, x, y);
            const inside = rect.left >= mapRect.left + 5 && rect.right <= mapRect.right - 5
              && rect.top >= mapRect.top + 5 && rect.bottom <= mapRect.bottom - 5;
            if (!inside || markerRects.some(marker => overlaps(rect, marker))
                || placedProvinceLabels.some(other => overlaps(rect, other))) continue;
            placeLabel(label, x, y, 11, rect);
            const line = document.createElementNS(svg.namespaceURI, 'line');
            line.setAttribute('x1', baseX);
            line.setAttribute('y1', baseY);
            const labelLeft = Number(x.toFixed(1)) + textBounds.x;
            const labelTop = Number(y.toFixed(1)) + textBounds.y;
            line.setAttribute('x2', Math.max(labelLeft - 2 / scale, Math.min(baseX, labelLeft + textBounds.width + 2 / scale)));
            line.setAttribute('y2', Math.max(labelTop, Math.min(baseY, labelTop + textBounds.height)));
            leaders.push(line);
            placed = true;
            break;
          }
          if (placed) break;
        }
      }
    }
    for (const label of allLabels) {
      const placement = placements.get(label);
      label.style.display = placement ? '' : 'none';
      if (!placement) continue;
      label.style.fontSize = `${placement.fontPixels / scale}px`;
      label.style.visibility = 'visible';
      label.setAttribute('x', placement.x.toFixed(1));
      label.setAttribute('y', placement.y.toFixed(1));
    }
    leaderLayer?.replaceChildren(...leaders);
    const allGroups=[...svg.querySelectorAll('.map-label-group')];
    for(const group of allGroups){
      if(showDetailedLabels&&(!selectedProvince||group.dataset.sido===selectedProvince))continue;
      const text=group.querySelector('text');text.classList.remove('is-visible');text.style.display='none';
    }
    const marginX=mapView.width*.08,marginY=mapView.height*.08;
    const groups=showDetailedLabels?allGroups.filter(group=>{
      const inSelectedProvince=!selectedProvince||group.dataset.sido===selectedProvince;
      const x=Number(group.dataset.centerX),y=Number(group.dataset.centerY);
      return inSelectedProvince&&x>=mapView.x-marginX&&x<=mapView.x+mapView.width+marginX&&y>=mapView.y-marginY&&y<=mapView.y+mapView.height+marginY;
    }):[];if(!groups.length)return;
    const fontPixels=11.2+Math.min(3.2,(zoom-1)*2.8),fontSize=fontPixels/scale;
    const bounds={left:mapView.x+3,top:mapView.y+3,right:mapView.x+mapView.width-3,bottom:mapView.y+mapView.height-3};
    const measured=groups.map(group=>{
      const id=group.dataset.labelId,region=getRegion(id),geometry=geometryForRegion(region),text=group.querySelector('text');
      text.style.fontSize=`${fontSize}px`;
      text.style.display='block';
      const textBounds=text.getBBox(),measuredWidth=text.getComputedTextLength(),width=Number.isFinite(measuredWidth)&&measuredWidth>0?measuredWidth:textBounds.width;
      const box={x:-width/2,y:-textBounds.height/2,width,height:textBounds.height},padding=Math.max(.22/scale,fontSize*.03);
      text.style.removeProperty('display');
      return{group,id,region,geometry,text,box,padding,area:Number(group.dataset.area)};
    }).filter(item=>item.geometry.ring&&item.geometry.clearance>0).sort((a,b)=>a.area-b.area);
    for(const item of measured){item.text.classList.remove('is-visible');item.text.style.removeProperty('display');}
    const candidates=[];
    for(const item of measured){
      const anchor=item.geometry.anchor;
      const left=anchor.x+item.box.x-item.padding,top=anchor.y+item.box.y-item.padding;
      const right=left+item.box.width+item.padding*2,bottom=top+item.box.height+item.padding*2;
      if(left<bounds.left||top<bounds.top||right>bounds.right||bottom>bounds.bottom)continue;
      const selected={x:anchor.x,y:anchor.y,left,top,right,bottom};
      item.group.setAttribute('transform',`translate(${selected.x.toFixed(1)} ${selected.y.toFixed(1)})`);
      candidates.push({...item,...selected});
    }
    const placed=[];
    for(const candidate of candidates){
      const gap=0;
      if(placed.some(other=>candidate.left<other.right+gap&&candidate.right>other.left-gap&&candidate.top<other.bottom+gap&&candidate.bottom>other.top-gap))continue;
      candidate.text.classList.add('is-visible');
      candidate.text.style.display='block';
      candidate.text.style.fill='#fff6e5';
      candidate.text.style.stroke='#171a16';
      candidate.text.style.strokeWidth='.7px';
      candidate.text.style.visibility='visible';
      candidate.text.style.opacity='1';
      placed.push(candidate);
    }
    svg.setAttribute('aria-label',`${selectedProvince} 시군 지도. 지역을 선택해 상세 페이지로 이동할 수 있습니다. 현재 표시된 행정구역명 ${placed.length}개.`);
  }
  function zoomToProvince(name){
    const province=provinceLabels.find(item=>item.name===name);
    if(!province)return;
    selected='';
    selectedProvince=name;
    const aspect=viewBox.width/viewBox.height;
    // Fit the selected province from its actual administrative polygons. The
    // Gyeongsangbuk-do island group is kept out of the mainland zoom bounds so
    // selecting the province never frames only Ulleungdo/Dokdo.
    const provinceRegions=regions.filter(region => provinceForRegion(region) === name && region.name !== '울릉군');
    const rings=provinceRegions.flatMap(region=>parseRegionRings(region.paths));
    const bounds=rings.length
      ? rings.reduce((result,ring)=>{const box=ringBounds(ring);return{left:Math.min(result.left,box.left),right:Math.max(result.right,box.right),top:Math.min(result.top,box.top),bottom:Math.max(result.bottom,box.bottom)};},{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity})
      :{left:province.minX,right:province.maxX,top:province.minY,bottom:province.maxY};
    const width=Math.max((bounds.right-bounds.left)*1.16,(bounds.bottom-bounds.top)*aspect*1.16);
    const height=width/aspect;
    zoom=Math.max(1,Math.min(32,viewBox.width/width));
    mapView.width=viewBox.width/zoom;mapView.height=viewBox.height/zoom;
    mapView.x=(bounds.left+bounds.right-mapView.width)/2;
    mapView.y=(bounds.top+bounds.bottom-mapView.height)/2;
    constrainMapView();
    const scrollTop=map.scrollTop;
    render();map.scrollTop=scrollTop;
  }
  function zoomToRegion(region){
    const geometry=geometryForRegion(region);
    if(!geometry.ring)return;
    const bounds=ringBounds(geometry.ring),aspect=viewBox.width/viewBox.height,margin=2.2;
    const width=Math.max((bounds.right-bounds.left)*margin,(bounds.bottom-bounds.top)*aspect*margin);
    zoom=Math.max(2.4,Math.min(32,viewBox.width/width));
    mapView.width=viewBox.width/zoom;mapView.height=viewBox.height/zoom;
    mapView.x=Math.max(viewBox.x,Math.min(viewBox.x+viewBox.width-mapView.width,geometry.anchor.x-mapView.width/2));
    mapView.y=Math.max(viewBox.y,Math.min(viewBox.y+viewBox.height-mapView.height,geometry.anchor.y-mapView.height/2));
  }
  function showCountryMap(){
    allRecordsView=false;selected='';selectedProvince='';delete map.dataset.selectedProvince;zoom=1;mapView={...viewBox};
    const scrollTop=map.scrollTop;
    render();map.scrollTop=scrollTop;
  }
  function mapPage(isLoading=false){
    const selectedRegion=selected?getRegion(selected):null;
    const hasSelection=Boolean(selectedRegion||selectedProvince);
    const detail=selectedRegion?regionPage(selectedRegion,recordsFor(selectedRegion.id),true):selectedProvince?provincePage(selectedProvince):'';
    const hints=['map-zoom-hint','map-visit-hint'].map((className,index)=>
      `<div class="${className}" data-i18n="off">${Object.entries(mapHeadingHints).map(([language,messages])=>
        `<p lang="${language}">${esc(messages[index])}</p>`
      ).join('')}</div>`
    ).join('');
    const mapContent=isLoading
      ? '<span class="map-loading-status" role="status">지도를 불러오는 중이에요.</span>'
      : svgMap();
    return `<div class="travel-view map-page-view"><div class="map-panel ${hasSelection?'has-selected-region':''}"><header class="map-page-heading"><h1>지역 선택</h1>${hints}</header><div class="korea-map real-map">${mapContent}</div><div class="map-region-expansion ${hasSelection?'is-open':''}"><div class="map-region-expansion-inner">${detail}</div></div></div></div>`;
  }
  function showSelectedRegion(region){
    allRecordsView=false;selected=region.id;page='map';zoomToRegion(region);render();
  }
  function selectProvince(provinceName){
    if (!provinceLabels.some(province => province.name === provinceName)) return;
    if(!selectedProvince&&!selected){
      const height=map.querySelector('.korea-map')?.offsetHeight;
      if(height>0)map.style.setProperty('--selected-map-height',`${height}px`);
    }
    allRecordsView=false;selected='';selectedProvince=provinceName;map.dataset.selectedProvince=provinceName;
    zoomToProvince(provinceName);
  }
  function selectRegion(region){
    if (region) selectProvince(region.sido);
  }
  function representativeFoodCard(food,index){
    const details=typeof food==='string'?{name:food}:food||{};
    const language=document.documentElement.lang||'ko';
    const nameKo=details.nameKo||details.name||'';
    const nameEn=details.nameEn||details.name||nameKo;
    const chineseName=regionalFoodNamesZh[nameKo]?.[language==='zh-TW'?1:0];
    // The API only supplies Korean and English fields. For other locales, use
    // the English name as translation source so a failed short-name translation
    // never leaves a Korean dish name in the selected-language UI.
    const japaneseName=regionalFoodNamesJa[nameKo];
    const name=language==='ko'?nameKo:language==='en'?nameEn:language==='ja'?(japaneseName||nameEn||nameKo):chineseName||nameEn||nameKo;
    const photoSources=[details.image,...(details.photos||[]),details.photo,details.imageFallback].map(imageUrl).filter(Boolean);
    const uniquePhotoSources=[...new Set(photoSources)];
    const imageSource=uniquePhotoSources[0]||'';
    const fallbackSources=uniquePhotoSources.slice(1).join('\n');
    const localizedNameAttrs=`data-map-food-name data-ko="${esc(nameKo)}" data-en="${esc(nameEn)}" data-ja="${esc(japaneseName||'')}" data-zh-cn="${esc(regionalFoodNamesZh[nameKo]?.[0]||'')}" data-zh-tw="${esc(regionalFoodNamesZh[nameKo]?.[1]||'')}"`;
    const image=imageSource?`<img src="${esc(imageSource)}" data-fallback-srcs="${esc(fallbackSources)}" alt="${esc(name)} ${mapUiText('음식 사진',language)}">`:`<span class="region-food-photo-empty" ${localizedNameAttrs}>${esc(name)}</span>`;
    return `<button class="region-food-card" type="button" data-action="representative-food" data-food-index="${index}" aria-label="${esc(name)} ${mapUiText('음식 상세 보기',language)}"><span class="region-food-photo">${image}</span><span class="region-food-copy"><b data-map-food-name data-ko="${esc(nameKo)}" data-en="${esc(nameEn)}" data-ja="${esc(japaneseName||'')}" data-zh-cn="${esc(regionalFoodNamesZh[nameKo]?.[0]||'')}" data-zh-tw="${esc(regionalFoodNamesZh[nameKo]?.[1]||'')}">${esc(name)}</b></span></button>`;
  }
  function renderRepresentativeFoods(sido) {
    const language=document.documentElement.lang||'ko';
    if (regionFoodStatus === 'loading') return `<p class="empty-note">${mapUiText('지역 대표 음식을 불러오는 중이에요.',language)}</p>`;
    if (regionFoodStatus === 'error') {
      return `<p class="empty-note">${mapUiText('지역 대표 음식을 불러오지 못했어요.',language)}</p><button class="button button-outline" type="button" data-action="retry-region-foods">${mapUiText('다시 시도',language)}</button>`;
    }
    return representativeFoodsFor(sido).map(representativeFoodCard).join('')
      || `<p class="empty-note">${mapUiText('지역 대표 음식 정보를 준비 중이에요.',language)}</p>`;
  }

  function regionRecordActionsMarkup(rows,latest){
    const language=document.documentElement.lang||'ko';
    const status=loggedIn()?(latest?`<p>${mapUiText('최근 방문',language)} · ${esc(formatDate(latest.date))}</p>`:`<p class="empty-note">${mapUiText('아직 방문 기록이 없어요.',language)}</p>`):`<p class="empty-note">${mapUiText('로그인 후 나의 방문 기록을 확인할 수 있어요.',language)}</p>`;
    const historyLink=`<button type="button" class="map-record-text-action" data-action="list">${mapUiText('기록 확인하기',language)} (${rows.length})</button>`;
    const writeLink=`<button type="button" class="map-record-text-action record-write-link" data-action="new">${mapUiText('기록 작성하기',language)}</button>`;
    return `<div class="region-record-actions">${status}${historyLink}${writeLink}</div>`;
  }
  function mapRecordCount(count,language){
    const number=new Intl.NumberFormat(language).format(count);
    const unit={ko:'개',en:count===1?'record':'records',ja:'件','zh-CN':'条','zh-TW':'筆',vi:'bản ghi',th:'รายการ',id:'catatan'}[language]||'개';
    return `${number}${['ko','ja','zh-CN','zh-TW'].includes(language)?'':' '}${unit}`;
  }
  function provincePage(name){
    const language=document.documentElement.lang||'ko';
    const displayName=provinceMapLabelName(name,language);
    const rows=recordsForProvince(name);
    const latest=rows[0];
    const foodButtons=renderRepresentativeFoods(name);
    return `<div id="selectedRegionInfo" class="travel-view region-detail-view region-inline-view"><div class="region-detail-card"><header class="region-hero"><span class="map-kicker">${mapUiText('선택한 지역',language)}</span><h1>${esc(displayName)}</h1></header><section class="region-foods"><h2>${mapUiText('지역 대표 음식',language)}</h2><div class="region-food-list">${foodButtons}</div></section><section class="my-records"><div class="section-row"><div><div class="heading-help-row"><h2>${mapUiText('나의 방문 기록',language)}</h2><button class="heading-help-trigger" type="button" aria-label="${esc(mapUiText('방문 기록 안내',language))}" aria-describedby="regionMemoryHelp">?</button><span class="heading-help-tooltip" id="regionMemoryHelp" role="tooltip">${esc(mapUiText('기록을 하시면 지도에 도명이 사라지면서',language))}<br>${esc(mapUiText('마커가 생깁니다',language))}<br>${esc(mapUiText('마커 기록은 최신순으로 표시됩니다.',language))}</span></div></div><b>${esc(mapRecordCount(rows.length,language))}</b></div>${regionRecordActionsMarkup(rows,latest)}</section></div></div>`;
  }
  function regionPage(region,rows,inline=false){
    const language=document.documentElement.lang||'ko';
    const latest=rows[0];
    const name = provinceLabels.some(province => province.name === region.sido && !province.major)
      ? provinceMapLabelName(region.sido, language) : displayRegionName(region);
    const foodButtons=renderRepresentativeFoods(region.sido);
    const wrapper=inline?`id="selectedRegionInfo" class="travel-view region-detail-view region-inline-view"`:'class="travel-view region-detail-view"';
    return `<div ${wrapper}><div class="region-detail-card"><header class="region-hero"><span class="map-kicker">선택한 지역</span><h1>${esc(name)}</h1><p class="region-english">${esc(displayRegionEnglish(region))}</p><p>${esc(region.sido)}</p></header><section class="region-foods"><h2>지역 대표 음식</h2><div class="region-food-list">${foodButtons}</div></section><section class="my-records"><div class="section-row"><div><div class="heading-help-row"><h2>나의 방문 기록</h2><button class="heading-help-trigger" type="button" aria-label="방문 기록 안내" aria-describedby="regionMemoryHelp">?</button><span class="heading-help-tooltip" id="regionMemoryHelp" role="tooltip">${esc(mapUiText('기록을 하시면 지도에 도명이 사라지면서\n마커가 생깁니다',language))}<br>${esc(mapUiText('마커 기록은 최신순으로 표시됩니다.',language))}</span></div></div><b>${rows.length}개</b></div>${regionRecordActionsMarkup(rows,latest)}</section></div></div>`;
  }
  function photoPickerMarkup(language){
    const count=retainedSavedPhotos.length+pendingPhotoFiles.length, hasPhotos=count>0, canAddPhotos=count<maxTravelPhotos;
    return `<label class="map-photo-picker" for="travelPhotoInput"><input id="travelPhotoInput" class="map-photo-input" name="photos" type="file" accept="image/*" multiple aria-label="${esc(mapUiText('음식 사진 업로드',language))}" ${canAddPhotos?'':'disabled'}><div class="existing-photos travel-photo-preview${hasPhotos?' has-photos':''}" id="travelPhotoPreview">${photoPreviewsMarkup()}${canAddPhotos?photoAddTileMarkup():''}</div></label>`;
  }
  function photoAddTileMarkup(){
    return `<span class="map-photo-picker-button" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3.5" width="14" height="14" rx="1.8"/><circle cx="11.3" cy="7.8" r="1.1"/><path d="m8.5 15 3.1-3.5 2.2 2 2.7-3 3 4.5M4.5 7.5v11a2 2 0 0 0 2 2h11"/></svg></span>`;
  }
  function formPage(region){
    const old=editing?recordById(editing):null;
    const currentProvince=old?provinceForRecord(old):selectedProvince||provinceForRegion(region);
    const language=document.documentElement.lang||'ko';
    const provinceOptions = provinceLabels;
    const selectedDate=old?.date||new Date().toISOString().slice(0,10);
    const markerHelp=`<button class="heading-help-trigger" type="button" aria-label="${esc(mapUiText('방문 기록 안내',language))}" aria-describedby="travelRecordMarkerHelp">?</button><span class="heading-help-tooltip" id="travelRecordMarkerHelp" role="tooltip">${esc(mapUiText('대표 음식을 먹었다면 금색',language))}<br>${esc(mapUiText('사진을 넣으면 사진 마커',language))}<br>${esc(mapUiText('사진이 없으면 기본 마커',language))}</span>`;
    calendarCursor=localDate(selectedDate);
    return `<div class="travel-view travel-record-form-view"><section class="travel-record-form-card hanji-card"><header class="map-heading"><button class="text-back" data-action="cancel-form">← 취소</button><div class="heading-help-row travel-record-title-row"><h1 class="page-title">방문 기록 ${old?'수정':'작성'}</h1>${markerHelp}</div></header><form id="travelForm" class="travel-form" novalidate><label class="map-province-field">방문 도<span class="map-province-select"><input type="hidden" name="provinceName" value="${esc(currentProvince)}"><button type="button" class="map-province-select-trigger" data-action="province-select-toggle" aria-expanded="false" aria-controls="travelProvinceOptions"><span>${esc(provinceOptionName(currentProvince,language))}</span><span class="map-province-select-chevron" aria-hidden="true">⌄</span></button><span class="map-province-options" id="travelProvinceOptions" role="listbox" aria-label="방문 도 선택" hidden>${provinceOptions.map(item=>`<button type="button" role="option" class="map-province-option" data-action="province-select-option" data-province="${esc(item.name)}" aria-selected="${item.name===currentProvince?'true':'false'}">${esc(provinceOptionName(item.name,language))}</button>`).join('')}</span></span></label><label class="map-date-label">방문 날짜<div class="map-date-control"><input class="map-date-input" name="date" type="text" value="${selectedDate}" readonly required aria-label="방문 날짜" aria-haspopup="dialog" aria-controls="mapDateCalendar" data-action="date-toggle"><button type="button" class="map-date-trigger" data-action="date-toggle" aria-label="달력 열기" aria-expanded="false" aria-controls="mapDateCalendar"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="16" rx="2"/><path d="M7.5 3.5v4M16.5 3.5v4M3.5 9.5h17"/></svg></button><div class="map-date-calendar" id="mapDateCalendar" role="dialog" aria-label="방문 날짜 선택" hidden>${dateCalendarMarkup(selectedDate)}</div></div></label><div class="map-photo-upload-heading heading-help-row"><span class="map-photo-upload-label">음식 사진 업로드</span><button class="heading-help-trigger" type="button" aria-label="${esc(mapUiText('사진 업로드 안내',language))}" aria-describedby="travelPhotoHelp">?</button><span class="heading-help-tooltip" id="travelPhotoHelp" role="tooltip">${esc(photoLimitText(photoLimitHelp,language))}</span></div>${photoPickerMarkup(language)}<p class="photo-upload-status form-hint" id="travelPhotoStatus" role="status" aria-live="polite"></p><label>기록 제목<input name="title" maxlength="60" placeholder="오늘의 음식 여행" value="${esc(old?.title||'')}" required></label><label>방문 메모<textarea name="memo" rows="4" placeholder="그날의 음식과 기억을 적어 주세요.">${esc(old?.memo||'')}</textarea></label><fieldset><legend>지역 대표 음식을 드셨나요?</legend>${[['yes','예, 먹었어요'],['no','아니요, 다른 음식을 먹었어요']].map(([value,label])=>`<label class="radio-line"><input type="radio" name="ateSignature" value="${value}" required ${old?.ateSignature===value?'checked':''}>${label}</label>`).join('')}</fieldset><button class="button button-red full-button map-record-text-action" type="submit">기록 저장하기</button></form></section></div>`;
  }
  function listPage(){
    const language=document.documentElement.lang||'ko';
    const allRows=records().sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.savedAt||'').localeCompare(String(a.savedAt||'')));
    const rows=recordProvinceFilter?allRows.filter(row=>provinceForRecord(row)===recordProvinceFilter):allRows;
    const pageSize=recordPageSize,pageCount=Math.max(1,Math.ceil(rows.length/pageSize));
    recordListCurrentPage=Math.min(Math.max(recordListCurrentPage,1),pageCount);
    const pageRows=rows.slice((recordListCurrentPage-1)*pageSize,recordListCurrentPage*pageSize);
    const provinceOptions = provinceLabels;
    const name=displayProvinceName(selectedProvince||'경기도');
    const backButton=allRecordsView?'<button class="text-back" data-action="back">← 지도</button>':`<button class="text-back" data-action="back-region">← ${esc(name)}</button>`;
    const filterLabel=mapUiText('지역 선택',language);
    const filterOptions=[{value:'',label:mapUiText('전체',language)},...provinceOptions.map(item=>({
      value:item.name,label:provinceOptionName(item.name,language),
    }))];
    const currentFilter=filterOptions.find(option=>option.value===recordProvinceFilter) || filterOptions[0];
    const recordFilter=`<div class="record-province-filter" data-i18n="off">
      <button type="button" id="recordProvinceFilter" data-action="record-filter-toggle" aria-label="${esc(filterLabel)}: ${esc(currentFilter.label)}" aria-haspopup="listbox" aria-expanded="false" aria-controls="recordProvinceOptions">
        <span>${esc(currentFilter.label)}</span><span aria-hidden="true">⌄</span>
      </button>
      <div id="recordProvinceOptions" role="listbox" aria-label="${esc(filterLabel)}" hidden>
        ${filterOptions.map(option=>`<button type="button" role="option" tabindex="-1" data-action="record-filter-option" data-province="${esc(option.value)}" aria-selected="${option.value===recordProvinceFilter}">${esc(option.label)}</button>`).join('')}
      </div>
    </div>`;
    const selectControls=selectionMode
      ? `<div class="record-selection-actions"><button type="button" data-action="select-all">${esc(mapUiText(rows.length&&rows.every(row=>selectedRecordIds.has(String(row.id)))?'선택 해제':'전체 선택',language))}</button><button type="button" class="is-danger" data-action="delete-selected" ${selectedRecordIds.size?'':'disabled'}>${esc(mapUiText('선택 삭제',language))}${selectedRecordIds.size?` (${selectedRecordIds.size})`:''}</button><button type="button" data-action="cancel-selection">${esc(mapUiText('취소',language))}</button></div>`
      : `<button class="record-selection-toggle" type="button" data-action="toggle-selection">${esc(mapUiText('선택',language))}</button>`;
    const recordCards=pageRows.map(row=>{
      const id=String(row.id),isSelected=selectedRecordIds.has(id),photo=latestPhoto(row);
      return `<div class="map-record-row${isSelected?' is-selected':''}"><button type="button" class="record-card${selectionMode?' is-selectable':''}" data-action="record" data-id="${esc(id)}" ${selectionMode?`aria-pressed="${isSelected}"`:''}><span class="record-card-thumb">${selectionMode?`<span class="record-select-indicator" aria-hidden="true">${isSelected?'✓':''}</span>`:''}${photo?`<img src="${photo}" alt="방문 음식 사진">`:'<span class="record-placeholder">사진이 없어요</span>'}</span><span><b data-i18n="off">${esc(row.title)}</b><small><span>${esc(mapUiText(displayProvinceName(provinceForRecord(row)),language))}</span><span>${esc(formatDate(row.date))}</span></small></span><i>${selectionMode?'':'›'}</i></button></div>`;
    }).join('');
    return `<div class="travel-view travel-record-list-view"><section class="travel-record-list-card hanji-card"><header class="map-heading">${backButton}<div class="record-list-heading-row"><h1 class="page-title">나의 방문 기록</h1>${recordFilter}</div><div class="record-count-row"><p class="record-count">${rows.length}개 · 최신순</p>${rows.length?selectControls:''}</div></header>${selectionMode?`<p class="record-selection-hint">${esc(mapUiText('삭제할 방문 기록을 선택해 주세요.',language))}</p>`:''}<div class="travel-record-list-items">${rows.length?recordCards:`<div class="empty-state"><b>기록이 없어요</b><p>음식 여행의 순간을 기록해 보세요.</p></div>`}</div>${pageCount>1?`<nav class="travel-record-pagination" aria-label="저장 기록 페이지"><button class="page-turn-arrow" type="button" data-action="record-page" data-page="${recordListCurrentPage-1}" aria-label="${esc(mapUiText('이전 페이지',language))}" ${recordListCurrentPage<=1?'disabled':''}><span aria-hidden="true">‹</span></button><span aria-current="page">${recordListCurrentPage} / ${pageCount}</span><button class="page-turn-arrow" type="button" data-action="record-page" data-page="${recordListCurrentPage+1}" aria-label="${esc(mapUiText('다음 페이지',language))}" ${recordListCurrentPage>=pageCount?'disabled':''}><span aria-hidden="true">›</span></button></nav>`:''}<button class="button button-red full-button" data-action="new">${esc(mapUiText('기록 작성하기',language))}</button></section></div>`;
  }
  function recordPage(region,row){
    const provinceName=provinceForRecord(row)||provinceForRegion(region);
    const displayName=displayProvinceName(provinceName);
    if(!row){page='list';return listPage(provinceName,recordsForProvince(provinceName));}
    const photoCount=(row.photos||[]).length;
    const galleryLayout=photoCount===1?'is-single-photo':photoCount>1?'is-multiple-photos':'';
    return `<div class="travel-view travel-memory-page"><article class="travel-memory-detail hanji-card"><header class="map-heading travel-memory-heading"><div class="record-toolbar"><button class="text-back" data-action="list">← 기록 목록</button><span><button data-action="edit" data-id="${esc(row.id)}">수정</button></span></div><span class="map-kicker">음식 여행 기록</span><h1 class="page-title" data-i18n="off">${esc(row.title)}</h1><p class="record-meta">${esc(displayName)} · ${esc(formatDate(row.date))}</p></header><div class="record-gallery ${galleryLayout}">${(row.photos||[]).map(src=>`<img src="${src}" alt="방문 음식 사진">`).join('')}</div><section class="food-copy travel-memory-facts"><article class="travel-memory-fact"><h2>지역 대표 음식 섭취 여부</h2><p>${row.ateSignature==='yes'?'예, 먹었어요':'아니요, 다른 음식을 먹었어요'}</p></article><article class="travel-memory-fact"><h2>방문 메모</h2><p ${row.memo?'data-i18n="off"':''}>${esc(row.memo)||'작성한 메모가 없습니다.'}</p></article></section></article></div>`;
  }
  function photoPreviewsMarkup(){
    photoPreviewUrls.forEach(url=>URL.revokeObjectURL(url));
    photoPreviewUrls=[];
    const language=document.documentElement.lang||'ko';
    const saved=retainedSavedPhotos.map((src,index)=>{
      const selected=markerPhotoSelection===src||(!markerPhotoSelection&&index===0);
      return `<figure class="photo-preview-item${selected?' is-marker-photo':''}"><img src="${esc(src)}" alt="저장된 음식 사진"><button type="button" class="photo-marker-choice" data-action="select-marker-photo" data-kind="saved" data-index="${index}" aria-pressed="${selected}">${mapUiText(selected?'지도 마커 사진':'마커 사진으로 선택',language)}</button><button type="button" class="photo-preview-remove" data-action="remove-photo" data-kind="saved" data-index="${index}" aria-label="사진 삭제">×</button></figure>`;
    });
    const pending=pendingPhotoFiles.map((file,index)=>{
      const url=URL.createObjectURL(file);photoPreviewUrls.push(url);
      const selected=markerPhotoSelection===file||(!markerPhotoSelection&&!retainedSavedPhotos.length&&index===0);
      return `<figure class="photo-preview-item${selected?' is-marker-photo':''}"><img src="${url}" alt="선택한 음식 사진 미리보기"><button type="button" class="photo-marker-choice" data-action="select-marker-photo" data-kind="pending" data-index="${index}" aria-pressed="${selected}">${mapUiText(selected?'지도 마커 사진':'마커 사진으로 선택',language)}</button><button type="button" class="photo-preview-remove" data-action="remove-photo" data-kind="pending" data-index="${index}" aria-label="사진 삭제">×</button></figure>`;
    });
    return [...saved,...pending].join('');
  }
  function refreshPhotoPreviews(){
    const input=map.querySelector('#travelPhotoInput');
    const preview=map.querySelector('#travelPhotoPreview');
    if(!input||!preview)return;
    const count=retainedSavedPhotos.length+pendingPhotoFiles.length;
    const canAddPhotos=count<maxTravelPhotos;
    preview.innerHTML=`${photoPreviewsMarkup()}${canAddPhotos?photoAddTileMarkup():''}`;
    preview.classList.toggle('has-photos',count>0);
    input.disabled=!canAddPhotos;
  }
  function setBasicMarker(marker){
    const province=marker.dataset.province||'';
    const language=document.documentElement.lang||'ko';
    marker.classList.remove('map-photo-marker');
    marker.classList.add('map-record-marker','is-saved');
    marker.removeAttribute('data-photo-candidates');
    marker.removeAttribute('data-photo-index');
    marker.innerHTML=`<path class="marker-pin" d="M0 0C-4-10-31-34-31-51A31 31 0 1 1 31-51C31-34 4-10 0 0Z"/><circle class="marker-center" cx="0" cy="-53" r="25"/><title>${esc(displayProvinceName(province))} ${mapUiText('기본 마커',language)}</title>`;
  }
  function tryMapMarkerPhoto(marker,index){
    let photos=[];
    try{photos=JSON.parse(marker.dataset.photoCandidates||'[]');}catch{/* 손상된 사진 목록은 기본 마커로 전환합니다. */}
    const image=marker.querySelector('.map-photo');
    if(!image)return;
    if(index>=photos.length){setBasicMarker(marker);scheduleMapLabels();return;}
    marker.dataset.photoIndex=String(index);
    image.addEventListener('error',()=>tryMapMarkerPhoto(marker,index+1),{once:true});
    image.setAttribute('href',photos[index]);
  }
  function wireMapMarkerPhotos(){
    map.querySelectorAll('.map-photo-marker[data-photo-candidates]').forEach(marker=>tryMapMarkerPhoto(marker,0));
  }
  function refreshDateCalendar(){
    const calendar=map.querySelector('#mapDateCalendar'),field=map.querySelector('#travelForm [name="date"]');
    if(calendar&&field)calendar.innerHTML=dateCalendarMarkup(field.value);
  }
  function render(){
    cancelLabelLayout();
    if(page!=='form'&&photoPreviewUrls.length){photoPreviewUrls.forEach(url=>URL.revokeObjectURL(url));photoPreviewUrls=[];}
    if(!regions.length){
      map.innerHTML=page==='map'?mapPage(true):'<div class="travel-view"><p role="status">지도를 불러오는 중이에요.</p></div>';
      return;
    }
    if (regionFoodStatus === 'idle' && (page === 'region' || (page === 'map' && (selected || selectedProvince)))) {
      loadRegionFoods();
    }
    const region=selected?getRegion(selected):regionForProvince(selectedProvince), provinceName=selectedProvince||provinceForRegion(region), rows=recordsForProvince(provinceName);
    map.innerHTML=page==='map'?mapPage():page==='region'?regionPage(region,rows,true):page==='form'?formPage(region):page==='list'?listPage(provinceName,rows):page==='record'?recordPage(region,recordById(editing)):mapPage();
    if(page==='map'){
      wireMapMarkerPhotos();
      layoutMapPhotoMarkers();
      scheduleMapLabels();
    }
  }
  function showLoginPrompt(resumePage){
    map.querySelector('.login-gate')?.remove();
    const language=document.documentElement.lang||'ko';
    const gate=document.createElement('dialog');gate.className='login-confirm-dialog login-gate';
    gate.setAttribute('aria-labelledby', 'mapLoginTitle');
    gate.innerHTML=`<section><h2 id="mapLoginTitle">${esc(mapUiText('로그인하시겠습니까?',language))}</h2><div class="login-confirm-actions"><button type="button" class="login-confirm-no" data-gate="cancel">${esc(mapUiText('아니요',language))}</button><button type="button" class="login-confirm-yes" data-gate="login">${esc(mapUiText('예',language))}</button></div></section>`;
    map.append(gate);
    gate.showModal();
    gate.addEventListener('close', () => gate.remove(), {once:true});
    gate.addEventListener('click',event=>{
      if(event.target===gate||event.target.closest('[data-gate="cancel"]'))gate.close();
      else if(event.target.closest('[data-gate="login"]')){
        sessionStorage.setItem('kfoodMapReturnState',JSON.stringify({page:resumePage,selected,selectedProvince,editing,allRecordsView}));
        sessionStorage.setItem('kfoodMapReturn','true');
        gate.close();
        onLogin?.();
      }
    });
  }
  function showBulkDeletePrompt(){
    const ids=new Set([...selectedRecordIds].map(String));
    if(!ids.size)return;
    map.querySelector('.map-delete-dialog')?.remove();
    const dialog=document.createElement('dialog');
    dialog.className='map-delete-dialog';
    dialog.setAttribute('aria-labelledby','mapDeletePrompt');
    const language=document.documentElement.lang||'ko';
    dialog.classList.add('map-bulk-delete-dialog');
    dialog.innerHTML=`<section class="map-bulk-delete-card"><h2 id="mapDeletePrompt">${esc(mapUiText('선택한 방문 기록을 삭제할까요?',language))}</h2><div class="map-bulk-delete-actions"><button type="button" data-delete-action="cancel">${esc(mapUiText('취소',language))}</button><button type="button" class="button button-red" data-delete-action="confirm">${esc(mapUiText('삭제',language))}</button></div></section>`;
    map.append(dialog);dialog.showModal();
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    dialog.addEventListener('click',event=>{
      const action=event.target.closest('[data-delete-action]')?.dataset.deleteAction;
      if(action==='cancel'||event.target===dialog){dialog.close();dialog.remove();return;}
      if(action!=='confirm')return;
      if (!saveRecords(allRecords().filter(item=>!ids.has(String(item.id))))) return;
      ids.forEach(id=>selectedRecordIds.delete(id));selectionMode=false;editing=null;
      const remaining=records().filter(row=>!recordProvinceFilter||provinceForRecord(row)===recordProvinceFilter);
      recordListCurrentPage=Math.min(recordListCurrentPage,Math.max(1,Math.ceil(remaining.length/recordPageSize)));
      page='list';dialog.close();dialog.remove();render();map.scrollTop=0;
    });
  }
  function shrink(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const img=new Image();img.onerror=reject;img.onload=()=>{const scale=Math.min(1,1200/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.78));};img.src=reader.result;};reader.readAsDataURL(file);});}

  map.addEventListener('error', event => {
    if (!event.target.matches('.region-food-photo img')) return;
    const fallbacks = (event.target.dataset.fallbackSrcs || '').split('\n').filter(Boolean);
    const fallback = fallbacks.shift();
    if (fallback) {
      event.target.dataset.fallbackSrcs = fallbacks.join('\n');
      event.target.src = fallback;
      return;
    }
    const placeholder = document.createElement('span');
    placeholder.className = 'region-food-photo-empty';
    const name = event.target.closest('.region-food-card')?.querySelector('[data-map-food-name]');
    if (name) {
      for (const attribute of name.attributes) {
        if (attribute.name.startsWith('data-map-food-name') || ['data-ko', 'data-en', 'data-ja', 'data-zh-cn', 'data-zh-tw'].includes(attribute.name)) {
          placeholder.setAttribute(attribute.name, attribute.value);
        }
      }
      placeholder.textContent = name.textContent;
    } else {
      placeholder.textContent = '';
    }
    event.target.replaceWith(placeholder);
  }, { capture: true, signal: listenerController.signal });

  window.addEventListener('kfood:show-map-records',()=>{
    allRecordsView=true;recordProvinceFilter='';recordListCurrentPage=1;page='list';selected='';selectedProvince='';editing=null;render();map.scrollTop=0;
  },{signal:listenerController.signal});
  map.addEventListener('change',event=>{
    if(event.target.matches('#travelForm input[name="photos"]')){
      const input=event.target,status=map.querySelector('#travelPhotoStatus');
      const files=Array.from(input.files||[]);
      const currentCount=retainedSavedPhotos.length+pendingPhotoFiles.length;
      const remaining=Math.max(0,maxTravelPhotos-currentCount);
      pendingPhotoFiles.push(...files.slice(0,remaining));
      input.value='';
      refreshPhotoPreviews();
      if(status){status.classList.remove('is-error');status.textContent=files.length>remaining?photoLimitText(photoLimitReached,document.documentElement.lang||'ko'):'';}
    }
  },{signal:listenerController.signal});
  const closeProvinceDropdown=(restoreFocus=false)=>{
    const menu=map.querySelector('#travelProvinceOptions'),trigger=map.querySelector('.map-province-select-trigger');
    if(menu&&!menu.hidden){menu.hidden=true;trigger?.setAttribute('aria-expanded','false');if(restoreFocus)trigger?.focus({preventScroll:true});}
  };
  function closeRecordProvinceFilter(restoreFocus=false){
    const menu=map.querySelector('#recordProvinceOptions');
    if(!menu || menu.hidden)return;
    menu.hidden=true;
    const trigger=map.querySelector('#recordProvinceFilter');
    trigger?.setAttribute('aria-expanded','false');
    if(restoreFocus)trigger?.focus({preventScroll:true});
  }
  function fixedMapMenuOrigin(){
    const shell=map.closest('.app-shell');
    if(!shell || getComputedStyle(shell).contain!=='layout')return {left:0,top:0};
    const bounds=shell.getBoundingClientRect();
    return {left:bounds.left+shell.clientLeft,top:bounds.top+shell.clientTop};
  }
  function openRecordProvinceFilter(trigger){
    const menu=map.querySelector('#recordProvinceOptions');
    if(!menu)return;
    const anchor=trigger.getBoundingClientRect();
    const bounds=map.getBoundingClientRect();
    const viewport=window.visualViewport;
    const margin=6;
    const leftLimit=Math.max(bounds.left,viewport?.offsetLeft ?? 0)+margin;
    const rightLimit=Math.min(bounds.right,(viewport?.offsetLeft ?? 0)+(viewport?.width ?? window.innerWidth))-margin;
    const topLimit=Math.max(bounds.top,viewport?.offsetTop ?? 0)+margin;
    const bottomLimit=Math.min(bounds.bottom,(viewport?.offsetTop ?? 0)+(viewport?.height ?? window.innerHeight))-margin;
    const below=Math.max(0,bottomLimit-anchor.bottom-margin);
    const above=Math.max(0,anchor.top-topLimit-margin);
    if(rightLimit<=leftLimit || Math.max(above,below)<=0)return;
    const width=Math.min(Math.max(anchor.width,168),rightLimit-leftLimit);
    menu.style.width=`${width}px`;
    const origin=fixedMapMenuOrigin();
    menu.style.left=`${Math.max(leftLimit,Math.min(anchor.right-width,rightLimit-width))-origin.left}px`;
    menu.hidden=false;
    const desiredHeight=Math.min(320,menu.scrollHeight+2);
    const opensAbove=below<desiredHeight && above>below;
    const height=Math.min(desiredHeight,opensAbove?above:below);
    menu.style.maxHeight=`${height}px`;
    const top=opensAbove?Math.min(bottomLimit,anchor.top-margin)-height:Math.max(topLimit,anchor.bottom+margin);
    menu.style.top=`${top-origin.top}px`;
    trigger.setAttribute('aria-expanded','true');
    const selected=menu.querySelector('[aria-selected="true"]') || menu.firstElementChild;
    if(selected){
      menu.scrollTop=selected.offsetTop;
      selected.focus({preventScroll:true});
    }
  }
  const refreshRecordListLanguage=()=>{
    if(page==='list'){render();return;}
    if(page==='form'){
      refreshDateCalendar();closeProvinceDropdown();
      const language=document.documentElement.lang||'ko',field=map.querySelector('#travelForm [name="provinceName"]');
      const trigger=map.querySelector('.map-province-select-trigger > span:first-child');
      if(field&&trigger)trigger.textContent=provinceOptionName(field.value,language);
      map.querySelectorAll('.map-province-option').forEach(option=>{option.textContent=provinceOptionName(option.dataset.province,language);});
      map.querySelectorAll('.photo-marker-choice').forEach(option=>{
        const selected=option.getAttribute('aria-pressed')==='true';
        option.textContent=mapUiText(selected?'지도 마커 사진':'마커 사진으로 선택',language);
      });
    }
  };
  window.addEventListener('kfood-language-change',refreshRecordListLanguage,{signal:listenerController.signal});
  window.addEventListener('kfood-translations-ready',refreshRecordListLanguage,{signal:listenerController.signal});
  let recordListTouchStart=null;
  map.addEventListener('touchstart',event=>{
    if(page!=='list'||selectionMode||!event.target.closest('.travel-record-list-items')||event.touches.length!==1){recordListTouchStart=null;return;}
    const touch=event.touches[0];recordListTouchStart={x:touch.clientX,y:touch.clientY,at:Date.now()};
  },{passive:true,signal:listenerController.signal});
  map.addEventListener('touchend',event=>{
    if(!recordListTouchStart||selectionMode||event.changedTouches.length!==1){recordListTouchStart=null;return;}
    const touch=event.changedTouches[0],deltaX=touch.clientX-recordListTouchStart.x,deltaY=touch.clientY-recordListTouchStart.y;
    const elapsed=Math.max(1,Date.now()-recordListTouchStart.at);
    recordListTouchStart=null;
    const isVerticalSwipe=Math.abs(deltaY)>=65&&Math.abs(deltaY)>Math.abs(deltaX)*1.25&&elapsed<=650;
    const isHorizontalSwipe=Math.abs(deltaX)>=52&&Math.abs(deltaX)>Math.abs(deltaY)*1.25;
    if(!isVerticalSwipe&&!isHorizontalSwipe)return;
    const rows=records().filter(row=>!recordProvinceFilter||provinceForRecord(row)===recordProvinceFilter);
    const pageCount=Math.max(1,Math.ceil(rows.length/recordPageSize));
    const nextPage=recordListCurrentPage+(isVerticalSwipe?(deltaY<0?1:-1):(deltaX<0?1:-1));
    if(nextPage<1||nextPage>pageCount)return;
    recordListCurrentPage=nextPage;suppressMapClick=true;window.setTimeout(()=>{suppressMapClick=false;},450);render();map.scrollTop=0;
  },{passive:true,signal:listenerController.signal});
  map.addEventListener('click',async event=>{
    if(suppressRecordClick){event.preventDefault();event.stopImmediatePropagation();suppressRecordClick=false;return;}
    const button=event.target.closest('[data-action]');
    const provinceMenu=map.querySelector('#travelProvinceOptions');
    if(provinceMenu&&!provinceMenu.hidden&&!event.target.closest('.map-province-select'))closeProvinceDropdown();
    if(!button){
      const calendar=map.querySelector('#mapDateCalendar'),trigger=map.querySelector('.map-date-trigger');
      if(calendar&&!calendar.hidden&&!calendar.contains(event.target)){calendar.hidden=true;trigger?.setAttribute('aria-expanded','false');map.querySelector('.map-date-input')?.setAttribute('aria-expanded','false');}
      return;
    }
    const action=button.dataset.action;
    if(action==='record-filter-toggle'){
      if(map.querySelector('#recordProvinceOptions')?.hidden)openRecordProvinceFilter(button);
      else closeRecordProvinceFilter();
      return;
    }
    if(action==='record-filter-option'){
      if(recordProvinceFilter===button.dataset.province){closeRecordProvinceFilter(true);return;}
      recordProvinceFilter=button.dataset.province;
      recordListCurrentPage=1;
      selectionMode=false;
      selectedRecordIds.clear();
      render();
      map.querySelector('#recordProvinceFilter')?.focus({preventScroll:true});
      return;
    }
    if(action==='province-select-toggle'){
      const menu=map.querySelector('#travelProvinceOptions'),field=map.querySelector('#travelForm [name="provinceName"]');
      if(!menu)return;
      const open=menu.hidden;
      if(open){
        const calendar=map.querySelector('#mapDateCalendar');
        if(calendar)calendar.hidden=true;
        map.querySelector('.map-date-trigger')?.setAttribute('aria-expanded','false');
        map.querySelector('.map-date-input')?.setAttribute('aria-expanded','false');
      }
      menu.hidden=!open;button.setAttribute('aria-expanded',String(open));
      if(open){
        const rect=button.getBoundingClientRect(),shell=map.closest('.app-shell')?.getBoundingClientRect(),nav=document.querySelector('.bottom-nav')?.getBoundingClientRect();
        const topLimit=Math.max(8,shell?.top? shell.top+8:8),bottomLimit=Math.min(window.innerHeight-8,shell?.bottom?shell.bottom-8:window.innerHeight-8,nav?.top?nav.top-8:window.innerHeight-8);
        const leftLimit=Math.max(8,shell?.left?shell.left+8:8),rightLimit=Math.min(window.innerWidth-8,shell?.right?shell.right-8:window.innerWidth-8);
        const width=Math.max(120,Math.min(rect.width,rightLimit-leftLimit));
        const left=Math.max(leftLimit,Math.min(rect.left,rightLimit-width));
        const availableBelow=Math.max(0,bottomLimit-rect.bottom-6),availableAbove=Math.max(0,rect.top-topLimit-6);
        const opensAbove=availableBelow<180&&availableAbove>availableBelow;
        const available=opensAbove?availableAbove:availableBelow;
        const height=Math.max(72,Math.min(320,available));
        menu.classList.toggle('opens-above',opensAbove);
        const origin=fixedMapMenuOrigin();
        const top=opensAbove?Math.max(topLimit,rect.top-height-6):rect.bottom+6;
        menu.style.left=`${left-origin.left}px`;menu.style.width=`${width}px`;
        menu.style.top=`${top-origin.top}px`;
        menu.style.maxHeight=`${height}px`;
        const selected=Array.from(menu.querySelectorAll('.map-province-option')).find(option=>option.dataset.province===(field?.value||''));
        if(selected)menu.scrollTop=selected.offsetTop;
      }
      return;
    }
    if(action==='province-select-option'){
      const field=map.querySelector('#travelForm [name="provinceName"]'),label=map.querySelector('.map-province-select-trigger > span:first-child');
      if(field){field.value=button.dataset.province||'';field.dispatchEvent(new Event('change',{bubbles:true}));}
      if(label)label.textContent=button.textContent.trim();
      map.querySelectorAll('.map-province-option').forEach(option=>option.setAttribute('aria-selected',String(option===button)));
      closeProvinceDropdown(true);return;
    }
    if(action==='record-page'){
      const rows=records().filter(row=>!recordProvinceFilter||provinceForRecord(row)===recordProvinceFilter);
      const pageCount=Math.max(1,Math.ceil(rows.length/recordPageSize)),nextPage=Number(button.dataset.page);
      if(Number.isInteger(nextPage)&&nextPage>=1&&nextPage<=pageCount){recordListCurrentPage=nextPage;render();map.scrollTop=0;}
      return;
    }
    if(action==='toggle-selection'){selectionMode=true;selectedRecordIds.clear();render();return;}
    if(action==='cancel-selection'){selectionMode=false;selectedRecordIds.clear();render();return;}
    if(action==='select-all'){
      const rows=records().filter(row=>!recordProvinceFilter||provinceForRecord(row)===recordProvinceFilter);
      const allSelected=rows.length>0&&rows.every(row=>selectedRecordIds.has(String(row.id)));
      if(allSelected)rows.forEach(row=>selectedRecordIds.delete(String(row.id)));
      else rows.forEach(row=>selectedRecordIds.add(String(row.id)));
      render();return;
    }
    if(action==='delete-selected'){showBulkDeletePrompt();return;}
    if(action==='date-toggle'){
      const calendar=map.querySelector('#mapDateCalendar'),trigger=map.querySelector('.map-date-trigger');
      if(calendar){
        const open=calendar.hidden;
        if(open)closeProvinceDropdown();
        calendar.hidden=!open;
        trigger?.setAttribute('aria-expanded',String(open));
        map.querySelector('.map-date-input')?.setAttribute('aria-expanded',String(open));
      }
      return;
    }
    if(action==='date-prev'||action==='date-next'){
      calendarCursor.setDate(1);calendarCursor.setMonth(calendarCursor.getMonth()+(action==='date-next'?1:-1));refreshDateCalendar();return;
    }
    if(action==='date-select'||action==='date-today'){
      const field=map.querySelector('#travelForm [name="date"]'),calendar=map.querySelector('#mapDateCalendar'),trigger=map.querySelector('.map-date-trigger');
      if(field)field.value=action==='date-today'?dateValue(new Date()):button.dataset.date;
      calendarCursor=localDate(field?.value);
      if(calendar)calendar.hidden=true;
      trigger?.setAttribute('aria-expanded','false');
      map.querySelector('.map-date-input')?.setAttribute('aria-expanded','false');
      if(field)field.focus({preventScroll:true});
      return;
    }
    if(action==='date-close'){
      const calendar=map.querySelector('#mapDateCalendar');if(calendar)calendar.hidden=true;
      map.querySelector('.map-date-trigger')?.setAttribute('aria-expanded','false');map.querySelector('.map-date-input')?.setAttribute('aria-expanded','false');return;
    }
    if(action==='retry'){openMap();return;}
    if(action==='retry-region-foods'){loadRegionFoods();render();return;}
    if(action==='province'){selectProvince(button.dataset.sido);return;}
    if(action==='country-view'){showCountryMap();return;}
    if(action==='select-marker-photo'){
      event.preventDefault();
      const index=Number(button.dataset.index);
      markerPhotoSelection=button.dataset.kind==='saved'?retainedSavedPhotos[index]:pendingPhotoFiles[index]||null;
      for(const option of map.querySelectorAll('.photo-marker-choice')){
        const selected=option===button;
        option.setAttribute('aria-pressed',String(selected));
        option.closest('.photo-preview-item')?.classList.toggle('is-marker-photo',selected);
        option.textContent=mapUiText(selected?'지도 마커 사진':'마커 사진으로 선택',document.documentElement.lang||'ko');
      }
      return;
    }
    if(action==='new'){
      editing=null;
      if(!loggedIn()){showLoginPrompt('form');return;}
    }else if(['edit','delete'].includes(action)&&!loggedIn()){showLoginPrompt('record');return;}
    if(action==='region'){
      const region=getRegion(button.dataset.id);
      selectRegion(region);return;
    }
    else if(action==='representative-food'){
      const region=selected?getRegion(selected):{name:selectedProvince,sido:selectedProvince};
      const food=representativeFoodsFor(region.sido)[Number(button.dataset.foodIndex)];
      const foodName=typeof food==='string'?food:food?.name;
      if(!foodName)return;
      sessionStorage.setItem('kfoodMapFoodReturnState',JSON.stringify({selected:region.id||'',selectedProvince}));
      onRepresentativeFoodClick?.(food,region);
      return;
    }
    else if(action==='new'){
      recordFormOrigin=page;editing=null;pendingPhotoFiles=[];retainedSavedPhotos=[];markerPhotoSelection=null;page='form';
    }
    else if(action==='edit'){
      editing=button.dataset.id;pendingPhotoFiles=[];retainedSavedPhotos=[...(recordById(editing)?.photos||[])];markerPhotoSelection=retainedSavedPhotos.includes(recordById(editing)?.markerPhoto)?recordById(editing).markerPhoto:retainedSavedPhotos[0]||null;page='form';
    }
    else if(action==='remove-photo'){
      event.preventDefault();
      const index=Number(button.dataset.index);
      const removed=button.dataset.kind==='saved'?retainedSavedPhotos[index]:pendingPhotoFiles[index];
      if(button.dataset.kind==='saved')retainedSavedPhotos.splice(index,1);
      else if(button.dataset.kind==='pending')pendingPhotoFiles.splice(index,1);
      if(markerPhotoSelection===removed)markerPhotoSelection=retainedSavedPhotos[0]||pendingPhotoFiles[0]||null;
      refreshPhotoPreviews();
      const status=map.querySelector('#travelPhotoStatus');
      if(status){status.classList.remove('is-error');status.textContent='';}
      return;
    }
    else if(action==='list')page='list';
    else if(action==='record'){
      if(selectionMode){const id=String(button.dataset.id);selectedRecordIds.has(id)?selectedRecordIds.delete(id):selectedRecordIds.add(id);render();return;}
      editing=button.dataset.id;page='record';
    }
    else if(action==='back'){allRecordsView=false;page='map';selected='';selectedProvince='';delete map.dataset.selectedProvince;zoom=1;mapView={...viewBox};}
    else if(action==='back-region'){allRecordsView=false;page='map';render();return;}
    else if(action==='cancel-form'){
      pendingPhotoFiles=[];retainedSavedPhotos=[];markerPhotoSelection=null;
      if(editing)page='record';
      else{page=recordFormOrigin;render();return;}
    }
    else if(action==='zoom-in'||action==='zoom-out'){
      const svg=map.querySelector('#koreaSvg'),rect=svg?.getBoundingClientRect();
      if(rect)zoomAt(action==='zoom-in'?1.45:1/1.45,rect.left+rect.width/2,rect.top+rect.height/2);
      return;
    }
    render();map.scrollTop=0;
  },{signal:listenerController.signal});
  map.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const menu=map.querySelector('#travelProvinceOptions');
    if(menu&&!menu.hidden){event.preventDefault();closeProvinceDropdown(true);}
  },{signal:listenerController.signal});
  map.addEventListener('scroll',()=>closeProvinceDropdown(),{passive:true,signal:listenerController.signal});
  map.addEventListener('keydown',event=>{
    const menu=map.querySelector('#recordProvinceOptions');
    if(event.target.id==='recordProvinceFilter' && menu?.hidden && ['ArrowDown','ArrowUp'].includes(event.key)){
      event.preventDefault();
      openRecordProvinceFilter(event.target);
      return;
    }
    if(!menu || menu.hidden || !event.target.closest('.record-province-filter'))return;
    if(event.key==='Escape'){
      event.preventDefault();
      closeRecordProvinceFilter(true);
      return;
    }
    if(event.key==='Tab'){
      closeRecordProvinceFilter(true);
      return;
    }
    const options=Array.from(menu.children);
    const current=options.indexOf(event.target);
    const next={ArrowDown:current+1,ArrowUp:Math.max(0,current-1),Home:0,End:options.length-1}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    const option=options[Math.min(next,options.length-1)];
    option?.focus({preventScroll:true});
    if(option && option.offsetTop<menu.scrollTop)menu.scrollTop=option.offsetTop;
    else if(option && option.offsetTop+option.offsetHeight>menu.scrollTop+menu.clientHeight)
      menu.scrollTop=option.offsetTop+option.offsetHeight-menu.clientHeight;
  },{signal:listenerController.signal});
  document.addEventListener('pointerdown',event=>{
    if(!event.target.closest('.record-province-filter'))closeRecordProvinceFilter();
  },{signal:listenerController.signal});
  map.addEventListener('scroll',()=>closeRecordProvinceFilter(),{passive:true,signal:listenerController.signal});
  window.addEventListener('resize',()=>closeRecordProvinceFilter(),{passive:true,signal:listenerController.signal});
  window.visualViewport?.addEventListener('resize',()=>closeRecordProvinceFilter(),{passive:true,signal:listenerController.signal});
  window.addEventListener('resize',()=>closeProvinceDropdown(),{passive:true,signal:listenerController.signal});
  map.addEventListener('kfood-map-back',event=>{
    event.preventDefault();
    pendingPhotoFiles=[];retainedSavedPhotos=[];markerPhotoSelection=null;
    editing=null;recordFormOrigin='map';selectionMode=false;selectedRecordIds.clear();
    recordProvinceFilter='';recordListCurrentPage=1;page='map';
    showCountryMap();map.scrollTop=0;
  },{signal:listenerController.signal});
  function updateMapView(reflowLabels=false){
    const svg=map.querySelector('#koreaSvg');
    if(svg)svg.setAttribute('viewBox',`${mapView.x} ${mapView.y} ${mapView.width} ${mapView.height}`);
    layoutMapPhotoMarkers();
    if(reflowLabels)scheduleMapLabels();
    else cancelLabelLayout();
  }
  function zoomAt(factor,clientX,clientY){
    const svg=map.querySelector('#koreaSvg');if(!svg)return;
    const rect=svg.getBoundingClientRect();
    const ax=Math.max(0,Math.min(1,(clientX-rect.left)/rect.width)),ay=Math.max(0,Math.min(1,(clientY-rect.top)/rect.height));
    const previousZoom=zoom,nextZoom=Math.max(1,Math.min(32,zoom*factor)),ratio=zoom/nextZoom;
    const focusX=mapView.x+mapView.width*ax,focusY=mapView.y+mapView.height*ay;
    mapView.width*=ratio;mapView.height*=ratio;
    mapView.x=focusX-mapView.width*ax;mapView.y=focusY-mapView.height*ay;zoom=nextZoom;
    if(factor<1)svg.querySelectorAll('.map-record-marker.is-preview').forEach(marker=>{marker.style.display='none';});
    else if(selectedProvince)svg.querySelectorAll('.map-record-marker.is-preview').forEach(marker=>{marker.style.display='';});
    if(zoom===1){
      mapView={...viewBox};
      if(factor<1&&previousZoom>1&&(selected||selectedProvince)){
        selected='';selectedProvince='';delete map.dataset.selectedProvince;
        const scrollTop=map.scrollTop;
        render();map.scrollTop=scrollTop;
        return;
      }
    }
    constrainMapView();
    updateMapView(true);
  }
  function constrainMapView(){
    mapView.x=Math.max(viewBox.x,Math.min(viewBox.x+viewBox.width-mapView.width,mapView.x));
    mapView.y=Math.max(viewBox.y,Math.min(viewBox.y+viewBox.height-mapView.height,mapView.y));
  }
  map.addEventListener('pointerdown',event=>{
    const svg=event.target.closest('#koreaSvg');if(!svg||event.button!==0)return;
    svg.setPointerCapture(event.pointerId);
    activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(activePointers.size===2){
      const [first,second]=[...activePointers.values()];
      pinchGesture={distance:Math.hypot(second.x-first.x,second.y-first.y),startZoom:zoom};
      panGesture=null;pressedRegionId=null;pressedProvinceName='';map.classList.remove('is-panning');
      return;
    }
    if(activePointers.size>1)return;
    pressedProvinceName=event.target.closest('[data-action="province"]')?.dataset.sido||'';
    pressedRegionId=event.target.closest('[data-action="region"]')?.dataset.id||null;
    panGesture={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false,scaleX:mapView.width/svg.clientWidth,scaleY:mapView.height/svg.clientHeight};
  },{signal:listenerController.signal});
  map.addEventListener('pointermove',event=>{
    if(activePointers.has(event.pointerId))activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinchGesture&&activePointers.size>=2){
      const [first,second]=[...activePointers.values()],distance=Math.hypot(second.x-first.x,second.y-first.y);
      if(pinchGesture.distance>0&&distance>0)zoomAt(pinchGesture.startZoom*(distance/pinchGesture.distance)/zoom,(first.x+second.x)/2,(first.y+second.y)/2);
      return;
    }
    if(!panGesture||panGesture.pointerId!==event.pointerId)return;
    const dx=event.clientX-panGesture.lastX,dy=event.clientY-panGesture.lastY;
    if(Math.hypot(event.clientX-panGesture.startX,event.clientY-panGesture.startY)>4){panGesture.moved=true;map.classList.add('is-panning');}
    if(panGesture.moved){mapView.x-=dx*panGesture.scaleX;mapView.y-=dy*panGesture.scaleY;constrainMapView();updateMapView();}
    panGesture.lastX=event.clientX;panGesture.lastY=event.clientY;
  },{signal:listenerController.signal});
  function finishPan(event){
    activePointers.delete(event.pointerId);
    if(pinchGesture){
      if(activePointers.size<2){pinchGesture=null;panGesture=null;pressedRegionId=null;pressedProvinceName='';map.classList.remove('is-panning');suppressMapClick=true;setTimeout(()=>{suppressMapClick=false;},0);}
      return;
    }
    if(!panGesture||panGesture.pointerId!==event.pointerId)return;
    const moved=panGesture.moved,regionId=pressedRegionId,provinceName=pressedProvinceName;
    suppressMapClick=moved||Boolean(regionId)||Boolean(provinceName);panGesture=null;pressedRegionId=null;pressedProvinceName='';map.classList.remove('is-panning');
    if(moved)scheduleMapLabels();
    if(!moved&&event.type!=='pointercancel'&&provinceName){selectProvince(provinceName);}
    else if(regionId&&!moved&&event.type!=='pointercancel'){
      const region=getRegion(regionId);
       selectRegion(region);
    }
    if(suppressMapClick)setTimeout(()=>{suppressMapClick=false;},0);
  }
  map.addEventListener('pointerup',finishPan,{signal:listenerController.signal});map.addEventListener('pointercancel',finishPan,{signal:listenerController.signal});
  map.addEventListener('click',event=>{if(suppressMapClick){event.preventDefault();event.stopImmediatePropagation();suppressMapClick=false;}},{capture:true,signal:listenerController.signal});
  map.addEventListener('wheel',event=>{
    if(!event.target.closest('#koreaSvg'))return;
    event.preventDefault();zoomAt(event.deltaY<0?1.25:1/1.25,event.clientX,event.clientY);
  },{passive:false,signal:listenerController.signal});
  map.addEventListener('submit',async event=>{
    if(event.target.id!=='travelForm')return;
    event.preventDefault();
    if (!loggedIn()) return;
    const form=event.target,data=new FormData(form);
    const status=map.querySelector('#travelPhotoStatus');
    const provinceField=form.elements.provinceName;
    const dateField=form.elements.date;
    const titleField=form.elements.title;
    const ateField=form.querySelector('input[name="ateSignature"]:checked');
    if(!provinceField.value||!dateField.value||!titleField.value.trim()||!ateField){
      const missing=[];
      if(!provinceField.value)missing.push('방문 도를 선택해 주세요.');
      if(!dateField.value)missing.push('방문 날짜를 선택해 주세요.');
      if(!titleField.value.trim())missing.push('기록 제목을 입력해 주세요.');
      if(!ateField)missing.push('지역 대표 음식을 먹었는지 선택해 주세요.');
      if(status){status.textContent=missing.join(' ');status.classList.add('is-error');}
      const firstMissing=!provinceField.value?provinceField:!dateField.value?dateField:!titleField.value.trim()?titleField:form.querySelector('input[name="ateSignature"]');
      firstMissing?.focus({preventScroll:true});
      firstMissing?.scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }
    status?.classList.remove('is-error');
    const existing=editing?recordById(editing):null;
    const submit=form.querySelector('[type="submit"]'),files=[...pendingPhotoFiles];
    if(submit){submit.disabled=true;submit.dataset.originalText=submit.textContent;submit.textContent=mapUiText('기록을 저장하고 있어요…',document.documentElement.lang||'ko');}
    try{
      const newPhotos=[];
      for(let index=0;index<files.length;index++){
        if(status)status.textContent=`${index+1}/${files.length} · ${mapUiText('사진을 처리하고 있어요.',document.documentElement.lang||'ko')}`;
        newPhotos.push(await shrink(files[index]));
        if (!loggedIn()) return;
      }
      if(status&&files.length)status.textContent=mapUiText('사진 처리가 끝났어요. 기록과 함께 저장하고 있어요.',document.documentElement.lang||'ko');
      const provinceName=String(data.get('provinceName')||selectedProvince);
      const provinceRegion=regionForProvince(provinceName);
      const photos=[...retainedSavedPhotos,...newPhotos];
      const selectedPendingIndex=pendingPhotoFiles.indexOf(markerPhotoSelection);
      const selectedSaved=typeof markerPhotoSelection==='string'&&retainedSavedPhotos.includes(markerPhotoSelection)?markerPhotoSelection:'';
      const markerPhoto=selectedSaved||(selectedPendingIndex>=0?newPhotos[selectedPendingIndex]:'')||photos[0]||'';
      const row={id:existing?.id||crypto.randomUUID(),regionId:provinceRegion?.id||existing?.regionId||'',provinceName,date:String(data.get('date')),title:String(data.get('title')).trim(),memo:String(data.get('memo')||''),ateSignature:String(data.get('ateSignature')),photos,markerPhoto,savedAt:new Date().toISOString()};
      if (!saveRecords([...allRecords().filter(item=>!sameRecordId(item.id,row.id)),row])) return;
      pendingPhotoFiles=[];retainedSavedPhotos=[];markerPhotoSelection=null;selected='';selectedProvince=provinceName;editing=existing?row.id:null;recordListCurrentPage=1;page=existing?'record':'list';render();map.scrollTop=0;
    }catch(error){
      if (!loggedIn()) return;
      if(submit){submit.disabled=false;submit.textContent=submit.dataset.originalText||mapUiText('기록 저장하기',document.documentElement.lang||'ko');}
      const message=error?.name==='QuotaExceededError'?'저장 공간이 부족해요. 사진 크기나 개수를 줄여 다시 시도해 주세요.':files.length?'사진 또는 기록을 저장하지 못했어요. 선택한 사진을 확인하고 다시 시도해 주세요.':'기록을 저장하지 못했어요. 입력 내용을 확인하고 다시 시도해 주세요.';
      if(status){status.textContent=mapUiText(message,document.documentElement.lang||'ko');status.classList.add('is-error');}
    }
  },{signal:listenerController.signal});
  map.addEventListener('kfood-map-labels-change',scheduleMapLabels,{signal:listenerController.signal});
  window.addEventListener('resize',scheduleMapLabels,{signal:listenerController.signal});
  openMap();

  return () => {
    disposed = true;
    cancelLabelLayout();
    labelMeasureSvg?.remove();
    photoPreviewUrls.forEach(url=>URL.revokeObjectURL(url));photoPreviewUrls=[];
    listenerController.abort();
    map.replaceChildren();
  };
}

