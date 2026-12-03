import { useId, useRef, useState } from 'react';
import comboPhoto from '../../assets/store-guide/dumpling-noodle-combo.jpg';
import noodlePhoto from '../../assets/store-guide/sari-gomtang.jpg';
import dumplingPhoto from '../../assets/store-guide/bibigo-dumplings.jpg';

const productPhotos = [noodlePhoto, dumplingPhoto];
const stepPhotos = [noodlePhoto, comboPhoto];
const actionIcons = [
  'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 1 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z',
  'M5 3h10l4 4v14H5zM15 3v4h4M8 11h8m-8 3h8m-8 3h5',
];

const guideCopy = {
  en: {
    tabs: ['Products', 'Steps', 'Save & Review'],
    intro: 'In Store, browse recommended combos or find one using a product you have.',
    name: 'Dumpling & beef broth noodles',
    products: ['Nongshim Sari Gomtang big bowl', 'Bibigo steamed dumplings'],
    quantity: '1 pack',
    navigation: ['Previous product', 'Next product'],
    step: 'Step',
    steps: ['Prepare the noodles as directed on the package.', 'Cook the dumplings through as directed, then add them to the noodle soup.'],
    reference: 'Product and finished dish photos for reference.',
    actions: [
      ['Save a combo', 'Save a combo you like and find it again in your saved list.'],
      ['Write a review', 'After trying a combo, rate it and share your experience.'],
    ],
    login: 'Sign in to save combos or write reviews.',
  },
  ko: {
    tabs: ['필요한 상품', '만드는 순서', '저장 및 리뷰'],
    intro: '편의점에서 추천 조합을 둘러보거나, 가지고 있는 상품으로 조합을 찾아보세요.',
    name: '만두곰탕면',
    products: ['농심 사리곰탕 큰사발컵', 'CJ 비비고 찐만두 4입'],
    quantity: '1팩',
    navigation: ['이전 상품', '다음 상품'],
    step: '단계',
    steps: ['포장지 안내대로 사리곰탕면을 준비하세요.', '만두를 포장지 안내대로 속까지 익힌 뒤 곰탕면 국물에 넣으세요.'],
    reference: '상품과 완성 음식 사진은 참고용입니다.',
    actions: [
      ['조합 저장', '마음에 드는 조합을 저장하고 저장 목록에서 다시 확인하세요.'],
      ['리뷰 작성', '조합을 먹어 본 뒤 별점과 후기를 남겨보세요.'],
    ],
    login: '조합 저장과 리뷰 작성은 로그인 후 이용할 수 있어요.',
  },
  ja: {
    tabs: ['必要な商品', '作り方', '保存・レビュー'],
    intro: 'コンビニ機能でおすすめの組み合わせを見たり、手持ちの商品から探したりできます。',
    name: '餃子入り牛骨スープ麺',
    products: ['農心 サリコムタン 大カップ', 'ビビゴ 蒸し餃子'],
    quantity: '1パック',
    navigation: ['前の商品', '次の商品'],
    step: '手順',
    steps: ['袋の表示に従って麺を作ります。', '表示どおりに餃子を中まで加熱し、麺のスープに加えます。'],
    reference: '商品と完成品の写真は参考です。',
    actions: [
      ['組み合わせを保存', '気に入った組み合わせを保存し、保存一覧で確認できます。'],
      ['レビューを書く', '試した組み合わせを評価し、感想を残せます。'],
    ],
    login: '保存やレビューにはログインが必要です。',
  },
  'zh-CN': {
    tabs: ['所需商品', '制作步骤', '收藏与评价'],
    intro: '在便利店功能中浏览推荐搭配，或用手头的商品查找搭配。',
    name: '饺子牛骨汤面',
    products: ['农心牛骨汤面大杯', '必品阁蒸饺'],
    quantity: '1包',
    navigation: ['上一件商品', '下一件商品'],
    step: '步骤',
    steps: ['按包装说明准备汤面。', '按包装说明将饺子彻底加热，再放入面汤。'],
    reference: '商品和成品照片仅供参考。',
    actions: [
      ['收藏搭配', '收藏喜欢的搭配，之后可在收藏列表中查看。'],
      ['发表评价', '试吃后留下评分和感想。'],
    ],
    login: '请登录后收藏搭配或发表评价。',
  },
  'zh-TW': {
    tabs: ['所需商品', '製作步驟', '收藏與評價'],
    intro: '在便利商店功能中瀏覽推薦搭配，或使用手邊商品尋找搭配。',
    name: '蒸餃牛骨湯麵',
    products: ['農心牛骨湯麵大杯', '必品閣蒸餃'],
    quantity: '1包',
    navigation: ['上一件商品', '下一件商品'],
    step: '步驟',
    steps: ['依包裝說明準備湯麵。', '依包裝說明將蒸餃徹底加熱，再放入麵湯。'],
    reference: '商品和成品照片僅供參考。',
    actions: [
      ['收藏搭配', '收藏喜歡的搭配，之後可在收藏清單中查看。'],
      ['撰寫評價', '品嚐後留下評分和心得。'],
    ],
    login: '登入後即可收藏搭配或撰寫評價。',
  },
  vi: {
    tabs: ['Sản phẩm', 'Cách làm', 'Lưu & đánh giá'],
    intro: 'Mở mục Cửa hàng để xem gợi ý hoặc tìm món kết hợp từ sản phẩm bạn có.',
    name: 'Mì nước xương bò với bánh xếp',
    products: ['Mì ly lớn Nongshim Sari Gomtang', 'Bánh xếp hấp Bibigo'],
    quantity: '1 gói',
    navigation: ['Sản phẩm trước', 'Sản phẩm sau'],
    step: 'Bước',
    steps: ['Chuẩn bị mì theo hướng dẫn trên bao bì.', 'Nấu bánh xếp chín kỹ theo hướng dẫn, rồi cho vào nước mì.'],
    reference: 'Ảnh sản phẩm và thành phẩm chỉ để tham khảo.',
    actions: [
      ['Lưu món kết hợp', 'Lưu món bạn thích để xem lại trong danh sách đã lưu.'],
      ['Viết đánh giá', 'Sau khi thử, hãy chấm điểm và chia sẻ cảm nhận.'],
    ],
    login: 'Đăng nhập để lưu món hoặc viết đánh giá.',
  },
  th: {
    tabs: ['สินค้า', 'วิธีทำ', 'บันทึกและรีวิว'],
    intro: 'ดูชุดแนะนำในเมนูร้านสะดวกซื้อ หรือค้นหาชุดจากสินค้าที่คุณมี',
    name: 'บะหมี่ซุปกระดูกวัวใส่เกี๊ยว',
    products: ['บะหมี่ซารีกมทังถ้วยใหญ่ นงชิม', 'เกี๊ยวนึ่งบีบีโก'],
    quantity: '1 แพ็ก',
    navigation: ['สินค้าก่อนหน้า', 'สินค้าถัดไป'],
    step: 'ขั้นตอน',
    steps: ['เตรียมบะหมี่ตามคำแนะนำบนบรรจุภัณฑ์', 'ทำเกี๊ยวให้สุกทั่วตามคำแนะนำ แล้วใส่ลงในน้ำซุปบะหมี่'],
    reference: 'ภาพสินค้าและอาหารสำเร็จใช้ประกอบเท่านั้น',
    actions: [
      ['บันทึกชุดที่ชอบ', 'บันทึกชุดที่ชอบแล้วเปิดดูอีกครั้งจากรายการที่บันทึกไว้'],
      ['เขียนรีวิว', 'ให้คะแนนและเล่าประสบการณ์หลังจากลองชิม'],
    ],
    login: 'เข้าสู่ระบบเพื่อบันทึกชุดหรือเขียนรีวิว',
  },
  id: {
    tabs: ['Produk', 'Cara buat', 'Simpan & ulas'],
    intro: 'Di Minimarket, lihat rekomendasi atau cari kombinasi dari produk yang Anda punya.',
    name: 'Mi kuah kaldu sapi dengan pangsit',
    products: ['Nongshim Sari Gomtang mangkuk besar', 'Pangsit kukus Bibigo'],
    quantity: '1 kemasan',
    navigation: ['Produk sebelumnya', 'Produk berikutnya'],
    step: 'Langkah',
    steps: ['Siapkan mi sesuai petunjuk pada kemasan.', 'Masak pangsit hingga matang sesuai petunjuk, lalu masukkan ke kuah mi.'],
    reference: 'Foto produk dan hidangan jadi hanya sebagai referensi.',
    actions: [
      ['Simpan kombinasi', 'Simpan kombinasi favorit dan buka lagi dari daftar tersimpan.'],
      ['Tulis ulasan', 'Setelah mencoba, beri nilai dan bagikan pengalaman Anda.'],
    ],
    login: 'Masuk untuk menyimpan kombinasi atau menulis ulasan.',
  },
};

