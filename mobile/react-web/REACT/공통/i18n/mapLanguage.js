import { readLanguage, translate } from './language.js';
import { sharedTranslation } from './locales.js';

const koreanInitials = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const koreanVowels = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const koreanFinals = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'p', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];

function romanizeKorean(value) {
  const syllables = [...value].map(character => {
    const code = character.codePointAt(0) - 0xac00;
    if (code < 0 || code > 11171) return null;
    return { initial: Math.floor(code / 588), vowel: Math.floor((code % 588) / 28), final: code % 28 };
  });
  return [...value].map((character, index) => {
    const syllable = syllables[index];
    if (!syllable) return character;
    const previous = syllables[index - 1];
    let initial = koreanInitials[syllable.initial];
    if (syllable.initial === 5 && previous && [4, 6, 21].includes(previous.final)) initial = 'n';
    const final = koreanFinals[syllable.final];
    return initial + koreanVowels[syllable.vowel] + final;
  }).join('');
}

function localizedRegionName(value, language) {
  // Use the same frontend localization pipeline as map controls and dynamic
  // food content. This queues unmapped Korean district names for translation;
  // localizeMap reruns when the translation-ready event fires.
  const translated = translate(value, language);
  if (translated !== value) return translated;
  const reviewedProvince = provinceLabelsByLanguage[language]?.[value];
  if (reviewedProvince) return reviewedProvince;
  const reviewed = sharedTranslation(value, value, language);
  if (reviewed) return reviewed;
  const suffix = value.match(/(시|군|구)$/u)?.[1];
  const base = suffix ? value.slice(0, -suffix.length) : value;
  const romanized = romanizeKorean(base).replace(/(^|[\s-])([a-z])/gu, (_, boundary, letter) => boundary + letter.toUpperCase());
  const suffixText = { 시: '-si', 군: '-gun', 구: '-gu' }[suffix] || '';
  return romanized + suffixText;
}

const provinceLabelsByLanguage = {
  en: {
    '서울특별시':'Seoul','부산광역시':'Busan','대구광역시':'Daegu','인천광역시':'Incheon',
    '광주광역시':'Gwangju','대전광역시':'Daejeon','울산광역시':'Ulsan','세종특별자치시':'Sejong',
    '경기도':'Gyeonggi','강원특별자치도':'Gangwon','충청북도':'Chungbuk','충청남도':'Chungnam',
    '전북특별자치도':'Jeonbuk','전라남도':'Jeonnam','경상북도':'Gyeongbuk','경상남도':'Gyeongnam','제주특별자치도':'Jeju'
  },
  ko: {
    '서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천',
    '광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종',
    '경기도':'경기','강원특별자치도':'강원','충청북도':'충북','충청남도':'충남',
    '전북특별자치도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주'
  },
  ja: {
    '서울특별시':'ソウル','부산광역시':'釜山','대구광역시':'大邱','인천광역시':'仁川',
    '광주광역시':'光州','대전광역시':'大田','울산광역시':'蔚山','세종특별자치시':'世宗',
    '경기도':'京畿','강원특별자치도':'江原','충청북도':'忠北','충청남도':'忠南',
    '전북특별자치도':'全北','전라남도':'全南','경상북도':'慶北','경상남도':'慶南','제주특별자치도':'済州'
  },
  'zh-CN': {
    '서울특별시':'首尔','부산광역시':'釜山','대구광역시':'大邱','인천광역시':'仁川',
    '광주광역시':'光州','대전광역시':'大田','울산광역시':'蔚山','세종특별자치시':'世宗',
    '경기도':'京畿','강원특별자치도':'江原','충청북도':'忠北','충청남도':'忠南',
    '전북특별자치도':'全北','전라남도':'全南','경상북도':'庆北','경상남도':'庆南','제주특별자치도':'济州'
  },
  'zh-TW': {
    '서울특별시':'首爾','부산광역시':'釜山','대구광역시':'大邱','인천광역시':'仁川',
    '광주광역시':'光州','대전광역시':'大田','울산광역시':'蔚山','세종특별자치시':'世宗',
    '경기도':'京畿','강원특별자치도':'江原','충청북도':'忠北','충청남도':'忠南',
    '전북특별자치도':'全北','전라남도':'全南','경상북도':'慶北','경상남도':'慶南','제주특별자치도':'濟州'
  },
  vi: {
    '서울특별시':'Seoul','부산광역시':'Busan','대구광역시':'Daegu','인천광역시':'Incheon',
    '광주광역시':'Gwangju','대전광역시':'Daejeon','울산광역시':'Ulsan','세종특별자치시':'Sejong',
    '경기도':'Gyeonggi','강원특별자치도':'Gangwon','충청북도':'Chungbuk','충청남도':'Chungnam',
    '전북특별자치도':'Jeonbuk','전라남도':'Jeonnam','경상북도':'Gyeongbuk','경상남도':'Gyeongnam','제주특별자치도':'Jeju'
  },
  th: {
    '서울특별시':'โซล','부산광역시':'ปูซาน','대구광역시':'แทกู','인천광역시':'อินชอน',
    '광주광역시':'ควังจู','대전광역시':'แทจอน','울산광역시':'อุลซาน','세종특별자치시':'เซจง',
    '경기도':'คยองกี','강원특별자치도':'คังวอน','충청북도':'ชุงบุก','충청남도':'ชุงนัม',
    '전북특별자치도':'ชอนบุก','전라남도':'ชอลลาใต้','경상북도':'คยองบุก','경상남도':'คยองนัม','제주특별자치도':'เชจู'
  },
  id: {
    '서울특별시':'Seoul','부산광역시':'Busan','대구광역시':'Daegu','인천광역시':'Incheon',
    '광주광역시':'Gwangju','대전광역시':'Daejeon','울산광역시':'Ulsan','세종특별자치시':'Sejong',
    '경기도':'Gyeonggi','강원특별자치도':'Gangwon','충청북도':'Chungbuk','충청남도':'Chungnam',
    '전북특별자치도':'Jeonbuk','전라남도':'Jeonnam','경상북도':'Gyeongbuk','경상남도':'Gyeongnam','제주특별자치도':'Jeju'
  }
};

