import { useId, useLayoutEffect, useRef, useState } from 'react';
import bibimbapPhoto from '../../assets/food-finder-guide/bibimbap.png';
import '../../CSS/로딩_시작_홈/FoodJournalGuide.css';

// 실제 기록이나 서버 데이터와 연결하지 않는 고정 예시입니다.
const examples = {
  ko: ['음식 기록', ['날짜 선택', '기록 작성', '기록 확인'], ['달력에서 음식 기록을 남길 날짜를 선택하세요.', '먹은 음식과 기억을 기록하세요.', '전체 기록에서 먹었던 음식을 다시 확인하세요.'], '음식 이름', '먹은 날짜', '사진 (선택)', '메모 (선택)', '고소하고 맛있었어요.', '기록 저장', '+ 기록하기', '내 음식 기록', '음식 이름으로 찾기', '비빔밥'],
  en: ['Food Journal', ['Choose date', 'Write entry', 'View entries'], ['Choose a date on the calendar for your food entry.', 'Record what you ate and your memories.', 'Find the dishes you enjoyed in your journal.'], 'Food name', 'Date eaten', 'Photo (optional)', 'Memo (optional)', 'Nutty and delicious!', 'Save entry', '+ Add entry', 'My food journal', 'Search by food name', 'Bibimbap'],
  ja: ['食事の記録', ['日付を選択', '記録を書く', '記録を見る'], ['カレンダーで食事を記録する日付を選びましょう。', '食べた料理と思い出を記録しましょう。', 'すべての記録から食べた料理を振り返りましょう。'], '料理名', '食べた日', '写真（任意）', 'メモ（任意）', '香ばしくておいしかったです。', '記録を保存', '+ 記録する', '私の食事記録', '料理名で検索', 'ビビンバ'],
  'zh-CN': ['饮食记录', ['选择日期', '填写记录', '查看记录'], ['在日历中选择要记录饮食的日期。', '记录吃过的美食与回忆。', '在全部记录中回顾吃过的美食。'], '菜品名称', '用餐日期', '照片（选填）', '备注（选填）', '香浓又美味。', '保存记录', '+ 添加记录', '我的饮食记录', '按菜品名称搜索', '韩式拌饭'],
  'zh-TW': ['飲食紀錄', ['選擇日期', '填寫紀錄', '查看紀錄'], ['在月曆中選擇要記錄飲食的日期。', '記錄吃過的美食與回憶。', '在全部紀錄中回顧吃過的美食。'], '料理名稱', '用餐日期', '照片（選填）', '備註（選填）', '香濃又美味。', '儲存紀錄', '+ 新增紀錄', '我的飲食紀錄', '依料理名稱搜尋', '韓式拌飯'],
  vi: ['Nhật ký món ăn', ['Chọn ngày', 'Viết nhật ký', 'Xem nhật ký'], ['Chọn ngày trên lịch để ghi lại món ăn.', 'Ghi lại món đã ăn và kỷ niệm của bạn.', 'Xem lại những món đã ăn trong nhật ký.'], 'Tên món ăn', 'Ngày ăn', 'Ảnh (tùy chọn)', 'Ghi chú (tùy chọn)', 'Thơm béo và rất ngon!', 'Lưu nhật ký', '+ Thêm nhật ký', 'Nhật ký của tôi', 'Tìm theo tên món ăn', 'Cơm trộn Bibimbap'],
  th: ['บันทึกอาหาร', ['เลือกวันที่', 'เขียนบันทึก', 'ดูบันทึก'], ['เลือกวันที่บนปฏิทินเพื่อบันทึกอาหาร', 'บันทึกอาหารที่กินและความทรงจำของคุณ', 'ย้อนดูอาหารที่เคยกินในบันทึกทั้งหมด'], 'ชื่ออาหาร', 'วันที่กิน', 'รูปภาพ (ไม่บังคับ)', 'บันทึก (ไม่บังคับ)', 'หอมมันและอร่อยมาก', 'บันทึกข้อมูล', '+ เพิ่มบันทึก', 'บันทึกอาหารของฉัน', 'ค้นหาด้วยชื่ออาหาร', 'บิบิมบับ'],
  id: ['Catatan Makanan', ['Pilih tanggal', 'Tulis catatan', 'Lihat catatan'], ['Pilih tanggal di kalender untuk mencatat makanan.', 'Catat makanan dan kenangan Anda.', 'Lihat kembali makanan yang dinikmati dalam catatan.'], 'Nama makanan', 'Tanggal makan', 'Foto (opsional)', 'Memo (opsional)', 'Gurih dan lezat!', 'Simpan catatan', '+ Tambah catatan', 'Catatan makanan saya', 'Cari nama makanan', 'Bibimbap'],
};

function CalendarIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16"/></svg>;
}

