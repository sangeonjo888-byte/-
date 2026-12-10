import { useState } from 'react';
import bibimbapPhoto from '../../assets/food-finder-guide/bibimbap.png';
import dolsotPhoto from '../../assets/food-finder-guide/dolsot.jpg';
import janchiPhoto from '../../assets/food-finder-guide/janchi.jpg';
import sundubuPhoto from '../../assets/food-finder-guide/sundubu-jjigae.png';
import doenjangPhoto from '../../assets/food-finder-guide/doenjang-jjigae.jpg';
import { foodCategories } from '../../JS/음식 도감/foodCatalog.js';
import { translate } from '../공통/i18n/language.js';
import FoodCategoryIcon from '../음식도감/FoodCategoryIcon.jsx';
import { getFoodFinderResultGuideCopy, RecipeSteps, ResultPhoto } from './FoodFinderResultGuide.jsx';
import { getFoodFinderTutorialCopy, GuideTutorial, RecordAndReviewGuide, TutorialTabs } from './FoodFinderTutorial.jsx';
import kalguksuPhoto from '../../assets/guide-examples/kalguksu.webp';

const copyByLanguage = {
  ko: {
    titles: ['음식 탐색', '음식 정보 확인', '관심 표시와 리뷰'],
    browse: '종류별 찾기', name: '이름으로 찾기',
    kalguksu: '칼국수',
    search: '도감에서 ‘비빔밥’을 검색하면 음식 정보를 열 수 있어요.',
    interest: '프로필 메뉴에서 저장한 음식을 확인하세요.',
    review: '채소가 아삭하고 고추장이 잘 어울렸어요.',
  },
  en: {
    titles: ['Explore Dishes', 'View Dish Info', 'Records and Reviews'],
    browse: 'By category', name: 'By name',
    kalguksu: 'Kalguksu',
    search: 'Search for Bibimbap, then select it from the results.',
    interest: 'Find your saved dishes in the profile menu.',
    review: 'The vegetables were crisp and the gochujang went well with them.',
  },
  ja: {
    titles: ['料理を探す', '料理情報を見る', '記録とレビュー'],
    browse: '種類で探す', name: '名前で探す',
    kalguksu: 'カルグクス',
    search: '「ビビンバ」で検索し、結果から選びましょう。',
    interest: '保存した料理はプロフィールメニューで確認できます。',
    review: '野菜がシャキシャキしていて、コチュジャンとよく合いました。',
  },
  'zh-CN': {
    titles: ['探索美食', '查看菜品信息', '记录与评价'],
    browse: '按类别查找', name: '按名称查找',
    kalguksu: '韩式刀切面',
    search: '输入「拌饭」进行搜索，再从结果中选择。',
    interest: '在个人资料菜单中查看已收藏的菜品。',
    review: '蔬菜爽脆，和韩式辣酱很搭。',
  },
  'zh-TW': {
    titles: ['探索美食', '查看料理資訊', '紀錄與評論'],
    browse: '依類別查找', name: '依名稱查找',
    kalguksu: '韓式刀切麵',
    search: '輸入「拌飯」搜尋，再從結果中選擇。',
    interest: '在個人資料選單中查看已儲存的料理。',
    review: '蔬菜爽脆，和韓式辣醬很搭。',
  },
  vi: {
    titles: ['Khám phá món ăn', 'Xem thông tin món', 'Ghi lại và đánh giá'],
    browse: 'Theo danh mục', name: 'Theo tên',
    kalguksu: 'Mì cắt tay Hàn Quốc',
    search: 'Tìm cơm trộn bibimbap rồi chọn món trong kết quả.',
    interest: 'Xem các món đã lưu trong menu hồ sơ.',
    review: 'Rau giòn và rất hợp với tương ớt Hàn Quốc.',
  },
  th: {
    titles: ['สำรวจอาหาร', 'ดูข้อมูลอาหาร', 'บันทึกและรีวิว'],
    browse: 'ตามหมวดหมู่', name: 'ตามชื่อ',
    kalguksu: 'คัลกุกซู',
    search: 'ค้นหาบิบิมบับ แล้วเลือกเมนูนี้จากผลการค้นหา',
    interest: 'ดูอาหารที่บันทึกไว้ได้ในเมนูโปรไฟล์',
    review: 'ผักกรอบและเข้ากับโคชูจังได้ดี',
  },
  id: {
    titles: ['Jelajahi Hidangan', 'Lihat Info Hidangan', 'Catatan dan Ulasan'],
    browse: 'Menurut kategori', name: 'Menurut nama',
    kalguksu: 'Mi potong Korea',
    search: 'Cari Bibimbap, lalu pilih hidangan itu dari hasil pencarian.',
    interest: 'Lihat hidangan tersimpan di menu profil.',
    review: 'Sayurnya renyah dan cocok dengan gochujang.',
  },
};

