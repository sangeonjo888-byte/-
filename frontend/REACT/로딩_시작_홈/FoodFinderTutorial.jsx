import { useId, useState } from 'react';
import '../../CSS/로딩_시작_홈/FoodFinderTutorial.css';
import sundubuPhoto from '../../assets/food-finder-guide/sundubu-jjigae-full.png';
import doenjangPhoto from '../../assets/food-finder-guide/doenjang-jjigae.jpg';
import kimchiPhoto from '../../assets/food-finder-guide/kimchi-jjigae.jpg';
import { getFoodFinderGuideLabels } from './FoodFinderGuide.jsx';
import FoodFinderSearchGuide from './FoodFinderSearchGuide.jsx';
import FoodFinderMatchGuide from './FoodFinderMatchGuide.jsx';
import FoodFinderResultGuide from './FoodFinderResultGuide.jsx';

const copyByLanguage = {
  ko: {
    previous: "이전",
    next: "다음",
    recordTab: "관심 표시",
    records: "음식 상세의 관심 표시",
    wanted: "먹고 싶어요",
    eaten: "먹어봤어요",
    review: "리뷰 작성",
    sign: "로그인 안내",
    recordSignHelp: "로그인 후 이 음식에 관심을 표시할 수 있어요.",
    reviewSignHelp: "로그인 후 리뷰를 저장할 수 있어요.",
    matchIntro: "앱에서는 사진을 비교해 가장 비슷한 음식을 골라요.",
    progress: "단계 진행",
    name: "순두부찌개",
    doenjang: "된장찌개",
    kimchi: "김치찌개",
    infoHeading: "음식 특징과 조리법",
    description: "돼지고기·버섯·달걀을 넣은 순두부찌개예요.",
    steps: [
      "다진 돼지고기와 양념장을 볶아요.",
      "물·순두부·버섯을 넣고 약불로 10분 끓여요.",
      "소금으로 간하고 달걀을 넣어 익혀요.",
    ],
    wantedHelp: "먹고 싶은 음식으로 표시",
    eatenHelp: "먹어본 음식으로 표시",
    interest: "관심 목록",
    interestHelp: "저장한 음식 확인",
    reviewExample: "국물이 얼큰하고 맛있었어요.",
    saveReview: "리뷰 저장",
  },
  en: {
    previous: "Back",
    next: "Next",
    recordTab: "Food Records",
    records: "My food records",
    wanted: "Want to try",
    eaten: "Tried",
    review: "Write a review",
    sign: "Sign in",
    signHelp: "Sign in to save records and write reviews.",
    matchIntro: "Pick the closest match in the photos.",
    progress: "Step progress",
    name: "Soft tofu stew",
    doenjang: "Soybean paste stew",
    kimchi: "Kimchi stew",
    infoHeading: "Dish overview and recipe",
    description: "Pork, mushrooms, and egg in broth.",
    steps: [
      "Sauté ground pork with seasoning.",
      "Simmer tofu and mushrooms 10 min.",
      "Salt the stew and poach the egg.",
    ],
    wantedHelp: "Save dishes to try",
    eatenHelp: "Record dishes you’ve tried",
    interest: "Interest list",
    interestHelp: "See saved dishes",
    reviewExample: "The broth was spicy and delicious.",
    saveReview: "Save review",
  },
  ja: {
    previous: "前へ",
    next: "次へ",
    recordTab: "料理の記録",
    records: "私の料理記録",
    wanted: "食べたい",
    eaten: "食べた",
    review: "レビューを書く",
    sign: "ログイン案内",
    signHelp: "記録とレビューにはログインが必要です。",
    matchIntro: "写真を見比べ、一番似た料理を選びましょう。",
    progress: "ステップ",
    name: "スンドゥブチゲ",
    doenjang: "テンジャンチゲ",
    kimchi: "キムチチゲ",
    infoHeading: "料理の特徴と作り方",
    description: "豚肉・きのこ・卵入りの豆腐チゲです。",
    steps: [
      "豚ひき肉を調味料と炒めます。",
      "豆腐ときのこを弱火で10分煮ます。",
      "塩で調え、卵を加えて煮ます。",
    ],
    wantedHelp: "食べたい料理を保存",
    eatenHelp: "食べた料理を記録",
    interest: "気になる料理",
    interestHelp: "保存した料理を見る",
    reviewExample: "辛みのあるスープがおいしかったです。",
    saveReview: "レビューを保存",
  },
  "zh-CN": {
    previous: "上一步",
    next: "下一步",
    recordTab: "美食记录",
    records: "我的美食记录",
    wanted: "想吃",
    eaten: "吃过",
    review: "撰写评价",
    sign: "登录提示",
    signHelp: "登录后可使用记录和评价功能。",
    matchIntro: "比较照片，选出最相似的菜品。",
    progress: "步骤进度",
    name: "嫩豆腐汤",
    doenjang: "大酱汤",
    kimchi: "泡菜汤",
    infoHeading: "菜品特点和做法",
    description: "加入猪肉、菌菇和鸡蛋的嫩豆腐汤。",
    steps: [
      "将猪肉末和调味酱一起炒。",
      "加水、嫩豆腐和菌菇，小火煮 10 分钟。",
      "加盐调味，打入鸡蛋煮熟。",
    ],
    wantedHelp: "收藏想吃的菜品",
    eatenHelp: "记录吃过的菜品",
    interest: "收藏列表",
    interestHelp: "查看已保存的菜品",
    reviewExample: "汤很香辣，很好喝。",
    saveReview: "保存评价",
  },
  "zh-TW": {
    previous: "上一步",
    next: "下一步",
    recordTab: "美食紀錄",
    records: "我的美食紀錄",
    wanted: "想吃",
    eaten: "吃過",
    review: "撰寫評論",
    sign: "登入提示",
    signHelp: "登入後可使用紀錄和評論功能。",
    matchIntro: "比較照片，選出最相似的料理。",
    progress: "步驟進度",
    name: "嫩豆腐鍋",
    doenjang: "大醬湯",
    kimchi: "泡菜鍋",
    infoHeading: "料理特色和做法",
    description: "加入豬肉、菇類和雞蛋的嫩豆腐鍋。",
    steps: [
      "把豬絞肉和調味醬一起炒。",
      "加水、嫩豆腐和菇類，小火煮 10 分鐘。",
      "加鹽調味，打入雞蛋煮熟。",
    ],
    wantedHelp: "收藏想吃的料理",
    eatenHelp: "記錄吃過的料理",
    interest: "收藏清單",
    interestHelp: "查看已儲存的料理",
    reviewExample: "湯頭香辣，很好喝。",
    saveReview: "儲存評論",
  },
  vi: {
    previous: "Trước",
    next: "Tiếp",
    recordTab: "Ghi lại món ăn",
    records: "Nhật ký món ăn",
    wanted: "Muốn ăn",
    eaten: "Đã ăn",
    review: "Viết đánh giá",
    sign: "Đăng nhập",
    signHelp: "Đăng nhập để ghi món và viết đánh giá.",
    matchIntro: "So sánh ảnh và chọn món giống nhất.",
    progress: "Tiến độ",
    name: "Canh đậu phụ non",
    doenjang: "Canh tương đậu",
    kimchi: "Canh kim chi",
    infoHeading: "Đặc điểm và cách nấu",
    description: "Canh đậu phụ non với thịt heo, nấm và trứng.",
    steps: [
      "Xào thịt heo băm với gia vị.",
      "Nấu đậu và nấm trên lửa nhỏ 10 phút.",
      "Nêm muối rồi cho trứng vào nấu chín.",
    ],
    wantedHelp: "Lưu món muốn thử",
    eatenHelp: "Ghi lại món đã thử",
    interest: "Món quan tâm",
    interestHelp: "Xem món đã lưu",
    reviewExample: "Nước canh cay và ngon.",
    saveReview: "Lưu đánh giá",
  },
  th: {
    previous: "ก่อนหน้า",
    next: "ถัดไป",
    recordTab: "บันทึกอาหาร",
    records: "บันทึกอาหารของฉัน",
    wanted: "อยากกิน",
    eaten: "กินแล้ว",
    review: "เขียนรีวิว",
    sign: "เข้าสู่ระบบ",
    signHelp: "เข้าสู่ระบบเพื่อบันทึกและรีวิว",
    matchIntro: "เทียบรูปแล้วเลือกอาหารที่คล้ายที่สุด",
    progress: "ความคืบหน้า",
    name: "ซุปเต้าหู้อ่อน",
    doenjang: "ซุปเต้าเจี้ยว",
    kimchi: "ซุปกิมจิ",
    infoHeading: "ลักษณะอาหารและวิธีทำ",
    description: "ซุปเต้าหู้อ่อนใส่หมู เห็ด และไข่",
    steps: [
      "ผัดหมูสับกับเครื่องปรุง",
      "เติมน้ำ ใส่เต้าหู้และเห็ด เคี่ยวไฟอ่อน 10 นาที",
      "ปรุงรสด้วยเกลือ ใส่ไข่แล้วต้มจนสุก",
    ],
    wantedHelp: "บันทึกอาหารที่อยากลอง",
    eatenHelp: "บันทึกอาหารที่เคยกิน",
    interest: "รายการที่สนใจ",
    interestHelp: "ดูอาหารที่บันทึกไว้",
    reviewExample: "น้ำซุปเผ็ดอร่อย",
    saveReview: "บันทึกรีวิว",
  },
  id: {
    previous: "Kembali",
    next: "Lanjut",
    recordTab: "Catatan Makanan",
    records: "Catatan makanan saya",
    wanted: "Ingin dicoba",
    eaten: "Sudah dicoba",
    review: "Tulis ulasan",
    sign: "Masuk",
    signHelp: "Masuk untuk mencatat hidangan dan menulis ulasan.",
    matchIntro: "Bandingkan foto, pilih yang paling mirip.",
    progress: "Progres",
    name: "Sup tahu lembut",
    doenjang: "Sup pasta kedelai",
    kimchi: "Sup kimchi",
    infoHeading: "Ciri dan cara memasak",
    description: "Sup tahu lembut, babi, jamur, dan telur.",
    steps: [
      "Tumis babi cincang dan bumbu.",
      "Rebus tahu dan jamur 10 menit.",
      "Beri garam dan masak telur.",
    ],
    wantedHelp: "Simpan hidangan yang ingin dicoba",
    eatenHelp: "Catat hidangan yang sudah dicoba",
    interest: "Daftar minat",
    interestHelp: "Lihat hidangan tersimpan",
    reviewExample: "Kuahnya pedas dan enak.",
    saveReview: "Simpan ulasan",
  },
};