export default function StoreComboGuide({ language }) {
  const copy = guideCopy[language] ?? guideCopy.en;
  const id = useId();
  const track = useRef(null);
  const [selection, setSelection] = useState(null);
  const [productIndex, setProductIndex] = useState(0);
  const activeTab = selection ?? 0;

  function handleTabKey(event) {
    const count = copy.tabs.length;
    const positions = { ArrowLeft: (activeTab + count - 1) % count, ArrowRight: (activeTab + 1) % count, Home: 0, End: count - 1 };
    if (!Object.hasOwn(positions, event.key)) return;
    const next = positions[event.key];
    event.preventDefault();
    setSelection(next);
    event.currentTarget.querySelectorAll('button')[next].focus({ preventScroll: true });
  }

  function moveProduct(direction) {
    const scroller = track.current;
    const next = Math.min(productPhotos.length - 1, Math.max(0, productIndex + direction));
    scroller.scrollTo({
      left: scroller.clientWidth * next,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  const panelProps = index => ({
    id: id + '-panel-' + index,
    role: 'tabpanel',
    'aria-labelledby': id + '-tab-' + index,
    hidden: activeTab !== index,
    tabIndex: 0,
  });

  return (
    <div className="kf-entry__store-guide" data-tab-transition={selection !== null || undefined}>
      <p className="kf-entry__store-guide-intro">{copy.intro}</p>
      <div className="kf-entry__store-guide-tabs" role="tablist" aria-label={copy.name} onKeyDown={handleTabKey}>
        {copy.tabs.map((title, index) => (
          <button key={index} type="button" role="tab" id={id + '-tab-' + index}
            aria-controls={id + '-panel-' + index} aria-selected={activeTab === index}
            tabIndex={activeTab === index ? 0 : -1} onClick={() => setSelection(index)}>{title}</button>
        ))}
      </div>
      <div className="kf-entry__store-guide-panel" {...panelProps(0)}>
        <figure className="kf-entry__store-guide-hero">
          <img src={comboPhoto} alt="" />
          <figcaption>{copy.name}</figcaption>
        </figure>
        <div className="kf-entry__store-guide-track" ref={track} tabIndex={0} role="group" aria-label={copy.tabs[0]}
          onScroll={event => {
            const { clientWidth, scrollLeft } = event.currentTarget;
            if (clientWidth) setProductIndex(Math.min(productPhotos.length - 1, Math.max(0, Math.round(scrollLeft / clientWidth))));
          }}>
          {copy.products.map((name, index) => (
            <figure key={productPhotos[index]}>
              <img src={productPhotos[index]} alt="" />
              <figcaption>{name}<small>{copy.quantity}</small></figcaption>
            </figure>
          ))}
        </div>
        <div className="kf-entry__store-guide-controls">
          <button type="button" aria-label={copy.navigation[0]} disabled={productIndex === 0} onClick={() => moveProduct(-1)}>‹</button>
          <span role="status">{productIndex + 1} / {productPhotos.length}</span>
          <button type="button" aria-label={copy.navigation[1]} disabled={productIndex === productPhotos.length - 1} onClick={() => moveProduct(1)}>›</button>
        </div>
      </div>
      <div className="kf-entry__store-guide-panel" {...panelProps(1)}>
        <h3 className="kf-entry__store-guide-recipe-name">{copy.name}</h3>
        {copy.steps.map((step, index) => (
          <div className="kf-entry__store-guide-step" key={stepPhotos[index]}>
            <img src={stepPhotos[index]} alt="" />
            <div>
              <h4>{copy.step} {index + 1}</h4>
              <p>{step}</p>
            </div>
          </div>
        ))}
        <small>{copy.reference}</small>
      </div>
      <div className="kf-entry__store-guide-panel" {...panelProps(2)}>
        {copy.actions.map(([title, description], index) => (
          <div className="kf-entry__store-guide-action" key={actionIcons[index]}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={actionIcons[index]} /></svg>
            <div><h3>{title}</h3><p>{description}</p></div>
          </div>
        ))}
        <small>{copy.login}</small>
      </div>
    </div>
  );
}