// Full province names are used in visit-record selectors. Keep the canonical
// Korean province code as the option value while showing a complete localized name.
const fullProvinceNamesByLanguage = {
  en: {
    '경기도':'Gyeonggi-do','강원특별자치도':'Gangwon State',
    '충청북도':'Chungcheongbuk-do','충청남도':'Chungcheongnam-do',
    '전북특별자치도':'Jeonbuk State','전라남도':'Jeollanam-do',
    '경상북도':'Gyeongsangbuk-do','경상남도':'Gyeongsangnam-do',
    '제주특별자치도':'Jeju Special Self-Governing Province'
  },
  ko: {
    '경기도':'경기도','강원특별자치도':'강원특별자치도','충청북도':'충청북도','충청남도':'충청남도',
    '전북특별자치도':'전북특별자치도','전라남도':'전라남도','경상북도':'경상북도','경상남도':'경상남도',
    '제주특별자치도':'제주특별자치도'
  },
  ja: {
    '경기도':'京畿道','강원특별자치도':'江原特別自治道','충청북도':'忠清北道','충청남도':'忠清南道',
    '전북특별자치도':'全北特別自治道','전라남도':'全羅南道','경상북도':'慶尚北道','경상남도':'慶尚南道',
    '제주특별자치도':'済州特別自治道'
  },
  'zh-CN': {
    '경기도':'京畿道','강원특별자치도':'江原特别自治道','충청북도':'忠清北道','충청남도':'忠清南道',
    '전북특별자치도':'全北特别自治道','전라남도':'全罗南道','경상북도':'庆尚北道','경상남도':'庆尚南道',
    '제주특별자치도':'济州特别自治道'
  },
  'zh-TW': {
    '경기도':'京畿道','강원특별자치도':'江原特別自治道','충청북도':'忠清北道','충청남도':'忠清南道',
    '전북특별자치도':'全北特別自治道','전라남도':'全羅南道','경상북도':'慶尚北道','경상남도':'慶尚南道',
    '제주특별자치도':'濟州特別自治道'
  },
  vi: {
    '경기도':'Tỉnh Gyeonggi','강원특별자치도':'Tỉnh tự trị đặc biệt Gangwon',
    '충청북도':'Tỉnh Chungcheongbuk','충청남도':'Tỉnh Chungcheongnam',
    '전북특별자치도':'Tỉnh tự trị đặc biệt Jeonbuk','전라남도':'Tỉnh Jeollanam',
    '경상북도':'Tỉnh Gyeongsangbuk','경상남도':'Tỉnh Gyeongsangnam',
    '제주특별자치도':'Tỉnh tự trị đặc biệt Jeju'
  },
  th: {
    '경기도':'จังหวัดคยองกี','강원특별자치도':'จังหวัดปกครองตนเองพิเศษคังวอน',
    '충청북도':'จังหวัดชุงชองเหนือ','충청남도':'จังหวัดชุงชองใต้',
    '전북특별자치도':'จังหวัดปกครองตนเองพิเศษชอนบุก','전라남도':'จังหวัดชอลลาใต้',
    '경상북도':'จังหวัดคยองซังเหนือ','경상남도':'จังหวัดคยองซังใต้',
    '제주특별자치도':'จังหวัดปกครองตนเองพิเศษเชจู'
  },
  id: {
    '경기도':'Provinsi Gyeonggi','강원특별자치도':'Provinsi Otonomi Khusus Gangwon',
    '충청북도':'Provinsi Chungcheong Utara','충청남도':'Provinsi Chungcheong Selatan',
    '전북특별자치도':'Provinsi Otonomi Khusus Jeonbuk','전라남도':'Provinsi Jeolla Selatan',
    '경상북도':'Provinsi Gyeongsang Utara','경상남도':'Provinsi Gyeongsang Selatan',
    '제주특별자치도':'Provinsi Otonomi Khusus Jeju'
  }
};

