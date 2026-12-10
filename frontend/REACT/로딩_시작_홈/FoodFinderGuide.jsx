const topics = [
  { id: 'search', icon: 'M8 6l2-3h4l2 3M6 6h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Z M15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z' },
  { id: 'match', icon: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z M7 9l1.5 1.5L11 8m2 1h4m-4 6h4m-9 0h.01' },
  { id: 'result', icon: 'M12 6c-2.7-2-5.3-2-9-1v14c3.7-1 6.3-1 9 1 2.7-2 5.3-2 9-1V5c-3.7-1-6.3-1-9 1Zm0 0v14M6 9h3m-3 4h3m6-4h3m-3 4h3' },
  { id: 'review', icon: 'M20 11V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2v3l4-3h1m-5-9h8m-8 4h4m3 5 4-4 2 2-4 4-3 1 1-3Z' },
];

const labels = {
  ko: [['음식 찾기', '사진·특징 입력'], ['후보 선택', '후보·추가 질문'], ['결과 확인', '음식 정보·조리법'], ['관심 표시와 리뷰', '먹고 싶어요·먹어봤어요']],
  en: [['Find Food', 'Photo or description'], ['Pick a Match', 'Matches & questions'], ['View Results', 'Dish info and recipes'], ['Save & Review', 'Favorites & experiences']],
  ja: [['料理を探す', '写真・特徴を入力'], ['候補を選ぶ', '候補と追加質問'], ['結果を見る', '料理情報・作り方'], ['記録・レビュー', '気になる料理・感想']],
  'zh-CN': [['查找美食', '上传照片或输入特征'], ['选择候选', '候选菜品与追加问题'], ['查看结果', '菜品信息与做法'], ['记录与评价', '收藏与体验记录']],
  'zh-TW': [['尋找美食', '上傳照片或輸入特徵'], ['選擇候選', '候選菜色與追加問題'], ['查看結果', '料理資訊與做法'], ['記錄與評論', '收藏與體驗記錄']],
  vi: [['Tìm món ăn', 'Ảnh hoặc mô tả'], ['Chọn món phù hợp', 'Món gợi ý và câu hỏi bổ sung'], ['Xem kết quả', 'Thông tin và cách làm'], ['Lưu và đánh giá', 'Món yêu thích và trải nghiệm']],
  th: [['ค้นหาอาหาร', 'รูปภาพหรือคำอธิบาย'], ['เลือกอาหารที่ตรงกัน', 'รายการแนะนำและคำถามเพิ่มเติม'], ['ดูผลการค้นหา', 'ข้อมูลอาหารและวิธีทำ'], ['บันทึกและรีวิว', 'รายการโปรดและประสบการณ์']],
  id: [['Cari Makanan', 'Foto atau ciri makanan'], ['Pilih Kandidat', 'Kandidat & pertanyaan'], ['Lihat Hasil', 'Info hidangan dan resep'], ['Simpan & Ulas', 'Favorit & pengalaman']],
};

export function getFoodFinderGuideLabels(language) {
  return labels[language] ?? labels.en;
}

export default function FoodFinderGuide({ language, onOpenTopic }) {
  const copy = getFoodFinderGuideLabels(language);

  return (
    <ul className="kf-entry__food-finder-topics">
      {topics.map(({ id, icon }, index) => {
        const [title, description] = copy[index];
        const available = id !== 'review';
        return (
          <li key={id}>
            <button type="button" aria-disabled={!available || undefined} tabIndex={available ? undefined : -1}
              onClick={available ? () => onOpenTopic(id) : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
              <span className="kf-entry__food-finder-topic-arrow" aria-hidden="true">›</span>
              <span className="kf-entry__food-finder-topic-copy">
                <span className="kf-entry__food-finder-topic-title" translate="no">{title}</span>
                <span className="kf-entry__food-finder-topic-description" translate="no">{description}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
