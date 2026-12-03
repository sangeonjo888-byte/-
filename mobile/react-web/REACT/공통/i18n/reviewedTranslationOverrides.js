/**
 * Reviewed Chinese translations for content that the runtime translator
 * returned with untranslated or corrupted fragments.
 * Array order for map descriptions: zh-CN, zh-TW.
 */
export const regionalFoodDescriptionsZh = {
  '막창구이': [
    '大邱烤猪肠：将处理好的猪肠先煮熟或预先烹调，再烤至金黄，常搭配大酱蘸料。',
    '大邱烤豬腸：將處理好的豬腸先煮熟或預先烹調，再烤至金黃，常搭配大醬沾醬。',
  ],
  '언양불고기': [
    '蔚阳式烤牛肉：将牛肉切细并调味，铺成薄片后烤熟。',
    '蔚陽式烤牛肉：將牛肉切細並調味，鋪成薄片後烤熟。',
  ],
  '어묵': [
    '鱼糕和萝卜在清淡的鳀鱼高汤中煮熟。',
    '魚糕和蘿蔔在清淡的鯷魚高湯中煮熟。',
  ],
  '감자전': [
    '土豆丝与淀粉混合后煎成香脆的土豆饼。',
    '馬鈴薯刨絲後與澱粉拌勻，再煎成香脆的馬鈴薯煎餅。',
  ],
  '쌀밥': [
    '白米饭是韩国餐桌上的主食，也产自京畿道利川、骊州等稻米产区。',
    '白飯是韓國餐桌上的主食，也產自京畿道利川、驪州等稻米產區。',
  ],
  '도토리묵': [
    '橡子凉粉搭配蔬菜和酱油调味汁，拌匀后清爽食用。',
    '橡子涼粉搭配蔬菜和醬油調味汁，拌勻後清爽食用。',
  ],
  '전주비빔밥': [
    '全州拌饭以多种蔬菜、黄豆芽凉粉和牛肉铺在米饭上，再拌入调味酱享用。',
    '全州拌飯以多種蔬菜、黃豆芽涼粉和牛肉鋪在米飯上，再拌入調味醬享用。',
  ],
  '홍어삼합': [
    '全罗南道的传统拼盘，将发酵鳐鱼、白切猪肉和熟成泡菜搭配食用。',
    '全羅南道的傳統拼盤，將發酵魟魚、白切豬肉和熟成泡菜搭配食用。',
  ],
  '황남빵': [
    '庆州风味红豆饼，以薄面皮包裹红豆馅烘烤而成。',
    '慶州風味紅豆餅，以薄麵皮包裹紅豆餡烘烤而成。',
  ],
  '삼겹살': [
    '烤五花肉常搭配蔬菜，并蘸麻油盐酱一起享用。',
    '烤五花肉常搭配蔬菜，並蘸麻油鹽醬一起享用。',
  ],
};

/** Return a reviewed translation for this exact recipe title, or undefined. */
export function reviewedCombinationTitleTranslation(language, text) {
  const canonical = String(text ?? '').trim().replace(/\s+/gu, ' ');
  if (!/^chocolate chip cookies?\s*(?:&|and)\s*milk$/iu.test(canonical)) return undefined;
  if (language === 'zh-CN') return '巧克力豆饼干和牛奶';
  if (language === 'zh-TW') return '巧克力豆餅乾和牛奶';
  return undefined;
}
