"""음식명 전용 영어 표기입니다. 일반 문장 번역 결과를 음식명으로 사용하지 않습니다."""
import re

FOOD_NAMES = {
    "닭볶음탕": "Dak bokkeumtang (spicy braised chicken)",
    "닭도리탕": "Dak bokkeumtang (spicy braised chicken)",
    "만두반반": "Half-and-half dumplings",
    "반반만두": "Half-and-half dumplings",
    "고추장찌개": "Gochujang jjigae (red chili paste stew)",
    "청국장찌개": "Cheonggukjang jjigae (fermented soybean stew)",
    "비빔밥": "Bibimbap",
    "떡볶이": "Tteokbokki",
    "불고기": "Bulgogi",
    "김치찌개": "Kimchi jjigae",
    "잡채": "Japchae",
    "김밥": "Gimbap",
    "삼겹살": "Samgyeopsal",
    "갈비": "Galbi",
    "닭갈비": "Dakgalbi",
    "제육볶음": "Jeyuk bokkeum",
    "치킨": "Korean fried chicken",
    "삼계탕": "Samgyetang",
    "설렁탕": "Seolleongtang",
    "갈비탕": "Galbitang",
    "감자탕": "Gamjatang",
    "순두부찌개": "Sundubu jjigae",
    "된장찌개": "Doenjang jjigae",
    "부대찌개": "Budae jjigae",
    "육개장": "Yukgaejang",
    "미역국": "Miyeok guk",
    "떡국": "Tteokguk",
    "콩나물국밥": "Kongnamul gukbap",
    "돼지국밥": "Dwaeji gukbap",
    "냉면": "Naengmyeon",
    "칼국수": "Kalguksu",
    "잔치국수": "Janchi guksu",
    "비빔국수": "Bibim guksu",
    "짜장면": "Jajangmyeon",
    "짬뽕": "Jjamppong",
    "라면": "Ramyeon",
    "막국수": "Makguksu",
    "쫄면": "Jjolmyeon",
    "김치볶음밥": "Kimchi fried rice",
    "주먹밥": "Jumeokbap",
    "유부초밥": "Yubu chobap",
    "전복죽": "Jeonbok juk",
    "호박죽": "Hobak juk",
    "순대": "Sundae",
    "어묵": "Eomuk",
    "호떡": "Hotteok",
    "붕어빵": "Bungeoppang",
    "만두": "Mandu",
    "김치전": "Kimchi jeon",
    "파전": "Pajeon",
    "해물파전": "Haemul pajeon",
    "보쌈": "Bossam",
    "족발": "Jokbal",
    "찜닭": "Jjimdak",
    "떡갈비": "Tteokgalbi",
    "떡꼬치": "Tteok kkochi",
    "수제비": "Sujebi (hand-torn noodle soup)",
    "수제비생면": "Fresh sujebi noodles",
    "칼국수생면": "Fresh kalguksu noodles",
    "고기만두": "Meat dumplings",
    "김치만두": "Kimchi dumplings",
    "왕만두": "Large steamed dumplings",
    "군만두": "Pan-fried dumplings",
    "찐만두": "Steamed dumplings",
    "물만두": "Boiled dumplings",
    "냉동만두": "Frozen dumplings",
    "손칼국수": "Hand-cut noodle soup",
    "얼큰칼국수": "Spicy knife-cut noodle soup",
    "바지락칼국수": "Clam knife-cut noodle soup",
    "해물칼국수": "Seafood knife-cut noodle soup",
    "닭칼국수": "Chicken knife-cut noodle soup",
    "들깨칼국수": "Perilla seed knife-cut noodle soup",
    "김치칼국수": "Kimchi knife-cut noodle soup",
    "들깨수제비": "Perilla seed sujebi soup",
    "김치수제비": "Kimchi sujebi soup",
    "칼제비": "Knife-cut noodles and sujebi soup",
    "칼만두": "Knife-cut noodle soup with dumplings",
    "칼국수만두": "Knife-cut noodles with dumplings",
    "메밀소바": "Buckwheat soba noodles",
    "소바": "Soba noodles",
    "비빔냉면": "Spicy mixed cold noodles",
    "물냉면": "Cold noodles in broth",
    "냉면세트": "Cold noodle set",
    "콩국수": "Kongguksu (soy milk noodles)",
    "떡만두국": "Rice cake and dumpling soup",
    "떡만둣국": "Rice cake and dumpling soup",
    "만둣국": "Dumpling soup",
    "만두국": "Dumpling soup",
    "치즈김밥": "Cheese gimbap",
    "참치김밥": "Tuna gimbap",
    "충무김밥": "Chungmu gimbap",
    "창난젓": "Changnan-jeot (salted pollock intestines)",
    "꼬마김밥": "Mini gimbap"
}


def known_food_name(name):
    key = re.sub(r'\s+', '', name)
    if key in FOOD_NAMES:
        return FOOD_NAMES[key]
    # 확인된 음식명에 붙는 판매 형태만 해석하며 세트 구성이나 재료는 추측하지 않습니다.
    noodle_names = {'칼국수':'kalguksu', '수제비':'sujebi', '칼제비':'kaljebi', '냉면':'naengmyeon',
                    '비빔냉면':'bibim naengmyeon', '물냉면':'mul naengmyeon', '소바':'soba'}
    if key.endswith('생면') and key[:-2] in noodle_names:
        return f'Fresh {noodle_names[key[:-2]]} noodles'
    if key.endswith('세트'):
        base = key[:-2]
        if base in noodle_names:
            return f'{noodle_names[base].capitalize()} set'
        if base in FOOD_NAMES:
            return f'{FOOD_NAMES[base].split(" (")[0]} set'
    # 메뉴에 명시된 조리·판매 형태만 조합하고 반반의 재료는 임의로 정하지 않습니다.
    for modifier, english in [('매운','Spicy'), ('얼큰','Spicy'), ('반반','Half-and-half')]:
        if key.startswith(modifier) and key[len(modifier):] in FOOD_NAMES:
            return f'{english} {FOOD_NAMES[key[len(modifier):]].split(" (")[0]}'
    return ''


def short_food_name(name, translation):
    key=re.sub(r'\s+', '',name)
    labels={'칼국수생면':'Fresh kalguksu','수제비생면':'Fresh sujebi','칼제비생면':'Fresh kaljebi',
            '칼제비':'Kaljebi','수제비':'Sujebi','칼국수':'Kalguksu',
            '비빔냉면':'Bibim naengmyeon', '물냉면':'Mul naengmyeon',
            '닭볶음탕':'Spicy chicken stew','닭도리탕':'Spicy chicken stew',
            '만두반반':'Half-and-half dumplings','반반만두':'Half-and-half dumplings'}
    return labels.get(key,translation.split(' (')[0])


def food_name_en(food):
    known = known_food_name(food.name_ko)
    if known:
        return known
    # 수집 때 생성된 미검수 기계 번역은 사용자에게 노출하지 않습니다.
    return food.name_en if food.verified or food.source_food_id is None else ''
