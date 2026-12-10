import { useId, useState } from 'react';
import '../../CSS/로딩_시작_홈/FoodFinderResultGuide.css';
import bibimbapPhoto from '../../assets/food-finder-guide/bibimbap.png';
import dolsotPhoto from '../../assets/food-finder-guide/dolsot.jpg';
import janchiPhoto from '../../assets/food-finder-guide/janchi.jpg';

const copyByLanguage = {
  ko: {
    infoTab: "음식 정보",
    similarTab: "유사 음식",
    infoTitle: "찾아낸 음식 확인하기",
    infoIntro: "검색 결과에서 음식의 이름과 특징, 조리법을 확인할 수 있어요.",
    name: "비빔밥",
    descriptionTitle: "음식 설명",
    description: "밥에 채소와 소고기 등을 올리고 양념을 섞어 먹는 음식입니다.",
    recipeTitle: "조리법 예시",
    steps: [
      "따뜻한 밥을 준비하고 채소와 소고기를 익혀요.",
      "밥 위에 익힌 채소와 소고기를 올려요.",
      "고추장과 참기름을 넣고 먹기 전에 섞어요.",
    ],
    similarTitle: "비슷한 음식 알아보기",
    similarIntro: "검색 결과와 비슷한 음식도 함께 볼 수 있어요.",
    resultLabel: "검색 결과",
    dolsot: "돌솥비빔밥",
    janchi: "잔치국수",
    similarHint: "앱에서 비슷한 음식을 선택하면 설명과 조리법을 볼 수 있어요.",
  },
  en: {
    infoTab: "Dish Info",
    similarTab: "Similar Dishes",
    infoTitle: "See the dish you found",
    infoIntro: "The results show the dish name, what it’s like, and how it’s made.",
    name: "Bibimbap",
    descriptionTitle: "About the dish",
    description: "A rice bowl topped with vegetables and beef and mixed with seasoning.",
    recipeTitle: "Preparation example",
    steps: [
      "Prepare warm rice. Cook the vegetables and beef separately.",
      "Arrange the cooked vegetables and beef on the rice.",
      "Add gochujang and sesame oil just before mixing.",
    ],
    similarTitle: "Explore similar dishes",
    similarIntro: "You can also see dishes similar to your search result.",
    resultLabel: "Search result",
    dolsot: "Stone-pot bibimbap",
    janchi: "Janchi guksu",
    similarHint: "Choose a dish you’re curious about to see its description and how it’s made.",
  },
  ja: {
    infoTab: "料理情報",
    similarTab: "似た料理",
    infoTitle: "見つかった料理を確認",
    infoIntro: "検索結果で料理名、特徴、作り方を確認できます。",
    name: "ビビンバ",
    descriptionTitle: "料理の説明",
    description: "ご飯に野菜や牛肉をのせ、調味料と混ぜて食べる料理です。",
    recipeTitle: "作り方の例",
    steps: [
      "温かいご飯を用意し、野菜と牛肉に火を通します。",
      "ご飯に野菜と牛肉をのせます。",
      "コチュジャンとごま油を加え、食べる前に混ぜます。",
    ],
    similarTitle: "似た料理を見る",
    similarIntro: "検索結果に似た料理も見られます。",
    resultLabel: "検索結果",
    dolsot: "石焼ビビンバ",
    janchi: "チャンチグクス",
    similarHint: "気になる料理を選ぶと、説明と作り方を確認できます。",
  },
  "zh-CN": {
    infoTab: "菜品信息",
    similarTab: "相似菜品",
    infoTitle: "查看找到的菜品",
    infoIntro: "搜索结果会显示菜名、特点和做法。",
    name: "韩式拌饭",
    descriptionTitle: "菜品介绍",
    description: "在米饭上放蔬菜和牛肉，加入调味料拌匀食用。",
    recipeTitle: "做法示例",
    steps: [
      "准备热米饭，分别做熟蔬菜和牛肉。",
      "将熟蔬菜和牛肉放在米饭上。",
      "加入韩式辣酱和香油，食用前拌匀。",
    ],
    similarTitle: "了解相似菜品",
    similarIntro: "还可以查看与搜索结果相似的菜品。",
    resultLabel: "搜索结果",
    dolsot: "石锅拌饭",
    janchi: "宴席面",
    similarHint: "选择感兴趣的菜品，即可查看介绍和做法。",
  },
  "zh-TW": {
    infoTab: "料理資訊",
    similarTab: "相似料理",
    infoTitle: "查看找到的料理",
    infoIntro: "搜尋結果會顯示料理名稱、特色和做法。",
    name: "韓式拌飯",
    descriptionTitle: "料理介紹",
    description: "在白飯上放蔬菜和牛肉，加入調味料拌勻食用。",
    recipeTitle: "做法示例",
    steps: [
      "準備熱飯，分別炒熟蔬菜和牛肉。",
      "把炒熟的蔬菜和牛肉放在飯上。",
      "加入韓式辣醬和香油，食用前拌勻。",
    ],
    similarTitle: "認識相似料理",
    similarIntro: "也可以查看與搜尋結果相似的料理。",
    resultLabel: "搜尋結果",
    dolsot: "石鍋拌飯",
    janchi: "宴席麵",
    similarHint: "選擇感興趣的料理，即可查看介紹和做法。",
  },
  vi: {
    infoTab: "Thông tin món",
    similarTab: "Món tương tự",
    infoTitle: "Xem món đã tìm thấy",
    infoIntro: "Kết quả có tên món, đặc điểm và cách làm.",
    name: "Cơm trộn Bibimbap",
    descriptionTitle: "Giới thiệu món",
    description: "Cơm ăn cùng rau và thịt bò, trộn với gia vị.",
    recipeTitle: "Ví dụ cách làm",
    steps: [
      "Chuẩn bị cơm nóng, nấu riêng rau và thịt bò.",
      "Xếp rau và thịt bò đã nấu lên cơm.",
      "Thêm tương ớt Hàn và dầu mè rồi trộn trước khi ăn.",
    ],
    similarTitle: "Xem các món tương tự",
    similarIntro: "Bạn cũng có thể xem các món giống kết quả tìm kiếm.",
    resultLabel: "Kết quả tìm kiếm",
    dolsot: "Cơm trộn thố đá",
    janchi: "Mì Janchi guksu",
    similarHint: "Chọn món bạn muốn biết để xem mô tả và cách làm.",
  },
  th: {
    infoTab: "ข้อมูลอาหาร",
    similarTab: "อาหารคล้ายกัน",
    infoTitle: "ดูอาหารที่ค้นพบ",
    infoIntro: "ผลการค้นหามีชื่อ ลักษณะ และวิธีทำอาหาร",
    name: "บิบิมบับ",
    descriptionTitle: "คำอธิบายอาหาร",
    description: "ข้าวหน้าผักและเนื้อวัว คลุกกับเครื่องปรุง",
    recipeTitle: "ตัวอย่างวิธีทำ",
    steps: [
      "เตรียมข้าวอุ่นและปรุงผักกับเนื้อวัวแยกกัน",
      "วางผักและเนื้อวัวที่ปรุงสุกบนข้าว",
      "ใส่โคชูจังกับน้ำมันงา แล้วคลุกก่อนรับประทาน",
    ],
    similarTitle: "ดูอาหารที่คล้ายกัน",
    similarIntro: "คุณยังดูอาหารที่คล้ายกับผลการค้นหาได้",
    resultLabel: "ผลการค้นหา",
    dolsot: "บิบิมบับหม้อหิน",
    janchi: "จันชี กุกซู",
    similarHint: "เลือกอาหารที่สนใจเพื่อดูคำอธิบายและวิธีทำ",
  },
  id: {
    infoTab: "Info Hidangan",
    similarTab: "Hidangan Serupa",
    infoTitle: "Lihat hidangan yang ditemukan",
    infoIntro: "Lihat nama, ciri, dan cara membuat hidangan di hasil pencarian.",
    name: "Bibimbap",
    descriptionTitle: "Tentang hidangan",
    description: "Nasi dengan sayuran dan daging sapi yang dicampur bumbu.",
    recipeTitle: "Contoh cara membuat",
    steps: [
      "Siapkan nasi hangat. Masak sayuran dan daging secara terpisah.",
      "Susun sayuran dan daging matang di atas nasi.",
      "Tambahkan gochujang dan minyak wijen, lalu aduk.",
    ],
    similarTitle: "Kenali hidangan serupa",
    similarIntro: "Anda juga bisa melihat hidangan yang mirip dengan hasil pencarian.",
    resultLabel: "Hasil pencarian",
    dolsot: "Bibimbap mangkuk batu",
    janchi: "Janchi guksu",
    similarHint: "Pilih hidangan yang menarik untuk melihat deskripsi dan cara membuatnya.",
  },
};

