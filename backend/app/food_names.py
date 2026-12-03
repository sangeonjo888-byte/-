"""음식명 전용 영어 표기입니다. 일반 문장 번역 결과를 음식명으로 사용하지 않습니다."""
import re

FOOD_NAMES = {
    # 지역 지도에 추가하며 직접 검수한 음식의 영어 이름입니다.
    "두부두루치기": "Dubu duruchigi (spicy tofu)",
    "상추튀김": "Sangchu twigim (lettuce-wrapped fritters)",
    "막창구이": "Grilled makchang",
    "납작만두": "Napjak mandu (Daegu flat dumplings)",
    "밀면": "Milmyeon (Busan wheat noodles)",
    "쌀밥": "Ssalbap (steamed white rice)",
    "감자옹심이": "Gamja ongsimi (potato dumpling soup)",
    "올갱이국": "Olgaengi guk (freshwater snail soup)",
    "도리뱅뱅이": "Doribaengbaengi (crispy seasoned small fish)",
    "호두과자": "Hodu gwaja (walnut pastries)",
    "꼬막정식": "Kkomak jeongsik (cockle set meal)",
    "홍어삼합": "Hongeo samhap (skate, pork and kimchi)",
    "대통밥": "Daetongbap (bamboo rice)",
    "황남빵": "Hwangnam-style red bean pastries",
    "대게": "Daege (steamed snow crab)",
    "아귀찜": "Agujjim (spicy braised monkfish)",
    "고기국수": "Gogi guksu (Jeju pork noodles)",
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


# 뜻과 조리 형태를 확인한 한국 음식의 표기를 사용합니다.
FOOD_NAMES.update({
    'LA갈비구이':'Grilled LA-style short ribs', '갈비구이':'Grilled short ribs', '갈비찜':'Braised short ribs',
    '감자전':'Potato pancake', '고등어구이':'Grilled mackerel', '고추잡채':'Stir-fried pork and peppers',
    '구운주먹밥':'Grilled rice balls', '국물떡볶이':'Soupy tteokbokki', '궁중떡볶이':'Royal court tteokbokki',
    '기름떡볶이':'Oil-fried tteokbokki', '김치찜':'Braised kimchi', '나물비빔밥':'Vegetable bibimbap',
    '달걀말이':'Rolled omelet', '돌솥비빔밥':'Stone pot bibimbap', '돼지갈비구이':'Grilled pork ribs',
    '돼지갈비찜':'Braised pork ribs', '돼지고기김치찌개':'Pork kimchi stew', '돼지고기수육':'Boiled pork slices',
    '돼지불고기':'Pork bulgogi', '등갈비구이':'Grilled back ribs', '뚝배기불고기':'Bulgogi in a hot pot',
    '라볶이':'Rabokki (ramyeon and rice cakes)', '맑은순두부찌개':'Mild soft tofu stew', '매운갈비찜':'Spicy braised short ribs',
    '멍게비빔밥':'Sea squirt bibimbap', '메추리알장조림':'Soy-braised quail eggs', '무국':'Radish soup',
    '물회':'Chilled spicy raw fish soup', '미니떡갈비':'Mini grilled beef patties', '바지락미역국':'Clam seaweed soup',
    '소갈비찜':'Braised beef short ribs', '소고기무국':'Beef and radish soup', '소고기장조림':'Soy-braised beef',
    '소불고기':'Beef bulgogi', '수육':'Boiled meat slices', '우렁된장찌개':'Freshwater snail soybean paste stew',
    '육회비빔밥':'Beef tartare bibimbap', '장조림':'Soy-braised meat', '짜장떡볶이':'Black bean sauce tteokbokki',
    '치즈떡볶이':'Cheese tteokbokki', '해물된장찌개':'Seafood soybean paste stew', '해물순두부찌개':'Seafood soft tofu stew',
    '황태미역국':'Dried pollock seaweed soup', '꽁치김치찌개':'Pacific saury kimchi stew', '등갈비김치찌개':'Pork rib kimchi stew',
    '베이컨김치찌개':'Bacon kimchi stew', '연어김치찌개':'Salmon kimchi stew', '가지볶음':'Stir-fried eggplant',
    '가지탕수육':'Sweet and sour eggplant', '간장게장':'Soy-marinated crab', '간편콩국수':'Easy soy milk noodles',
    '갈치구이':'Grilled hairtail', '갈치젓갈':'Salted fermented hairtail', '갈치조림':'Braised hairtail',
    '감자미역국':'Potato seaweed soup', '감자조림':'Soy-braised potatoes', '감자주먹밥':'Potato rice balls',
    '감자채볶음':'Stir-fried shredded potatoes', '갓김치':'Mustard leaf kimchi', '강정':'Gangjeong (sweet crispy puffs)',
    '건새우볶음':'Stir-fried dried shrimp', '검은콩국수':'Black soybean milk noodles', '경단':'Gyeongdan (sweet rice balls)',
    '고구마경단':'Sweet potato rice balls', '고등어조림':'Braised mackerel', '고사리나물':'Seasoned bracken fern',
    '고추장진미채볶음':'Spicy stir-fried dried squid', '고추튀김':'Fried stuffed peppers', '곤약감자조림':'Braised konjac and potatoes',
    '곤약잡채':'Konjac japchae', '곰탕':'Gomtang (beef soup)', '곱창구이':'Grilled intestines',
    '곱창전골':'Beef intestine hot pot', '과메기':'Gwamegi (semi-dried fish)', '광양불고기':'Gwangyang-style bulgogi',
    '깍두기':'Cubed radish kimchi', '깨강정':'Sesame brittle', '깻잎장아찌':'Pickled perilla leaves',
    '꼬막찜':'Steamed cockles', '꽁치조림':'Braised Pacific saury', '꽈리고추무침':'Seasoned shishito peppers',
    '꿀떡':'Honey-filled rice cakes', '나박김치':'Radish water kimchi', '냉채족발':'Chilled pork trotter salad',
    '누룽지':'Nurungji (scorched rice)', '누룽지새우튀김':'Scorched rice-crusted fried shrimp', '다식':'Dasik (pressed tea sweets)',
    '달걀국':'Egg soup', '달걀찜':'Steamed eggs', '달걀프라이':'Fried egg',
    '닭개장':'Spicy shredded chicken soup', '닭고기김치찌개':'Chicken kimchi stew', '닭고기편육':'Pressed chicken slices',
    '닭곰탕':'Clear chicken soup', '대구매운탕':'Spicy cod soup', '대구전':'Cod pancakes',
    '더덕구이':'Grilled deodeok root', '도라지무침':'Seasoned bellflower root', '도토리묵':'Acorn jelly',
    '동그랑땡':'Pan-fried meat patties', '동래파전':'Dongnae-style green onion pancake', '동태전':'Pollock pancakes',
    '동태찌개':'Pollock stew', '돼지고기장조림':'Soy-braised pork', '두부김치':'Tofu with stir-fried kimchi',
    '두부조림':'Braised tofu', '들깨순두부찌개':'Perilla seed soft tofu stew', '땅콩조림':'Soy-braised peanuts',
    '떡갈비주먹밥':'Grilled beef patty rice balls', '레몬등갈비구이':'Lemon-glazed grilled pork ribs',
    '로제소스라면':'Rosé sauce ramyeon', '매운탕':'Spicy fish soup', '멍게':'Sea squirt',
    '멍게젓':'Salted fermented sea squirt', '멍게젓갈':'Salted fermented sea squirt', '멸치볶음':'Stir-fried anchovies',
    '멸치젓':'Salted fermented anchovies', '명란젓':'Salted pollock roe', '모듬해물찜':'Steamed mixed seafood',
    '무생채':'Spicy shredded radish salad', '미더덕젓갈':'Salted fermented sea pineapple', '미역전복죽':'Seaweed and abalone porridge',
    '미역조랭이떡국':'Seaweed soup with small rice cakes', '미역줄기볶음':'Stir-fried seaweed stems',
    '민어매운탕':'Spicy croaker soup', '배추김치':'Napa cabbage kimchi', '백김치':'White kimchi',
    '버섯순두부찌개':'Mushroom soft tofu stew', '버섯콩불고기':'Mushroom and soy protein bulgogi',
    '복매운탕':'Spicy pufferfish soup', '부추김치':'Garlic chive kimchi', '북엇국':'Dried pollock soup',
    '불족발':'Spicy pork trotters', '산낙지':'Sannakji (raw octopus)', '산자':'Sanja (puffed rice sweets)',
    '산채비빔밥':'Wild vegetable bibimbap', '삼색달걀찜':'Three-color steamed eggs', '새싹비빔밥':'Sprout bibimbap',
    '새싹참치김밥':'Tuna and sprout gimbap', '새우두부달걀찜':'Steamed eggs with shrimp and tofu',
    '새우두부만두':'Shrimp and tofu dumplings', '새우볶음밥':'Shrimp fried rice', '새우젓':'Salted fermented shrimp',
    '새우튀김':'Fried shrimp', '생선전':'Fish pancakes', '소갈비구이':'Grilled beef short ribs',
    '소고기수육':'Boiled beef slices', '소고기채소불고기':'Beef bulgogi with vegetables', '소시지볶음':'Stir-fried sausages',
    '송편':'Songpyeon (filled rice cakes)', '수정과':'Sujeonggwa (cinnamon punch)', '숙주나물':'Seasoned mung bean sprouts',
    '숙주라면':'Ramyeon with mung bean sprouts', '시금치나물':'Seasoned spinach', '시래기국':'Dried radish leaf soup',
    '식혜':'Sikhye (sweet rice drink)', '쌀강정':'Sweet crispy rice puffs', '알밥':'Fish roe rice bowl',
    '애호박볶음':'Stir-fried Korean zucchini', '야채김밥':'Vegetable gimbap', '약과':'Yakgwa (honey cookies)',
    '약식':'Yaksik (sweet glutinous rice)', '양념게장':'Spicy marinated crab', '양념치킨':'Sweet and spicy Korean fried chicken',
    '어리굴젓':'Spicy salted oysters', '어묵볶음':'Stir-fried fish cakes', '어묵잡채':'Japchae with fish cakes',
    '언양불고기':'Eonyang-style bulgogi', '연근정과':'Candied lotus root', '연근조림':'Soy-braised lotus root',
    '열무국수':'Young radish kimchi noodles', '열무김치':'Young radish kimchi', '오이소박이':'Stuffed cucumber kimchi',
    '오징어김치찌개':'Squid kimchi stew', '오징어순대':'Stuffed squid', '오징어젓':'Salted fermented squid',
    '오징어채볶음':'Stir-fried dried squid', '오징어튀김':'Fried squid', '완자김치찌개':'Meatball kimchi stew',
    '우거지갈비탕':'Beef rib soup with cabbage leaves', '우럭매운탕':'Spicy rockfish soup', '우엉조림':'Soy-braised burdock root',
    '유과':'Yugwa (puffed rice sweets)', '유부달걀찜':'Steamed eggs in tofu pockets', '육회':'Yukhoe (Korean beef tartare)',
    '인삼갈비탕':'Ginseng beef short rib soup', '인삼떡갈비':'Ginseng grilled beef patties', '인삼정과':'Candied ginseng',
    '잡곡밥':'Multigrain rice', '장어구이':'Grilled eel', '전주비빔밥':'Jeonju bibimbap',
    '젓갈':'Salted fermented seafood', '제육비빔밥':'Spicy pork bibimbap', '조개구이':'Grilled clams',
    '조개젓':'Salted fermented clams', '조기구이':'Grilled yellow croaker', '주꾸미볶음':'Spicy stir-fried webfoot octopus',
    '쪽갈비구이':'Grilled pork ribs', '차돌된장찌개':'Beef brisket soybean paste stew', '총각김치':'Ponytail radish kimchi',
    '추어탕':'Loach soup', '코다리조림':'Braised semi-dried pollock', '콩강정':'Sweet crispy soybeans',
    '콩나물국':'Soybean sprout soup', '콩나물무침':'Seasoned soybean sprouts', '콩자반':'Soy-braised black beans',
    '크림치즈떡볶이':'Cream cheese tteokbokki', '토란순두부찌개':'Taro soft tofu stew', '토마토떡볶이':'Tomato tteokbokki',
    '파김치':'Green onion kimchi', '편육':'Pressed meat slices', '프라이드치킨':'Korean fried chicken',
    '한과':'Hangwa (traditional Korean sweets)', '해물김치찌개':'Seafood kimchi stew', '해물찜':'Spicy steamed seafood',
    '호박만두':'Korean squash dumplings', '호박전':'Korean zucchini pancakes', '홍어무침':'Spicy skate salad',
    '홍어회무침':'Spicy raw skate salad', '황태구이':'Grilled dried pollock', '황태두부무국':'Dried pollock, tofu and radish soup',
    '회무침':'Spicy raw fish salad', '훈제오리':'Smoked duck',
})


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
