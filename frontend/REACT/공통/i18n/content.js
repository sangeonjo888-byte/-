import { useEffect, useState } from 'react';
import { api } from '../../../JS/공통/backendApi.js';
import { translate, useLanguage } from './language.js';
import { reviewedCombinationTitleTranslation } from './reviewedTranslationOverrides.js';
import { reviewedJapaneseComboDetailTranslation } from './reviewedJapaneseComboDetails.js';
import {
  getConvenienceStoreChineseTitle,
  getConvenienceStoreJapaneseTranslation,
  getConvenienceStoreReviewedTranslation,
} from './reviewedStoreTranslations.js';
import { requestTranslation } from './translationRequestQueue.js';

// 모델이 상품과 재료를 바꾼 사례에는 검수한 번역을 우선 적용합니다.
const reviewedLanguages = ['ja', 'zh-CN', 'zh-TW', 'vi', 'th', 'id'];
const reviewedRows = new Map([["Banana latte", "バナナラテ", "香蕉拿铁", "香蕉拿鐵", "Latte chuối", "บานาน่าลาเต้", "Latte pisang"],
  ["An iced latte made with banana milk and hazelnut coffee.", "バナナミルクとヘーゼルナッツコーヒーで作るアイスラテ。", "用香蕉牛奶和榛子咖啡制成的冰拿铁。", "用香蕉牛奶和榛果咖啡調成的冰拿鐵。", "Latte đá pha từ sữa vị chuối và cà phê hạt phỉ.", "ลาเต้เย็นที่ทำจากนมรสกล้วยและกาแฟเฮเซลนัต", "Latte dingin dari susu rasa pisang dan kopi hazelnut."],
  ["Delafé large ice cup", "デラフェ大カップ氷", "德拉菲大杯冰块", "德拉菲大杯冰塊", "Ly đá cỡ lớn Delafé", "แก้วน้ำแข็งขนาดใหญ่เดลาเฟ", "Gelas es ukuran besar Delafé"],
  ["Lotte Cantata Hazelnut Coffee", "ロッテ カンタータ ヘーゼルナッツコーヒー", "乐天康塔塔榛子咖啡", "樂天康塔塔榛果咖啡", "Cà phê hạt phỉ Lotte Cantata", "กาแฟเฮเซลนัตล็อตเต้คันตาตา", "Kopi hazelnut Lotte Cantata"],
  ["Binggrae Banana Flavored Milk", "ビングレ バナナ風味ミルク", "宾格瑞香蕉味牛奶", "賓格瑞香蕉風味牛奶", "Sữa vị chuối Binggrae", "นมรสกล้วยบิงกือเร", "Susu rasa pisang Binggrae"],
  ["Jenico Cheese Party mozzarella", "ジェニコ チーズパーティー モッツァレラ", "杰尼科芝士派对马苏里拉奶酪", "傑尼科起司派對莫札瑞拉起司", "Phô mai mozzarella Jenico Cheese Party", "มอสซาเรลลาชีสปาร์ตี้ Jenico", "Keju mozzarella Cheese Party Jenico"],
  ["Lotte Cantata Hazelnut Coffee", "ロッテ カンタータ ヘーゼルナッツコーヒー", "乐天康塔塔榛子咖啡", "樂天康塔塔榛果咖啡", "Cà phê hạt phỉ Lotte Cantata", "กาแฟเฮเซลนัตล็อตเต้คันตาตา", "Kopi hazelnut Lotte Cantata"],
  ["Buldak tuna risotto", "ブルダックツナリゾット", "火辣鸡金枪鱼烩饭", "韓式辣雞鮪魚燉飯", "Cơm risotto cá ngừ vị Buldak", "รีซอตโตทูน่าบูลดัก", "Risotto tuna Buldak"],
  ["Chocolate chip cookies & milk", "チョコチップクッキーとミルク", "巧克力豆饼干和牛奶", "巧克力豆餅乾和牛奶", "Bánh quy chocolate chip và sữa", "คุกกี้ช็อกโกแลตชิปกับนม", "Kue chocolate chip dan susu"],
  ["Pour banana milk over the ice.", "氷にバナナミルクを注ぎます。", "将香蕉牛奶倒在冰块上。", "將香蕉牛奶倒在冰塊上。", "Rót sữa vị chuối lên đá.", "เทนมรสกล้วยลงบนน้ำแข็ง", "Tuang susu rasa pisang ke atas es."],
  ["Stir in hazelnut coffee a little at a time and adjust to taste.", "ヘーゼルナッツコーヒーを少しずつ混ぜ、好みの味に調整します。", "分次加入榛果咖啡，搅拌并按口味调整用量。", "分次加入榛果咖啡，攪拌並依口味調整用量。", "Thêm từng ít cà phê hạt phỉ, khuấy đều và điều chỉnh theo khẩu vị.", "ค่อย ๆ เติมกาแฟเฮเซลนัตทีละน้อย คนให้เข้ากัน แล้วปรับตามชอบ", "Tambahkan kopi hazelnut sedikit demi sedikit sambil diaduk, lalu sesuaikan dengan selera."]].map(([source, ...values]) => [source, values]));

