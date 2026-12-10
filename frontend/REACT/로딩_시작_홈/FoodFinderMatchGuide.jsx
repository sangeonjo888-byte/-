import { useId, useState } from 'react';
import '../../CSS/로딩_시작_홈/FoodFinderMatchGuide.css';
import uploadedPhoto from '../../assets/start-foods/collected-425.png';
import sundubuPhoto from '../../assets/food-finder-guide/sundubu-jjigae.png';
import doenjangPhoto from '../../assets/food-finder-guide/doenjang-jjigae.jpg';

const photos = [uploadedPhoto, sundubuPhoto, doenjangPhoto];

const copyByLanguage = {
  ko: {
    title: "후보 선택",
    questionsTab: "추가 질문",
    photosHeading: "비슷한 음식 선택하기",
    intro: "앱에서는 등록한 사진과 후보를 비교해 가장 비슷한 음식을 골라요.",
    photosHint: "음식 이름을 몰라도 괜찮아요.",
    questionsHeading: "추가 질문에 답하기",
    photos: ["등록한 사진","순두부찌개","된장찌개"],
    selected: "선택됨",
    additional: "앱에서 사진 속 특징을 답하면 AI가 후보를 좁혀요.",
    guideOnly: "아래는 앱에 나올 수 있는 질문 예시예요.",
    example: "질문 예시",
    firstQuestion: "국물은 어떤 색인가요?",
    secondQuestion: "하얀 덩어리가 보이나요?",
    colors: ["붉은색","갈색"],
    answers: ["네","아니요"],
    unsure: "모르겠어요",
    hint: "앱에서 답을 모를 때는 ‘모르겠어요’를 고를 수 있어요.",
  },
  en: {
    title: "Pick a Match",
    questionsTab: "Follow-up Questions",
    photosHeading: "Choose the closest match",
    intro: "Compare your photo with the AI results and pick the dish that looks most similar.",
    photosHint: "It’s OK if you don’t know the dish name.",
    questionsHeading: "Answer follow-up questions",
    photos: ["Your photo","Soft tofu stew","Soybean paste stew"],
    selected: "Selected",
    additional: "Choose the details you can see in your photo to help AI narrow down the matches.",
    guideOnly: "Guide examples only. No answer needed.",
    example: "Example question",
    firstQuestion: "What color is the broth?",
    secondQuestion: "Do you see any white chunks?",
    colors: ["Red","Brown"],
    answers: ["Yes","No"],
    unsure: "Not sure",
    hint: "If you don’t know, select “Not sure.”",
  },
  ja: {
    title: "候補を選ぶ",
    questionsTab: "追加質問",
    photosHeading: "似た料理を選ぶ",
    intro: "登録した写真とAIの候補を見比べ、一番似ている料理を選んでください。",
    photosHint: "料理名が分からなくても大丈夫です。",
    questionsHeading: "追加質問に答える",
    photos: ["登録した写真","スンドゥブチゲ","テンジャンチゲ"],
    selected: "選択済み",
    additional: "写真で分かる特徴を選ぶと、AIが候補を絞り込めます。",
    guideOnly: "ガイド用の例です。回答は不要です。",
    example: "質問の例",
    firstQuestion: "スープは何色ですか？",
    secondQuestion: "白いかたまりは見えますか？",
    colors: ["赤","茶色"],
    answers: ["はい","いいえ"],
    unsure: "わからない",
    hint: "不明な場合は「わからない」を選択してください。",
  },
  "zh-CN": {
    title: "选择候选",
    questionsTab: "追加问题",
    photosHeading: "选择相似的菜品",
    intro: "将上传的照片与 AI 找到的菜品进行比较，选择最相似的一道。",
    photosHint: "不知道菜名也没关系。",
    questionsHeading: "回答追加问题",
    photos: ["上传的照片","嫩豆腐汤","大酱汤"],
    selected: "已选中",
    additional: "选择照片中看得见的特征，帮助 AI 缩小候选范围。",
    guideOnly: "仅为指南示例，无需作答。",
    example: "问题示例",
    firstQuestion: "汤汁是什么颜色？",
    secondQuestion: "能看到白色块状食物吗？",
    colors: ["红色","棕色"],
    answers: ["是","否"],
    unsure: "不确定",
    hint: "如果不确定，请选择“不确定”。",
  },
  "zh-TW": {
    title: "選擇候選",
    questionsTab: "追加問題",
    photosHeading: "選擇相似的料理",
    intro: "將上傳的照片與 AI 找到的料理做比較，選擇最相似的一道。",
    photosHint: "不知道料理名稱也沒關係。",
    questionsHeading: "回答追加問題",
    photos: ["上傳的照片","嫩豆腐鍋","大醬湯"],
    selected: "已選取",
    additional: "選擇照片中看得到的特徵，幫助 AI 縮小候選範圍。",
    guideOnly: "僅為指南示例，無需作答。",
    example: "問題示例",
    firstQuestion: "湯汁是什麼顏色？",
    secondQuestion: "看得到白色塊狀食物嗎？",
    colors: ["紅色","棕色"],
    answers: ["是","否"],
    unsure: "不確定",
    hint: "如果不確定，請選擇「不確定」。",
  },
  vi: {
    title: "Chọn món phù hợp",
    questionsTab: "Câu hỏi thêm",
    photosHeading: "Chọn món giống nhất",
    intro: "So sánh ảnh của bạn với ảnh AI tìm được và chọn món giống nhất.",
    photosHint: "Không biết tên món cũng không sao.",
    questionsHeading: "Trả lời câu hỏi thêm",
    photos: ["Ảnh của bạn","Canh đậu phụ non","Canh tương đậu"],
    selected: "Đã chọn",
    additional: "Chọn đặc điểm thấy trong ảnh để giúp AI thu hẹp các gợi ý.",
    guideOnly: "Đây là ví dụ hướng dẫn. Bạn không cần trả lời.",
    example: "Câu hỏi ví dụ",
    firstQuestion: "Nước dùng có màu gì?",
    secondQuestion: "Bạn có thấy các miếng màu trắng không?",
    colors: ["Đỏ","Nâu"],
    answers: ["Có","Không"],
    unsure: "Không rõ",
    hint: "Nếu không biết, hãy chọn “Không rõ”.",
  },
  th: {
    title: "เลือกอาหารที่ตรงกัน",
    questionsTab: "คำถามเพิ่มเติม",
    photosHeading: "เลือกอาหารที่คล้ายที่สุด",
    intro: "เปรียบเทียบรูปของคุณกับรูปที่ AI พบ แล้วเลือกอาหารที่ดูคล้ายที่สุด",
    photosHint: "ไม่ต้องรู้ชื่ออาหารก็ได้",
    questionsHeading: "ตอบคำถามเพิ่มเติม",
    photos: ["รูปของคุณ","ซุปเต้าหู้อ่อน","ซุปเต้าเจี้ยว"],
    selected: "เลือกแล้ว",
    additional: "เลือกลักษณะที่เห็นในรูปเพื่อช่วยให้ AI จำกัดตัวเลือกให้แคบลง",
    guideOnly: "เป็นตัวอย่างในคู่มือ ไม่ต้องตอบ",
    example: "ตัวอย่างคำถาม",
    firstQuestion: "น้ำซุปสีอะไร",
    secondQuestion: "เห็นชิ้นสีขาวไหม",
    colors: ["สีแดง","สีน้ำตาล"],
    answers: ["เห็น","ไม่เห็น"],
    unsure: "ไม่แน่ใจ",
    hint: "หากไม่ทราบ ให้เลือก “ไม่แน่ใจ”",
  },
  id: {
    title: "Pilih Kandidat",
    questionsTab: "Pertanyaan Lanjutan",
    photosHeading: "Pilih hidangan yang paling mirip",
    intro: "Bandingkan foto Anda dengan hasil AI, lalu pilih hidangan yang paling mirip.",
    photosHint: "Tidak apa-apa jika belum tahu nama hidangannya.",
    questionsHeading: "Jawab pertanyaan lanjutan",
    photos: ["Foto Anda","Sup tahu lembut","Sup pasta kedelai"],
    selected: "Dipilih",
    additional: "Pilih ciri yang terlihat di foto agar AI bisa mempersempit pilihan.",
    guideOnly: "Hanya contoh. Tidak perlu menjawab.",
    example: "Contoh pertanyaan",
    firstQuestion: "Apa warna kuahnya?",
    secondQuestion: "Ada potongan putih?",
    colors: ["Merah","Cokelat"],
    answers: ["Ya","Tidak"],
    unsure: "Tidak yakin",
    hint: "Jika tidak tahu, pilih “Tidak yakin”.",
  },
};