const currentMapProvinceNamesByLanguage = {
  en: 'Jeonnam-Gwangju Integrated Special City',
  ko: '전남광주통합특별시',
  ja: '全南・光州統合特別市',
  'zh-CN': '全南光州统合特别市',
  'zh-TW': '全南光州統合特別市',
  vi: 'Thành phố đặc biệt hợp nhất Jeonnam-Gwangju',
  th: 'เมืองพิเศษบูรณาการช็อลลานัม-ควังจู',
  id: 'Kota Khusus Terpadu Jeonnam-Gwangju',
};

export function provinceOptionName(name, language = readLanguage()) {
  return fullProvinceNamesByLanguage[language]?.[name] || name;
}

export function provinceMapLabelName(name, language = readLanguage()) {
  if (name === '전라남도') return currentMapProvinceNamesByLanguage[language] || currentMapProvinceNamesByLanguage.ko;
  return fullProvinceNamesByLanguage[language]?.[name]
    || provinceLabelsByLanguage[language]?.[name]
    || name;
}

export function provinceShortMapLabelName(name, language = readLanguage()) {
  return provinceLabelsByLanguage[language]?.[name]
    || provinceLabelsByLanguage.en?.[name]
    || name;
}

export function mapUiText(text, language = readLanguage()) {
  return translate(text, language);
}

