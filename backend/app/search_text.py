"""설명 검색에서 도감 음식과 연결할 수 있는 단서를 찾습니다."""

import unicodedata
from collections import Counter, defaultdict
from math import log2

from sqlalchemy import select

from .entities import ContentTranslation
from .food_names import food_name_en
from .menu import MENU_LOCALES, MENU_LOCALIZED_TEXT


TEXT_NOT_RECOGNIZED = 'FOOD_TEXT_NOT_RECOGNIZED'
TEXT_SEARCH_MESSAGES = dict(zip(('ko', 'en', *MENU_LOCALES), (
    '음식이 보이는 대로 적어주세요.',
    'Describe what the food looks like.',
    '料理の見た目をそのまま書いてください。',
    '请描述你看到的食物是什么样子。',
    '請描述你看到的食物是什麼樣子。',
    'Hãy mô tả món ăn trông như thế nào.',
    'กรุณาบอกว่าอาหารที่เห็นหน้าตาเป็นอย่างไร',
    'Ceritakan seperti apa makanan yang Anda lihat.',
)))

TEXT_REJECTION_MESSAGES = dict(zip(('ko', 'en', *MENU_LOCALES), (
    "입력한 글에서 음식에 대한 설명을 찾지 못했어요. 음식이 보이는 대로 적어주세요.",
    "We couldn’t identify any food details in your text. Describe what the food looks like.",
    "入力された文から料理の説明を読み取れませんでした。料理の見た目をそのまま書いてください。",
    "输入的文字中没有可辨认的食物描述。请描述你看到的食物是什么样子。",
    "輸入的文字中沒有可辨認的食物描述。請描述你看到的食物是什麼樣子。",
    "Không nhận ra thông tin về món ăn trong nội dung đã nhập. Hãy mô tả món ăn trông như thế nào.",
    "ไม่พบรายละเอียดของอาหารในข้อความที่กรอก กรุณาบอกว่าอาหารที่เห็นหน้าตาเป็นอย่างไร",
    "Kami tidak menemukan deskripsi makanan dalam teks yang Anda masukkan. Ceritakan seperti apa makanan yang Anda lihat.",
)))

COMMON_WORDS = {
    'a', 'an', 'and', 'for', 'in', 'is', 'of', 'or', 'the', 'to', 'with',
    'dan', 'dari', 'dengan', 'atau', 'yang', 'và', 'với', 'hoặc', 'kiểu',
    'korean', 'korea', 'quốc', 'hàn',
}

INGREDIENT_ALIASES = {
    '달걀': ('달걀', '계란'),
    '김치': ('김치', '배추김치', '신김치', '묵은김치'),
    '나물': ('나물',),
    '떡': ('떡', '쌀떡', '가래떡', '떡볶이떡', '떡국떡', '밀떡'),
}

# 조리법과 요리 종류는 재료와 별도로 비교합니다.
COOKING_CUES = (
    (('비벼', '비빈', '비비'), ('비빔', '비벼', '비빈', '섞어먹'), 4),
    (('찌개',), ('찌개',), 4),
    (('국물', '육수'), ('국물', '육수', '찌개', '끓'), 2),
    (('끓여', '끓였', '끓인', '자작하게'), ('끓',), 2),
    (('볶아서', '볶은', '볶아'), ('볶',), 1),
    (('빨간국물', '빨간양념', '매콤', '얼큰'), ('고추장', '고춧가루', '매콤', '얼큰'), 2),
)
NAME_ENDINGS = ('이에요', '예요', '입니다', '같아요', '같습니다')


def normalize_words(text):
    normalized = unicodedata.normalize('NFKC', text).casefold()
    return ''.join(char if unicodedata.category(char)[0] in 'LM' else ' ' for char in normalized).split()


def uses_unspaced_script(word):
    return any(unicodedata.name(char, '').startswith(
        ('HANGUL SYLLABLE', 'HIRAGANA', 'KATAKANA', 'CJK UNIFIED IDEOGRAPH', 'THAI')
    ) for char in word)


def matches_term(term, words, text):
    term_words = normalize_words(term)
    if not term_words:
        return False
    if any(uses_unspaced_script(word) for word in term_words):
        phrase = ' '.join(term_words)
        # 한 글자 재료명은 단독 입력만 인정해 일반 문장의 일부와 구분합니다.
        return text == phrase or (sum(char.isalpha() for char in phrase) >= 2 and phrase in text)
    return any(len(word) >= 2 and word not in COMMON_WORDS and word in words for word in term_words)