const reviewedJapanese = new Map([["Nongshim Kimchi Bowl Noodle Soup", "農心 キムチサバル麺"], ["Ottogi Jin Jjamppong cup", "オットギ ジンチャンポン カップ"], ["Nongshim Noodle Fit Yukgaejang", "農心 ヌードルフィット ユッケジャン"], ["Sajo canned tuna", "サジョ ツナ缶"], ["Bibigo stir-fried kimchi", "bibigo 炒めキムチ"], ["Pulmuone all-purpose bibim sauce", "プルムウォン 万能ビビンソース"], ["Tuna & kimchi mixed noodles", "ツナとキムチの混ぜ麺"], ["Nongshim Noodle Fit Yukgaejang + Sajo canned tuna + Bibigo stir-fried kimchi + Pulmuone all-purpose bibim sauce", "農心 ヌードルフィット ユッケジャン ＋ サジョ ツナ缶 ＋ bibigo 炒めキムチ ＋ プルムウォン 万能ビビンソース"], ["Cook only the noodles and rinse in cold water. Add drained tuna, stir-fried kimchi and bibim sauce, then mix.", "麺だけをゆで、冷水ですすぎます。汁気を切ったツナ、炒めキムチ、ビビンソースを加えて混ぜます。"], ["Buldak noodles with tuna mayo rice and melted cheese.", "ブルダック麺にツナマヨおにぎりと溶けたチーズを合わせた料理です。"], ["Samyang Buldak noodle cup", "三養 ブルダックカップ麺"], ["Tuna mayo triangle rice ball", "ツナマヨ三角おにぎり"], ["Seoul Milk cheddar slices", "ソウルミルク チェダースライス"], ["Jenico Cheese Party mozzarella", "ジェニコ チーズパーティー モッツァレラ"], ["Prepare the Buldak noodles as directed, drain as instructed and mix in the sauce to taste.", "ブルダック麺を袋の表示どおりにゆで、湯切りしてからソースを好みの量混ぜます。"], ["Put the noodles and crumbled tuna mayo rice ball in a microwave-safe bowl.", "麺と崩したツナマヨおにぎりを電子レンジ対応の器に入れます。"], ["Top with cheddar and mozzarella, heat in short bursts until melted and add the included garnish.", "チェダーとモッツァレラをのせ、短時間ずつ加熱してチーズを溶かし、付属のふりかけをかけます。"]]);