export function getFoodFinderTutorialCopy(language) {
  return copyByLanguage[language] ?? copyByLanguage.en;
}

export function TutorialTabs({ title, tabs, children, selectedTab, onTabChange }) {
  const id = useId();
  const [selection, setSelection] = useState(null);
  const currentSelection = onTabChange ? selectedTab : selection;
  const activeTab = currentSelection ?? 0;
  const changeTab = onTabChange ?? setSelection;

  function handleTabKey(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - activeTab;
    changeTab(next);
    event.currentTarget.querySelectorAll('button')[next].focus({ preventScroll: true });
  }

  return (
    <div className="kf-match-preview" data-tab-transition={currentSelection != null || undefined}>
      <div className="kf-match-tabs" role="tablist" aria-label={title} onKeyDown={handleTabKey}>
        {tabs.map((label, index) => (
          <button key={index} id={`${id}-tab-${index}`} type="button" role="tab"
            aria-selected={activeTab === index} aria-controls={`${id}-panel-${index}`}
            tabIndex={activeTab === index ? 0 : -1} onClick={() => changeTab(index)}>
            {label}
          </button>
        ))}
      </div>
      {children.map((content, index) => (
        <div key={index} className="kf-match-tab-panel" id={`${id}-panel-${index}`} role="tabpanel"
          aria-labelledby={`${id}-tab-${index}`} hidden={activeTab !== index} tabIndex={0}>
          {content}
        </div>
      ))}
    </div>
  );
}