export default function FoodJournalGuide({ language, icon }) {
  const id = useId();
  const tabsRef = useRef(null);
  const rootRef = useRef(null);
  const writePanelRef = useRef(null);
  const [tab, setTab] = useState(0);
  const [changed, setChanged] = useState(false);
  const [title, tabs, instructions, foodLabel, dateLabel, photoLabel, memoLabel, memo, save, add, records, search, food] = examples[language] ?? examples.en;
  const date = new Date(2026, 11, 12, 12);
  const month = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'long' }).format(date);
  const shortDate = new Intl.DateTimeFormat(language, { month: 'long', day: 'numeric' }).format(date);
  const fullDate = new Intl.DateTimeFormat(language, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(language, { weekday: 'narrow' }).format(new Date(2026, 11, 6 + index, 12)));
  const cells = Array.from({ length: 35 }, (_, index) => index >= 2 && index < 33 ? index - 1 : null);

  // 표시 중인 탭과 무관하게 작성 예시의 실제 높이를 공통 카드 기준으로 사용합니다.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const frame = root?.closest('.kf-entry__guide-frame');
    const card = root?.closest('.kf-entry__guide-feature-panel');
    const source = writePanelRef.current;
    if (!root || !frame || !card || !source) return;
    let active = true;
    function measure() {
      if (!active) return;
      const preview = source.cloneNode(true);
      preview.removeAttribute('hidden');
      preview.inert = true;
      preview.setAttribute('aria-hidden', 'true');
      Object.assign(preview.style, { position: 'absolute', visibility: 'hidden', top: '0', left: '0', width: '100%', height: 'auto' });
      source.parentElement.appendChild(preview);
      const height = Math.ceil(preview.getBoundingClientRect().bottom - frame.getBoundingClientRect().top + parseFloat(getComputedStyle(card).paddingBottom));
      preview.remove();
      const value = `${height}px`;
      if (height > 0 && frame.style.getPropertyValue('--journal-guide-content-height') !== value) {
        frame.style.setProperty('--journal-guide-content-height', value);
      }
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    document.fonts.ready.then(measure);
    return () => { active = false; observer.disconnect(); frame.style.removeProperty('--journal-guide-content-height'); };
  }, [language]);

  function selectTab(next) {
    setChanged(true);
    setTab(next);
  }
  function handleKeys(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (tab + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
    selectTab(next);
    tabsRef.current.querySelectorAll('button')[next].focus({ preventScroll: true });
  }

  return <section ref={rootRef} className="kf-journal-guide" lang={language} translate="no" aria-labelledby={`${id}-title`}>
    <header className="kf-journal-guide-heading">
      <span className="kf-journal-guide-icon" aria-hidden="true">{icon}</span>
      <h2 id={`${id}-title`}>{title}</h2>
    </header>
    <div className="kf-journal-guide-tabs" role="tablist" aria-label={title} onKeyDown={handleKeys} ref={tabsRef}>
      {tabs.map((label, index) => <button key={index} id={`${id}-tab-${index}`} type="button" role="tab"
        aria-selected={tab === index} aria-controls={`${id}-panel-${index}`} tabIndex={tab === index ? 0 : -1}
        onClick={() => selectTab(index)}>{label}</button>)}
    </div>
    <div className="kf-journal-guide-panels" data-transition={changed || undefined}>
      <div className="kf-journal-guide-panel" role="tabpanel" id={`${id}-panel-0`} aria-labelledby={`${id}-tab-0`} hidden={tab !== 0}>
        <p className="kf-journal-guide-instruction">{instructions[0]}</p>
        <div className="kf-journal-guide-calendar" aria-label={month}>
          <div className="kf-journal-guide-month"><span aria-hidden="true">‹</span><strong>{month}</strong><span aria-hidden="true">›</span></div>
          <div className="kf-journal-guide-weekdays" aria-hidden="true">{weekdays.map((day, index) => <span key={index}>{day}</span>)}</div>
          <div className="kf-journal-guide-days">{cells.map((day, index) => <span key={index} className={day === 12 ? 'is-selected' : day > 12 ? 'is-future' : undefined} aria-current={day === 12 ? 'date' : undefined}>{day}</span>)}</div>
        </div>
        <div className="kf-journal-guide-date-row"><span>{shortDate}</span><button type="button" disabled>{add}</button></div>
      </div>
      <div ref={writePanelRef} className="kf-journal-guide-panel" role="tabpanel" id={`${id}-panel-1`} aria-labelledby={`${id}-tab-1`} hidden={tab !== 1}>
        <p className="kf-journal-guide-instruction">{instructions[1]}</p>
        <div className="kf-journal-guide-form">
          <label>{foodLabel}<input readOnly value={food} tabIndex={-1} /></label>
          <label>{dateLabel}<span className="kf-journal-guide-date-field"><input readOnly value="2026-12-12" tabIndex={-1} /><CalendarIcon /></span></label>
          <div className="kf-journal-guide-media">
            <div><span>{photoLabel}</span><img src={bibimbapPhoto} alt={food} /></div>
            <label>{memoLabel}<textarea readOnly value={memo} rows="2" tabIndex={-1} /></label>
          </div>
          <button className="kf-journal-guide-save" type="button" disabled>{save}</button>
        </div>
      </div>
      <div className="kf-journal-guide-panel" role="tabpanel" id={`${id}-panel-2`} aria-labelledby={`${id}-tab-2`} hidden={tab !== 2}>
        <p className="kf-journal-guide-instruction">{instructions[2]}</p>
        <section className="kf-journal-guide-records" aria-label={records}>
          <h3>{records}</h3>
          <label className="kf-journal-guide-search"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input readOnly value="" placeholder={search} aria-label={search} tabIndex={-1} /></label>
          <div className="kf-journal-guide-record"><div><strong>{food}</strong><span>{fullDate}</span></div><span aria-hidden="true">›</span></div>
        </section>
      </div>
    </div>
  </section>;
}