def ingredient_terms(ingredients):
    terms = {' '.join(normalize_words(ingredient)) for ingredient in ingredients if ingredient}
    # 한 재료의 다른 표기는 한 가지 단서로 셉니다.
    for canonical, aliases in INGREDIENT_ALIASES.items():
        equivalent = {term for term in terms if term in aliases or (
            canonical in ('나물', '달걀') and any(alias in term for alias in aliases)
        )}
        if equivalent:
            terms.difference_update(equivalent)
            terms.add(canonical)
    return terms - {''}


def name_priority(names, words, text):
    for name in names:
        normalized = ' '.join(normalize_words(name))
        if normalized and normalized == text:
            return True
        if normalized and uses_unspaced_script(normalized):
            compact = normalized.replace(' ', '')
            if compact == text.replace(' ', '') or any(compact + ending in words for ending in NAME_ENDINGS):
                return True
    return False


def foods_matching_description(db, foods, description):
    tokens = normalize_words(description)
    words = set(tokens)
    text = ' '.join(tokens)
    if not any(char.isalpha() and not unicodedata.name(char, '').startswith('HANGUL CHOSEONG')
               for char in text):
        return {}

    names_by_food = {
        food.food_id: {food.name_ko, food.name_en, food_name_en(food)} - {'', None}
        for food in foods
    }
    raw_ingredients = {
        food.food_id: set((food.ingredient_summary_ko or []) + (food.ingredient_summary_en or [])) - {'', None}
        for food in foods
    }
    terms_by_food = {food_id: names | raw_ingredients[food_id] for food_id, names in names_by_food.items()}
    sources = set().union(*terms_by_food.values())
    translations = defaultdict(set)
    if sources:
        # 검색할 때 번역 모델을 호출하지 않고 기존에 저장된 번역만 조회합니다.
        rows = db.execute(select(ContentTranslation.source_text, ContentTranslation.translated_text).where(
            ContentTranslation.language.in_(MENU_LOCALES),
            ContentTranslation.source_text.in_(sources),
        ))
        for source, translated in rows:
            translations[source].add(translated)

    ingredients_by_food = {food_id: ingredient_terms(terms) for food_id, terms in raw_ingredients.items()}
    ingredient_frequency = Counter(term for terms in ingredients_by_food.values() for term in terms)
    catalog_size = log2(max(2, len(foods)))
    ingredient_weights = {}
    for term, count in ingredient_frequency.items():
        if any(matches_term(alias, words, text) for alias in INGREDIENT_ALIASES.get(term, (term,))):
            ingredient_weights[term] = 4 - 3 * log2(count) / catalog_size
    if '순두부' in ingredient_weights and not any(word.startswith('두부') for word in words):
        ingredient_weights.pop('두부', None)

    compact_text = text.replace(' ', '')
    cooking_cues = [(terms, weight) for inputs, terms, weight in COOKING_CUES
                    if any(term in compact_text for term in inputs)]
    korean_names = {food.food_id: ''.join(normalize_words(food.name_ko)) for food in foods}
    catalog_names = {(food.category, korean_names[food.food_id]) for food in foods}
    matches = {}
    for food in foods:
        food_id = food.food_id
        terms = terms_by_food[food_id]
        names = names_by_food[food_id]
        localized_names = set(MENU_LOCALIZED_TEXT.get(food.name_ko, ()))
        localized_names.update(translation for name in names for translation in translations[name])
        localized = localized_names | {translation for term in terms for translation in translations[term]}
        exact_name = name_priority(names | localized_names, words, text)
        partial_name = (
            len(tokens) == 1 and sum(char.isalpha() for char in text) >= 2
            and uses_unspaced_script(text)
            and any(text in ' '.join(normalize_words(name)) for name in {food.name_ko, *localized_names})
        )
        matched_ingredients = ingredients_by_food[food_id] & ingredient_weights.keys()
        if not (exact_name or partial_name or matched_ingredients
                or any(matches_term(term, words, text) for term in terms | localized)):
            continue
        evidence = sum(ingredient_weights[term] for term in matched_ingredients)
        # 이름에 드러나는 주재료는 조리 과정에 쓰인 재료보다 직접적인 단서입니다.
        name = korean_names[food_id]
        evidence += sum(ingredient_weights[term] / 2 for term in matched_ingredients if term in name)
        if cooking_cues:
            profile = ''.join(normalize_words(f'{food.name_ko} {food.description_ko}'))
            profile += ' ' + ''.join(sorted(ingredients_by_food[food_id]))
            evidence += sum(weight for keywords, weight in cooking_cues if any(term in profile for term in keywords))
        # 기본 메뉴가 있고 변형 메뉴의 수식어가 설명에 없으면 기본 메뉴를 우선합니다.
        modifier = next((name[:index] for index in range(1, len(name) - 2)
                         if (food.category, name[index:]) in catalog_names), '')
        if modifier and modifier not in compact_text:
            evidence = max(0, evidence - 3)
        matches[food_id] = (exact_name, evidence)
    return matches
