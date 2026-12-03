const localizedUnits = {"zh-CN": {"작은술": "茶匙", "큰술": "汤匙", "컵": "杯", "개": "个", "봉": "袋", "비율": "比例", "샷": "份", "스쿱": "勺", "인분": "人份", "장": "片", "조각": "块", "줄": "条", "캔": "罐", "팩": "包", "포": "袋", "포장": "包装"}, "zh-TW": {"작은술": "茶匙", "큰술": "湯匙", "컵": "杯", "개": "個", "봉": "袋", "비율": "比例", "샷": "份", "스쿱": "勺", "인분": "人份", "장": "片", "조각": "塊", "줄": "條", "캔": "罐", "팩": "包", "포": "袋", "포장": "包裝"}, "vi": {"작은술": "thìa cà phê", "큰술": "thìa canh", "컵": "cốc", "개": "cái", "봉": "gói", "비율": "tỷ lệ", "샷": "shot", "스쿱": "muỗng", "인분": "khẩu phần", "장": "lát", "조각": "miếng", "줄": "cuộn", "캔": "lon", "팩": "gói", "포": "gói", "포장": "gói"}, "th": {"작은술": "ช้อนชา", "큰술": "ช้อนโต๊ะ", "컵": "ถ้วย", "개": "ชิ้น", "봉": "ถุง", "비율": "อัตราส่วน", "샷": "ช็อต", "스쿱": "สกูป", "인분": "ที่", "장": "แผ่น", "조각": "ชิ้น", "줄": "ม้วน", "캔": "กระป๋อง", "팩": "แพ็ก", "포": "ซอง", "포장": "บรรจุภัณฑ์"}, "id": {"작은술": "sdt", "큰술": "sdm", "컵": "cangkir", "개": "buah", "봉": "bungkus", "비율": "rasio", "샷": "shot", "스쿱": "sendok", "인분": "porsi", "장": "lembar", "조각": "potong", "줄": "gulung", "캔": "kaleng", "팩": "pak", "포": "saset", "포장": "kemasan"}};
// 레시피의 수량·DB 값은 바꾸지 않고 영어 화면의 단위만 표시합니다.
const englishUnits = {
  작은술: ['tsp', 'tsp'], 큰술: ['tbsp', 'tbsp'], 컵: ['cup', 'cups'],
  개: ['piece', 'pieces'], 봉: ['bag', 'bags'], 비율: ['ratio', 'ratio'],
  샷: ['shot', 'shots'], 스쿱: ['scoop', 'scoops'], 인분: ['serving', 'servings'],
  장: ['slice', 'slices'], 조각: ['piece', 'pieces'], 줄: ['roll', 'rolls'],
  캔: ['can', 'cans'], 팩: ['pack', 'packs'], 포: ['sachet', 'sachets'],
  포장: ['package', 'packages'],
};

export function recipeUnitLabel(unit, quantity, language) {
  if (typeof unit !== 'string') return unit ?? '';
  if (language === 'ja') return ({ 작은술: '小さじ', 큰술: '大さじ', 컵: 'カップ', 개: '個', 봉: '袋', 비율: '比率', 샷: 'ショット', 스쿱: 'スクープ', 인분: '人分', 장: '枚', 조각: '切れ', 줄: '本', 캔: '缶', 팩: 'パック', 포: '袋', 포장: '包装' })[unit.trim()] || unit;
  if (localizedUnits[language]) return localizedUnits[language][unit.trim()] || unit;
  if (language !== 'en') return unit;
  const label = englishUnits[unit.trim()];
  if (!label) return unit;
  return label[Number(quantity) === 1 ? 0 : 1];
}