export function RecordAndReviewGuide({ copy, mode, photo = sundubuPhoto }) {
  return (
    <div className="kf-tutorial-activity">
      {mode === 'record' ? <section>
        <div className="kf-tutorial-record-heading">
          <img src={photo} alt="" />
          <div>
            <h2>{copy.name}</h2>
            <p>{copy.records}</p>
          </div>
        </div>
        <div className="kf-tutorial-records">
          <div>
            <span className="kf-tutorial-record-label"><span aria-hidden="true">♡ </span>{copy.wanted}</span>
            <p className="kf-tutorial-record-description">{copy.wantedHelp}</p>
          </div>
          <div>
            <span className="kf-tutorial-record-label"><span aria-hidden="true">⊙ </span>{copy.eaten}</span>
            <p className="kf-tutorial-record-description">{copy.eatenHelp}</p>
          </div>
        </div>
        <p className="kf-tutorial-interest"><strong>{copy.interest}</strong>{' '}{copy.interestHelp}</p>
      </section> : <section className="kf-tutorial-review-panel">
        <h3>{copy.review}</h3>
        <p className="kf-tutorial-rate"><span aria-hidden="true">★★★★☆</span>{' '}4 / 5</p>
        <p className="kf-tutorial-review-example">{copy.reviewExample}</p>
        <span className="kf-tutorial-review-save">{copy.saveReview}</span>
      </section>}
      <section className="kf-tutorial-login">
        <h3>{copy.sign}</h3>
        <p>{(mode === 'record' ? copy.recordSignHelp : copy.reviewSignHelp) ?? copy.signHelp}</p>
      </section>
    </div>
  );
}

