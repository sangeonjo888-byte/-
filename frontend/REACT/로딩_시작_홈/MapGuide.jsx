import { useEffect, useId, useRef, useState } from 'react';
import mapUrl from '../../assets/geo/korea-map.svg?url';
import FoodImage from '../공통/FoodImage.jsx';
import { HanjiButton } from '../공통/HanjiControls.jsx';
import { languages } from '../공통/i18n/locales.js';
import { getFoodFinderTutorialCopy, GuideTutorial, TutorialTabs } from './FoodFinderTutorial.jsx';
import jjimdakPhoto from '../../assets/guide-examples/jjimdak.webp';
import hwangnamBreadPhoto from '../../assets/guide-examples/hwangnam-bread.webp';

const foodPhotos = {
  chicken: jjimdakPhoto,
  bread: hwangnamBreadPhoto,
};
const provinceColors = {
  경기도: '#9aa85f', 강원특별자치도: '#b4a25f', 충청북도: '#5e9f8e', 충청남도: '#618fb0',
  전북특별자치도: '#c3914b', 전라남도: '#c47752', 경상북도: '#787eb0', 경상남도: '#b37491',
  제주특별자치도: '#56a895',
};
const sampleVisit = { date: '2026-12-04', photo: foodPhotos.chicken, title: '', memo: '' };
const dishes = ['chicken', 'bread'];