// Map views create their own DOM. Keep user text, SVG labels and option values intact.
export function localizeMap(root, language) {
  const originals = new WeakMap();
  const attributes = new WeakMap();
  const localizedAttributes = new WeakMap();
  const skip = 'svg, textarea, script, style, [data-i18n="off"], [translate="no"], option:not([value=""]), .record-note, .record-memo';
  const document = root.ownerDocument;

  function update() {
    let provinceLabelsChanged = false;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement?.closest(skip)) continue;
      const original = originals.get(node) ?? node.nodeValue;
      originals.set(node, original);
      const next = translate(original, language);
      if (node.nodeValue !== next) node.nodeValue = next;
    }
    for (const input of root.querySelectorAll('[placeholder], [aria-label], [alt], [title]')) {
      if (input.closest(skip)) continue;
      const original = attributes.get(input) ?? {
        placeholder: input.getAttribute('placeholder'),
        label: input.getAttribute('aria-label'),
        alt: input.getAttribute('alt'),
        title: input.getAttribute('title'),
      };
      attributes.set(input, original);
      if (original.placeholder) input.setAttribute('placeholder', translate(original.placeholder, language));
      if (original.label) input.setAttribute('aria-label', translate(original.label, language));
      if (original.alt) input.setAttribute('alt', translate(original.alt, language));
      if (original.title) input.setAttribute('title', translate(original.title, language));
    }
    // 지도 SVG는 본문 번역 대상에서 제외하되, 스크린 리더 설명은 현재 언어로 바꿉니다.
    for (const image of root.querySelectorAll('svg[role="img"][aria-label]')) {
      const currentLabel = image.getAttribute('aria-label');
      const previousOutput = localizedAttributes.get(image);
      const previous = attributes.get(image);
      const original = !previous || (previousOutput !== undefined && currentLabel !== previousOutput)
        ? {
        placeholder: image.getAttribute('placeholder'),
        label: currentLabel,
        alt: image.getAttribute('alt'),
        title: image.getAttribute('title'),
        }
        : previous;
      attributes.set(image, original);
      const localizedLabel = original.label ? translate(original.label, language) : '';
      localizedAttributes.set(image, localizedLabel);
      if (localizedLabel && currentLabel !== localizedLabel) image.setAttribute('aria-label', localizedLabel);
    }
    for (const label of root.querySelectorAll('.province-label[data-sido]')) {
      const localized = provinceShortMapLabelName(label.dataset.sido, language);
      if (label.textContent !== localized) {
        label.textContent = localized;
        provinceLabelsChanged = true;
      }
    }
    for (const label of root.querySelectorAll('[data-map-province-source], [data-map-region-source]')) {
      const provinceSource = label.dataset.mapProvinceSource;
      const source = provinceSource || label.dataset.mapRegionSource;
      const textNode = [...label.childNodes].find(child => child.nodeType === Node.TEXT_NODE);
      if (!source || !textNode) continue;
      originals.set(textNode, source);
      const next = provinceSource
        ? provinceMapLabelName(provinceSource, language)
        : localizedRegionName(source, language);
      if (textNode.nodeValue !== next) textNode.nodeValue = next;
    }
    for (const label of root.querySelectorAll('.map-label')) {
      const textNode = [...label.childNodes].find(child => child.nodeType === Node.TEXT_NODE);
      if (!textNode) continue;
      const original = originals.get(textNode) ?? textNode.nodeValue;
      originals.set(textNode, original);
      const next = language === 'ko' ? original : localizedRegionName(original, language);
      if (textNode.nodeValue !== next) textNode.nodeValue = next;
    }
    for (const title of root.querySelectorAll('svg title, .map-label title, .map-area title')) {
      const textNode = title.firstChild;
      if (!textNode || textNode.nodeType !== Node.TEXT_NODE) continue;
      const original = originals.get(textNode) ?? textNode.nodeValue;
      originals.set(textNode, original);
      const titleSuffix = original.match(/^(.+?) (기본 마커|방문 음식 사진)$/u);
      const next = language === 'ko'
        ? original
        : titleSuffix
          ? `${provinceMapLabelName(titleSuffix[1], language)} ${translate(titleSuffix[2], language)}`
          : /[가-힣]/u.test(original) ? localizedRegionName(original, language) : translate(original, language);
      if (textNode.nodeValue !== next) textNode.nodeValue = next;
    }
    for (const item of root.querySelectorAll('[data-map-food-name], [data-map-food-description]')) {
      const field = item.hasAttribute('data-map-food-name') ? 'name' : 'description';
      const reviewed = sharedTranslation(item.dataset.ko || '', item.dataset.en || '', language);
      const localized = reviewed || (language === 'ko' ? item.dataset.ko
        : language === 'ja' ? item.dataset.ja || item.dataset.en || item.dataset.ko
          : language === 'zh-CN' ? item.dataset.zhCn || item.dataset.en || item.dataset.ko
            : language === 'zh-TW' ? item.dataset.zhTw || item.dataset.en || item.dataset.ko
              : item.dataset.en || item.dataset.ko);
      const next = translate(localized || item.dataset.ko || '', language);
      if (item.textContent !== next) item.textContent = next;
      if (field === 'name') {
        const card = item.closest('.region-food-card');
        if (card) {
          const name = item.textContent;
          card.setAttribute('aria-label', `${name} ${translate('음식 상세 보기', language)}`);
          const image = card.querySelector('img');
          if (image) image.setAttribute('alt', `${name} ${translate('음식 사진', language)}`);
        }
      }
    }
    if (provinceLabelsChanged) root.dispatchEvent(new Event('kfood-map-labels-change'));
    observer.takeRecords();
  }
  const observer = new MutationObserver(update);
  observer.observe(root, {
    attributes: true,
    attributeFilter: ['aria-label', 'placeholder', 'alt', 'title'],
    childList: true,
    subtree: true,
  });
  window.addEventListener('kfood-translations-ready', update);
  update();
  return () => {
    observer.disconnect();
    window.removeEventListener('kfood-translations-ready', update);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (originals.has(node)) node.nodeValue = originals.get(node);
    }
    for (const input of root.querySelectorAll('[placeholder], [aria-label], [alt], [title]')) {
      const original = attributes.get(input);
      if (original?.placeholder) input.setAttribute('placeholder', original.placeholder);
      if (original?.label) input.setAttribute('aria-label', original.label);
      if (original?.alt) input.setAttribute('alt', original.alt);
      if (original?.title) input.setAttribute('title', original.title);
    }
  };
}