function GuideQuestion({ label, prompt, choices, swatches }) {
  return (
    <section className="kf-match-example">
      <div className="kf-match-question-row">
        <h3>{label}</h3>
        <p className="kf-match-question">{prompt}</p>
      </div>
      <ul className="kf-match-options">
        {choices.map((choice, index) => (
          <li key={choice}>
            {swatches?.[index] && <span className={`kf-match-swatch ${swatches[index]}`} aria-hidden="true" />}
            <span>{choice}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function FoodFinderMatchGuide({ language, registrationPhoto = uploadedPhoto, intro }) {
  const copy = copyByLanguage[language] ?? copyByLanguage.en;
  const id = useId();
  const [selection, setSelection] = useState(null);
  const activeTab = selection ?? 0;
  const tabs = [copy.title, copy.questionsTab];

  function handleTabKey(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - activeTab;
    setSelection(next);
    event.currentTarget.querySelectorAll('button')[next].focus({ preventScroll: true });
  }

  return (
    <section className="kf-match-preview" translate="no" data-tab-transition={selection !== null || undefined}>
      <div className="kf-match-tabs" role="tablist" aria-label={copy.title} onKeyDown={handleTabKey}>
        {tabs.map((label, index) => (
          <button key={index} id={`${id}-tab-${index}`} role="tab" type="button"
            aria-selected={activeTab === index} aria-controls={`${id}-panel-${index}`}
            tabIndex={activeTab === index ? 0 : -1} onClick={() => setSelection(index)}>
            {label}
          </button>
        ))}
      </div>
      <section className="kf-match-tab-panel" id={`${id}-panel-0`} role="tabpanel"
        aria-labelledby={`${id}-tab-0`} hidden={activeTab !== 0} tabIndex={0}>
        <h2 className="kf-match-panel-title">{copy.photosHeading}</h2>
        <p>{intro ?? copy.intro}</p>
        <div className="kf-match-photos">
          {photos.map((src, index) => (
            <figure key={src} className={index === 0 ? 'is-upload' : index === 1 ? 'is-selected' : undefined}>
            <img src={index === 0 ? registrationPhoto : src} alt="" />
              <figcaption>{copy.photos[index]}</figcaption>
              {index === 1 && <span className="kf-match-tick" role="img" aria-label={copy.selected}>✓</span>}
            </figure>
          ))}
        </div>
        <p className="kf-match-photos-hint">{copy.photosHint}</p>
      </section>
      <section className="kf-match-tab-panel" id={`${id}-panel-1`} role="tabpanel"
        aria-labelledby={`${id}-tab-1`} hidden={activeTab !== 1} tabIndex={0}>
        <h2 className="kf-match-panel-title">{copy.questionsHeading}</h2>
        <p>{copy.additional}</p>
        <p className="kf-match-guide-only">{copy.guideOnly}</p>
        <div className="kf-match-examples">
          <GuideQuestion label={`${copy.example} 1`} prompt={copy.firstQuestion}
            choices={[...copy.colors, copy.unsure]} swatches={['red', 'brown']} />
          <GuideQuestion label={`${copy.example} 2`} prompt={copy.secondQuestion}
            choices={[...copy.answers, copy.unsure]} />
        </div>
        <p className="kf-match-hint">{copy.hint}</p>
      </section>
    </section>
  );
}