const guideLabels = {
 explore:['Explore regions','지역 탐색','地域を探す','探索地区','探索地區','Khám phá vùng','สำรวจภูมิภาค','Jelajahi wilayah'],
 visit:['Visit records','방문 기록','訪問記録','到访记录','到訪紀錄','Nhật ký ghé thăm','บันทึกการเยี่ยมชม','Catatan kunjungan'],
 regionSelect:['Choose a region','지역 선택','地域選択','选择地区','選擇地區','Chọn khu vực','เลือกพื้นที่','Pilih wilayah'],
 dishes:['Local dishes','대표 음식','代表料理','代表美食','代表美食','Món đặc sản','อาหารขึ้นชื่อ','Hidangan khas'],
 write:['Write a record','방문 기록 작성','訪問を記録','填写记录','填寫紀錄','Viết nhật ký','เขียนบันทึก','Tulis catatan'],
 check:['View records','방문 기록 확인','記録を見る','查看记录','查看紀錄','Xem nhật ký','ดูบันทึก','Lihat catatan'],
 region:['North Gyeongsang','경상북도','慶尚北道','庆尚北道','慶尚北道','Bắc Gyeongsang','คย็องซังเหนือ','Gyeongsang Utara'],
 chicken:['Jjimdak','찜닭','チムタク','韩式炖鸡','韓式燉雞','Gà hầm Jjimdak','จิมดัก','Jjimdak'],
 bread:['Hwangnam bread','황남빵','ファンナムパン','皇南面包','皇南麵包','Bánh Hwangnam','ขนมปังฮวังนัม','Roti Hwangnam'],
 korea:['Map of Korea','한국 지도','韓国地図','韩国地图','韓國地圖','Bản đồ Hàn Quốc','แผนที่เกาหลี','Peta Korea'],
 photoMarker:['Visit photo marker','방문 사진 마커','訪問写真のマーカー','到访照片标记','到訪照片標記','Ghim ảnh ghé thăm','หมุดรูปที่เยี่ยมชม','Penanda foto kunjungan'],
 selectHelp:['Tap North Gyeongsang on the map.','지도에서 경상북도 핀을 눌러 보세요.','地図で慶尚北道を選びましょう。','在地图上选择庆尚北道。','在地圖上選擇慶尚北道。','Chọn Bắc Gyeongsang trên bản đồ.','เลือกคย็องซังเหนือบนแผนที่','Pilih Gyeongsang Utara di peta.'],
 foodHelp:['Select a dish to open its encyclopedia entry.','음식을 선택하면 도감에서 상세 정보를 볼 수 있어요.','料理を選ぶと、図鑑の詳細が開きます。','选择菜品即可在图鉴中查看详情。','選擇料理即可在圖鑑中查看詳情。','Chọn món để xem chi tiết trong cẩm nang.','เลือกอาหารเพื่อดูรายละเอียดในสารานุกรม','Pilih hidangan untuk membuka entri ensiklopedia.'],
 encyclopedia:['Food encyclopedia','음식 도감','料理図鑑','美食图鉴','美食圖鑑','Cẩm nang món ăn','สารานุกรมอาหาร','Ensiklopedia makanan'],
 encyclopediaHelp:['Here you can read about the dish and how it is made.','도감에서 음식 설명과 만드는 방법을 확인해요.','図鑑で料理の説明や作り方を確認できます。','可以在图鉴中查看菜品介绍和做法。','可以在圖鑑中查看料理介紹和做法。','Xem mô tả và cách chế biến trong cẩm nang.','ดูคำอธิบายและวิธีทำในสารานุกรม','Lihat deskripsi dan cara memasaknya di ensiklopedia.'],
 visitRegion:['Region','방문 지역','訪問地域','到访地区','到訪地區','Khu vực ghé thăm','พื้นที่ที่ไปเยือน','Wilayah kunjungan'],
 visitDate:['Visit date','방문 날짜','訪問日','到访日期','到訪日期','Ngày ghé thăm','วันที่เยี่ยมชม','Tanggal kunjungan'],
 foodPhoto:['Food photo','음식 사진','料理の写真','菜品照片','料理照片','Ảnh món ăn','รูปอาหาร','Foto makanan'],
 addPhoto:['Add photo','사진 추가','写真を追加','添加照片','新增照片','Thêm ảnh','เพิ่มรูป','Tambah foto'],
 title:['Record title','기록 제목','記録タイトル','记录标题','紀錄標題','Tiêu đề','ชื่อบันทึก','Judul catatan'],
 memo:['Visit notes','방문 메모','訪問メモ','到访备注','到訪備註','Ghi chú','บันทึกเพิ่มเติม','Catatan kunjungan'],
 defaultTitle:['Jjimdak in Andong','안동에서 먹은 찜닭','安東で食べたチムタク','在安东吃的炖鸡','在安東吃的燉雞','Món Jjimdak ở Andong','จิมดักที่อันดง','Jjimdak di Andong'],
 memoExample:['Sweet and savory.','달콤하고 짭조름했어요.','甘辛くておいしかった。','味道甜咸适中。','味道甜鹹適中。','Vị ngọt mặn vừa miệng.','รสหวานเค็มกลมกล่อม','Rasanya manis dan gurih.'],
 save:['Save record','기록 저장','記録を保存','保存记录','儲存紀錄','Lưu nhật ký','บันทึก','Simpan catatan'],
 filter:['Filter by region','지역별 조회','地域で絞り込む','按地区筛选','按地區篩選','Lọc theo khu vực','กรองตามพื้นที่','Filter menurut wilayah'],
 all:['All regions','전체 지역','すべての地域','全部地区','全部地區','Tất cả khu vực','ทุกพื้นที่','Semua wilayah'],
 recordHelp:['A saved visit adds a photo pin. Choose a region to find its records.','사진 핀을 눌러 아래에 있는 방문 기록 예시를 확인해 보세요.','記録を保存すると写真マーカーが表示されます。地域で記録を絞り込めます。','保存后将显示照片标记。可按地区查看记录。','儲存後會顯示照片標記。可依地區查看紀錄。','Lưu nhật ký để tạo ghim ảnh. Chọn khu vực để xem nhật ký.','บันทึกแล้วจะมีหมุดรูป เลือกพื้นที่เพื่อดูบันทึก','Simpan kunjungan untuk menambah pin foto. Pilih wilayah untuk melihat catatan.']
};