for (const [source, ...values] of [["Kimchi udon", "キムチうどん", "泡菜乌冬面", "泡菜烏龍麵", "Udon kimchi", "อูด้งกิมจิ", "Udon kimchi"], ["Fresh udon and instant noodles in a tangy kimchi broth.", "酸味のあるキムチスープに、生うどんとインスタント麺を合わせた料理です。", "在酸爽的泡菜汤中加入鲜乌冬面和方便面。", "在酸香的泡菜湯中加入新鮮烏龍麵和泡麵。", "Udon tươi và mì ăn liền trong nước dùng kimchi chua dịu.", "เส้นอูด้งสดและบะหมี่กึ่งสำเร็จรูปในน้ำซุปกิมจิรสเปรี้ยว", "Udon segar dan mi instan dalam kuah kimchi yang asam segar."], ["Nongshim Kimchi Bowl Noodle Soup", "農心 キムチサバル麺", "农心泡菜碗面", "農心泡菜碗麵", "Mì tô kimchi Nongshim", "บะหมี่ถ้วยกิมจิ Nongshim", "Mi mangkuk kimchi Nongshim"], ["Nongshim Saeng Saeng Udon big cup", "農心 センセンうどん 大カップ", "农心鲜乌冬面大杯装", "農心鮮烏龍麵大杯裝", "Udon Saeng Saeng Nongshim cốc lớn", "อูด้ง Saeng Saeng Nongshim ถ้วยใหญ่", "Udon Saeng Saeng Nongshim cup besar"], ["Omori kimchi stew ramen", "オモリ キムチチゲラーメン", "大森泡菜炖拉面", "大森泡菜燉拉麵", "Mì ramen canh kimchi Omori", "ราเมนซุปกิมจิ Omori", "Ramen kuah kimchi Omori"], ["Prepare the kimchi cup noodles as directed and cook the udon noodles separately in hot water.", "キムチカップ麺をパッケージの表示どおりに用意し、うどんは別に熱湯でゆでます。", "按照包装说明准备泡菜杯面，并另外用热水煮乌冬面。", "依照包裝說明準備泡菜杯麵，並另外用熱水煮烏龍麵。", "Chuẩn bị mì ly kimchi theo hướng dẫn và luộc riêng udon trong nước nóng.", "เตรียมบะหมี่ถ้วยกิมจิตามคำแนะนำ และต้มเส้นอูด้งแยกในน้ำร้อน", "Siapkan mi cup kimchi sesuai petunjuk dan masak udon secara terpisah dalam air panas."], ["Transfer the kimchi noodles and broth to a large bowl and stir in the drained udon.", "キムチ麺とスープを大きな器に移し、水気を切ったうどんを加えて混ぜます。", "将泡菜面和汤倒入大碗，加入沥干的乌冬面拌匀。", "將泡菜麵和湯倒入大碗，加入瀝乾的烏龍麵拌勻。", "Cho mì kimchi và nước dùng vào tô lớn, thêm udon đã để ráo rồi trộn đều.", "เทบะหมี่กิมจิและน้ำซุปลงในชามใหญ่ ใส่เส้นอูด้งที่สะเด็ดน้ำแล้วคนให้เข้ากัน", "Pindahkan mi kimchi dan kuah ke mangkuk besar, lalu masukkan udon yang telah ditiriskan dan aduk."]]) reviewedRows.set(source, values);

function reviewedTranslation(language, text) {
  const canonical = String(text ?? '').trim().replace(/\s+/gu, ' ');
  const reviewedCombinationTitle = reviewedCombinationTitleTranslation(language, canonical);
  if (reviewedCombinationTitle) return reviewedCombinationTitle;
  const reviewedStoreTitle = getConvenienceStoreChineseTitle(canonical, language);
  if (reviewedStoreTitle) return reviewedStoreTitle;
  const row = reviewedRows.get(canonical)
    || (language === 'ja' && reviewedJapanese.get(text));
  if (row) return Array.isArray(row) ? row[reviewedLanguages.indexOf(language)] : row;
  const reviewedStoreContent = getConvenienceStoreReviewedTranslation(canonical, language);
  if (reviewedStoreContent) return reviewedStoreContent;
  const reviewedStoreName = getConvenienceStoreJapaneseTranslation(canonical, language);
  if (reviewedStoreName) return reviewedStoreName;
  const reviewedComboDetail = reviewedJapaneseComboDetailTranslation(language, canonical);
  if (reviewedComboDetail) return reviewedComboDetail;
  if (language === 'zh-CN' && /lotte\s+cantata\s+(?:hazelnut|chestnut)\s+coffee/i.test(canonical)) return '乐天康塔塔榛子咖啡';
  if (language === 'zh-TW' && /lotte\s+cantata\s+(?:hazelnut|chestnut)\s+coffee/i.test(canonical)) return '樂天康塔塔榛果咖啡';
  return undefined;
}

function keepsRatios(source, result) {
  const ratios = value => value.normalize('NFKC').match(/\b\d+(?::\d+)+\b/g) || [];
  return ratios(source).every(ratio => ratios(result).includes(ratio));
}