const exampleRoutes = ['rice', 'noodles', 'soups'];
const exampleCategories = exampleRoutes.map(route => foodCategories.find(category => category.route === route));

function CategoryExample({ language, dishes, label }) {
  const [categoryIndex, setCategoryIndex] = useState(0);
  const selected = exampleCategories[categoryIndex];

  return (
    <div className="kf-encyclopedia-guide-example">
      <p>{translate('음식 분류를 고르고 목록을 살펴봐요.', language)}</p>
      <div className="kf-encyclopedia-guide-categories" role="group" aria-label={label}>
        {exampleCategories.map(({ route, icon, name }, index) => (
          <button key={route} type="button" aria-pressed={index === categoryIndex} onClick={() => setCategoryIndex(index)}>
            <FoodCategoryIcon icon={icon} />
            <span>{translate(name, language)}</span>
          </button>
        ))}
      </div>
      <h3 className="kf-encyclopedia-guide-label" aria-live="polite">
        {translate(selected.name, language)} · {translate('음식 목록', language)}
      </h3>
      <div className="kf-result-related kf-encyclopedia-guide-foods">
        {dishes[categoryIndex].map(({ name, photo }) => (
          <figure key={name}>
            <img src={photo} alt="" />
            <figcaption>{name}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

export default function EncyclopediaGuide({ language, guideToggle }) {
  const copy = copyByLanguage[language] ?? copyByLanguage.en;
  const tutorial = getFoodFinderTutorialCopy(language);
  const recipe = getFoodFinderResultGuideCopy(language);
  const name = translate('비빔밥', language);
  const dishes = [
    [{ name, photo: bibimbapPhoto }, { name: recipe.dolsot, photo: dolsotPhoto }],
    [{ name: recipe.janchi, photo: janchiPhoto }, { name: copy.kalguksu, photo: kalguksuPhoto }],
    [{ name: tutorial.name, photo: sundubuPhoto }, { name: tutorial.doenjang, photo: doenjangPhoto }],
  ];
  const activity = {
    ...tutorial,
    name,
    interest: translate('관심 목록', language),
    interestHelp: copy.interest,
    reviewExample: copy.review,
  };
  const stages = [
    <TutorialTabs title={copy.titles[0]} tabs={[copy.browse, copy.name]}>
      <CategoryExample language={language} dishes={dishes} label={copy.browse} />
      <div className="kf-result-guide kf-encyclopedia-guide-example">
        <p>{copy.search}</p>
        <div className="kf-encyclopedia-guide-search">
          <span>{name}</span>
          <strong>{translate('검색', language)}</strong>
        </div>
        <ResultPhoto name={name} resultLabel={translate('검색 결과', language)} />
      </div>
    </TutorialTabs>,
    <div className="kf-result-guide kf-encyclopedia-guide-info" tabIndex={0}>
      <ResultPhoto name={name} photo={bibimbapPhoto} />
      <section className="kf-result-copy">
        <h3>{recipe.descriptionTitle}</h3>
        <p>{recipe.description}</p>
      </section>
      <section className="kf-result-copy">
        <h3>{recipe.recipeTitle}</h3>
        <RecipeSteps steps={recipe.steps} />
      </section>
    </div>,
    <TutorialTabs title={copy.titles[2]} tabs={[tutorial.recordTab, tutorial.review]}>
      <RecordAndReviewGuide copy={activity} mode="record" photo={bibimbapPhoto} />
      <RecordAndReviewGuide copy={activity} mode="review" />
    </TutorialTabs>,
  ];

  return <GuideTutorial className="kf-encyclopedia-guide" language={language} copy={tutorial} titles={copy.titles} stages={stages} guideToggle={guideToggle} />;
}