export default function FoodFinderTutorial({ language, guideToggle }) {
  const copy = getFoodFinderTutorialCopy(language);
  const labels = getFoodFinderGuideLabels(language);
  const resultExample = {
    name: copy.name,
    photo: sundubuPhoto,
    heading: copy.infoHeading,
    description: copy.description,
    steps: copy.steps,
    related: [[doenjangPhoto, copy.doenjang], [kimchiPhoto, copy.kimchi]],
  };
  const stages = [
    <FoodFinderSearchGuide language={language} />,
    <FoodFinderMatchGuide language={language} registrationPhoto={sundubuPhoto} intro={copy.matchIntro} />,
    <FoodFinderResultGuide language={language} example={resultExample} />,
    <TutorialTabs title={labels[3][0]} tabs={[copy.recordTab, copy.review]}>
      <RecordAndReviewGuide copy={copy} mode="record" />
      <RecordAndReviewGuide copy={copy} mode="review" />
    </TutorialTabs>,
  ];

  return <GuideTutorial language={language} copy={copy} titles={labels.map(([label]) => label)} stages={stages} guideToggle={guideToggle} />;
}

export function GuideTutorial({ language, copy, titles, stages, className = '', guideToggle, onStepChange }) {
  const titleId = useId();
  const [step, setStep] = useState(0);
  const stage = stages[step];

  function moveToStep(next) {
    onStepChange?.(step, next);
    setStep(next);
  }

  return (
    <section className={`kf-entry__guide-detail kf-tutorial-shell ${className}`.trim()}>
      <div className={`kf-tutorial-draft${guideToggle ? ' has-guide-toggle' : ''}`} translate="no" lang={language}>
        <h2 id={titleId} className="kf-tutorial-title">{titles[step]}</h2>
        <div key={step} className="kf-tutorial-body" role="region" aria-labelledby={titleId}>
          {typeof stage === 'function' ? stage(moveToStep) : stage}
        </div>
        <div className="kf-tutorial-footer">
          <button type="button" disabled={step === 0} onClick={() => moveToStep(step - 1)}>
            <span aria-hidden="true">‹ </span>{copy.previous}
          </button>
          <span className="kf-tutorial-progress" role="status">
            <span className="kf-tutorial-sr-only">{copy.progress}{' '}</span>
            {step + 1} / {stages.length}
          </span>
          <button type="button" disabled={step === stages.length - 1} onClick={() => moveToStep(step + 1)}>
            {copy.next}<span aria-hidden="true"> ›</span>
          </button>
        </div>
        {guideToggle}
      </div>
    </section>
  );
}