function GuideMap({ provinces, label, photo, onClick }) {
  const clipId = useId();

  return (
    <div className="kf-map-guide-map">
      <div className="kf-map-guide-map-layer">
        <svg className="kf-map-guide-shape" viewBox="0 0 580 750" role="img" aria-label={label('korea')}>
          {provinces.map(({ name, path }) => (
            <path key={name} d={path} fill={provinceColors[name] ?? '#657653'}
              stroke={name === '경상북도' ? '#eacc8d' : '#263e43'} strokeWidth={name === '경상북도' ? 3 : 1.4} />
          ))}
        </svg>
        <button className="kf-map-guide-pin" type="button"
          aria-label={label(photo ? 'photoMarker' : 'region')} onClick={onClick}>
          <svg viewBox="-33 -84 66 86" aria-hidden="true">
            <path d="M0 0C-4-10-31-34-31-51A31 31 0 1 1 31-51C31-34 4-10 0 0Z"
              fill="#e8d7b5" stroke="#754b2f" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            {photo ? <>
              <defs><clipPath id={clipId}><circle cx="0" cy="-53" r="25" /></clipPath></defs>
              <image href={photo} x="-25" y="-78" width="50" height="50" preserveAspectRatio="xMidYMid slice" clipPath={'url(#' + clipId + ')'} />
              <circle cx="0" cy="-53" r="26.5" fill="none" stroke="#f6f4ed" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </> : <circle cx="0" cy="-53" r="25" fill="#d8c39f" stroke="#754b2f" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function MapGuide({ language, guideToggle }) {
  const localeIndex = Math.max(0, languages.findIndex(item => item.code === language));
  const label = key => guideLabels[key][localeIndex];
  const [provinces, setProvinces] = useState([]);
  const [regionTab, setRegionTab] = useState(null);
  const [selectedFood, setSelectedFood] = useState(null);
  const recordEntry = useRef(null);
  const record = sampleVisit;
  const titles = ['explore', 'visit'].map(label);

  useEffect(() => {
    const controller = new AbortController();
    fetch(mapUrl, { signal: controller.signal })
      .then(response => response.ok ? response.text() : '')
      .then(svg => {
        if (controller.signal.aborted || !svg) return;
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
        setProvinces(Array.from(doc.querySelectorAll('#province-outlines-8do > path'), path => ({
          name: path.getAttribute('data-province'),
          path: path.getAttribute('d'),
        })));
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  function focusRecord() {
    recordEntry.current?.scrollIntoView({ block: 'nearest' });
    recordEntry.current?.focus({ preventScroll: true });
  }

  const stages = [
    <TutorialTabs title={titles[0]} tabs={['regionSelect', 'dishes'].map(label)}
      selectedTab={regionTab} onTabChange={index => {
        setSelectedFood(null);
        setRegionTab(index);
      }}>
      <div className="kf-map-guide-content">
        <p>{label('selectHelp')}</p>
        <GuideMap provinces={provinces} label={label} onClick={() => setRegionTab(1)} />
      </div>
      <div className="kf-map-guide-content">
        {selectedFood ? (
          <>
            <HanjiButton onClick={() => setSelectedFood(null)}>‹ {label('dishes')}</HanjiButton>
            <section className="kf-map-guide-box">
              <h3>{label('encyclopedia')} · {label(selectedFood)}</h3>
              <FoodImage src={foodPhotos[selectedFood]} alt={label(selectedFood)} />
              <p>{label('encyclopediaHelp')}</p>
            </section>
          </>
        ) : (
          <>
            <p>{label('foodHelp')}</p>
            <div className="kf-map-guide-foods">
              {dishes.map(food => (
                <button type="button" className="kf-map-guide-box" key={food} onClick={() => setSelectedFood(food)}>
                  <FoodImage src={foodPhotos[food]} alt="" />
                  <strong>{label(food)} <span aria-hidden="true">›</span></strong>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </TutorialTabs>,
    <TutorialTabs title={titles[1]} tabs={['write', 'check'].map(label)}>
      <div className="kf-map-guide-form">
        <div className="kf-map-guide-fields">
          <label>{label('visitRegion')}<select defaultValue="region" disabled><option value="region">{label('region')}</option></select></label>
          <label>{label('visitDate')}<input type="date" value={record.date} disabled /></label>
          <div className="kf-map-guide-form-photo">
            <span>{label('foodPhoto')}</span>
            <FoodImage src={record.photo} alt={label('foodPhoto')} />
            <span className="button button-outline">{label('addPhoto')}</span>
          </div>
          <label>{label('title')}<input value={record.title || label('defaultTitle')} disabled /></label>
          <label>{label('memo')}<textarea value={record.memo || label('memoExample')} disabled /></label>
        </div>
        <span className="button button-red">{label('save')}</span>
      </div>
      <div className="kf-map-guide-content kf-map-guide-visit">
        <p>{label('recordHelp')}</p>
        <GuideMap provinces={provinces} label={label} photo={record.photo} onClick={focusRecord} />
        <label className="kf-map-guide-filter">{label('filter')}
          <select defaultValue="all" disabled>
            <option value="all">{label('all')}</option>
            <option value="region">{label('region')}</option>
          </select>
        </label>
        <article className="kf-map-guide-box kf-map-guide-record" ref={recordEntry} tabIndex={-1}>
          <FoodImage src={record.photo} alt="" />
          <div>
            <h3>{record.title || label('defaultTitle')}</h3>
            <p>{label('region')} · {new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(record.date + 'T00:00:00Z'))}</p>
          </div>
        </article>
      </div>
    </TutorialTabs>,
  ];

  return <GuideTutorial className="kf-map-guide" language={language} copy={getFoodFinderTutorialCopy(language)}
    titles={titles} stages={stages} guideToggle={guideToggle} />;
}