export function ResultPhoto({ name, resultLabel, photo = bibimbapPhoto }) {
  return (
    <figure className="kf-result-photo">
      <img src={photo} alt="" />
      <figcaption>
        {resultLabel && <small>{resultLabel}</small>}
        <span>{name}</span>
      </figcaption>
    </figure>
  );
}

export function getFoodFinderResultGuideCopy(language) {
  return copyByLanguage[language] ?? copyByLanguage.en;
}

export function RecipeSteps({ steps }) {
  return (
    <ol className="kf-result-steps" role="list">
      {steps.map((step, index) => (
        <li key={step}>
          <span className="kf-result-step-number" aria-hidden="true">{index + 1}.</span>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

export default function FoodFinderResultGuide({ language, example }) {
  const copy = getFoodFinderResultGuideCopy(language);
  const name = example?.name ?? copy.name;
  const related = example?.related ?? [[dolsotPhoto, copy.dolsot], [janchiPhoto, copy.janchi]];
  const id = useId();
  const [selection, setSelection] = useState(null);
  const activeTab = selection ?? 0;
  const tabs = [copy.infoTab, copy.similarTab];

  function handleTabKey(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - activeTab;
    setSelection(next);
    event.currentTarget.querySelectorAll('button')[next].focus({ preventScroll: true });
  }

  return (
    <section className="kf-match-preview kf-result-guide" translate="no" data-tab-transition={selection !== null || undefined}>
      <div className="kf-match-tabs" role="tablist" aria-label={tabs.join(' / ')} onKeyDown={handleTabKey}>
        {tabs.map((label, index) => (
          <button key={index} id={id + '-tab-' + index} role="tab" type="button"
            aria-selected={activeTab === index} aria-controls={id + '-panel-' + index}
            tabIndex={activeTab === index ? 0 : -1} onClick={() => setSelection(index)}>
            {label}
          </button>
        ))}
      </div>
      <section className="kf-match-tab-panel" id={id + '-panel-0'} role="tabpanel"
        aria-labelledby={id + '-tab-0'} hidden={activeTab !== 0} tabIndex={0}>
        <h2 className="kf-match-panel-title">{example?.heading ?? copy.infoTitle}</h2>
        {!example && <p>{copy.infoIntro}</p>}
        <ResultPhoto name={name} photo={example?.photo} />
        <div className="kf-result-details">
          <section className="kf-result-copy">
            <h3>{copy.descriptionTitle}</h3>
            <p>{example?.description ?? copy.description}</p>
          </section>
          <section className="kf-result-copy">
            <h3>{copy.recipeTitle}</h3>
            <RecipeSteps steps={example?.steps ?? copy.steps} />
          </section>
        </div>
      </section>
      <section className="kf-match-tab-panel" id={id + '-panel-1'} role="tabpanel"
        aria-labelledby={id + '-tab-1'} hidden={activeTab !== 1} tabIndex={0}>
        <h2 className="kf-match-panel-title">{copy.similarTitle}</h2>
        <p>{copy.similarIntro}</p>
        <ResultPhoto name={name} photo={example?.photo} resultLabel={copy.resultLabel} />
        <div className="kf-result-related">
          {related.map(([photo, name]) => (
            <figure key={photo}>
              <img src={photo} alt="" />
              <figcaption>
                <span>{name}</span><span aria-hidden="true">›</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="kf-result-similar-hint">{copy.similarHint}</p>
      </section>
    </section>
  );
}