const translations = new Map();
const waiting = new Map();
const listeners = new Set();
function cacheKey(language, text) {
  return JSON.stringify([language, text]);
}

function batches(texts) {
  const groups = [];
  let group = [];
  let length = 0;
  for (const text of texts) {
    // The localization API accepts up to 24 items; product dropdowns may
    // contain more than a hundred names, so avoid serializing dozens of tiny requests.
    if (group.length === 24 || length + text.length > 6000) {
      groups.push(group);
      group = [];
      length = 0;
    }
    group.push(text);
    length += text.length;
  }
  if (group.length) groups.push(group);
  return groups;
}

async function translateContent(language, texts) {
  const pending = texts.filter(text => {
    const key = cacheKey(language, text);
    return !translations.has(key) && !waiting.has(key);
  });
  for (const group of batches(pending)) {
    const job = (async () => {
      if (document.documentElement.lang !== language) return;
      async function translateGroup(items) {
        try {
          const result = await requestTranslation(() => api('/localization', {
            method: 'POST', json: { language, texts: items }, signal: AbortSignal.timeout(210000)
          }));
          if (!Array.isArray(result?.translations) || result.translations.length !== items.length) {
            const error = new Error('Invalid translation response');
            error.recoverableBatch = true;
            throw error;
          }
          const values = items.map((text, index) => {
            const translated = result.translations[index];
            if (typeof translated !== 'string' || !translated.trim() || !keepsRatios(text, translated)) {
              const error = new Error('Translation changed a source value');
              error.recoverableBatch = true;
              throw error;
            }
            return [cacheKey(language, text), translated];
          });
          values.forEach(([key, translated]) => translations.set(key, translated));
          listeners.forEach(notify => notify());
          return true;
        } catch (error) {
          // Retry/split invalid translation content only. Never fan out HTTP
          // overload responses (429/503) into many requests.
          if (items.length > 1 && (error?.status === 422 || error?.recoverableBatch)) {
            const middle = Math.ceil(items.length / 2);
            const firstHalf = await translateGroup(items.slice(0, middle));
            const secondHalf = await translateGroup(items.slice(middle));
            return firstHalf && secondHalf;
          }
          if (error?.recoverableBatch) return false;
          throw error;
        }
      }

      const complete = await translateGroup(group);
      if (!complete && group.some(text => !translations.has(cacheKey(language, text)))) {
        throw new Error('Some translations are unavailable');
      }
    })().finally(() => group.forEach(text => waiting.delete(cacheKey(language, text))));
    group.forEach(text => waiting.set(cacheKey(language, text), job));
    job.catch(() => {});
  }
  const outcomes = await Promise.allSettled(texts.map(text => waiting.get(cacheKey(language, text))));
  if (outcomes.some(outcome => outcome.status === 'rejected')) throw new Error('Translation unavailable');
}

export function useTranslatedContent(texts, enabled = true) {
  const language = useLanguage();
  const key = JSON.stringify(enabled && language !== 'ko'
    ? [...new Set(texts.filter(text => typeof text === 'string' && text.trim() && text.length <= 1600 && !reviewedTranslation(language, text)))]
    : []);
  const [state, setState] = useState({});
  const [, refresh] = useState(0);
  useEffect(() => {
    const notify = () => refresh(value => value + 1);
    listeners.add(notify);
    return () => listeners.delete(notify);
  }, []);
  useEffect(() => {
    const wanted = JSON.parse(key);
    if (!wanted.length || wanted.every(text => translations.has(cacheKey(language, text)))) return;
    let active = true;
    setState({ key, language, status: 'loading' });
    translateContent(language, wanted).then(() => {
      if (active) setState({ key, language, status: 'ready' });
    }).catch(() => {
      if (active) setState({ key, language, status: 'error' });
    });
    return () => { active = false; };
  }, [key, language]);
  const relevant = state.key === key && state.language === language;
  return {
    text: source => reviewedTranslation(language, source) || translations.get(cacheKey(language, source)) || source,
    status: relevant && state.status === 'loading' ? translate('번역된 내용을 불러오는 중이에요.', language)
      : relevant && state.status === 'error' ? translate('번역을 불러오지 못해 원문을 표시하고 있어요.', language) : ''
  };
}
