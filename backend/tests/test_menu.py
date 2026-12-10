"""메뉴 원문 보존, 오연결 방지, 사진 공개 조건을 검사합니다."""
import pytest
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from app.db import Base, get_session
from app.main import app
from app.models import Food
from app.entities import FoodPhoto
from app.config import settings
from app import localization, menu


@pytest.fixture
def client(monkeypatch, tmp_path):
    engine = create_engine('sqlite://', poolclass=StaticPool, connect_args={'check_same_thread': False})
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        for number, ko, en in [(1,'비빔밥','Bibimbap'), (2,'김밥','Gimbap'), (3,'비공개음식','Hidden'),
                               (4,'김치찌개','Kimchi jjigae'), (5,'된장찌개','Doenjang jjigae'), (6,'순두부찌개','Sundubu jjigae'),
                               (7,'수제비','Sows.'), (8,'고기만두','only meat'), (9,'이름미검수','A completely wrong sentence')]:
            db.add(Food(food_id=number, name_ko=ko, name_en=en, description_ko='', description_en='', category='rice',
                        spice_level=None, eating_guide_ko='', eating_guide_en='', ingredient_summary_ko=[],
                        ingredient_summary_en=[], verified=number not in (3,9), is_demo=number==9,
                        source_food_id=number if number>=7 else None))
        db.flush()
        for number, split, approved in [(1,'reference',True),(2,'test',True),(3,'reference',False)]:
            db.add(FoodPhoto(image_id=number,food_id=1,storage_key=f'{number}.jpg',source_url=f'https://example.org/{number}',
                            author='test',license='CC0',source_review={'publication_rights':'confirmed'},license_url='https://creativecommons.org/publicdomain/zero/1.0/',split_type=split,display_approved=approved,sha256=str(number)))
        db.commit()
    def override():
        with Session(engine) as db:
            yield db
    app.dependency_overrides[get_session] = override
    monkeypatch.setattr(settings, 'demo_data', False)
    monkeypatch.setattr(settings, 'rate_limit_enabled', False)
    monkeypatch.setattr(settings, 'catalog_source_media', False)
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    public_photos = tmp_path / 'public'
    public_photos.mkdir()
    for number in range(1, 4):
        Image.new('RGB', (32, 32), 'orange').save(public_photos / f'{number}.jpg')
    monkeypatch.setattr(menu, 'translate_names', lambda names: ['machine translation' for _ in names])
    with TestClient(app) as value:
        yield value
    app.dependency_overrides.clear()
    engine.dispose()


def test_exact_price_and_photo_boundaries(client):
    value = '비빔밥 10,000원'
    r = client.post('/api/menu/translate', json={'text':value})
    assert r.status_code == 200
    body = r.json()
    assert body['text'] == value
    item = body['items'][0]
    assert (item['price'],item['translation'],item['match_status']) == ('10,000원','Bibimbap','exact')
    assert [p['image_id'] for p in item['candidates'][0]['photos']] == [1]


def test_variant_ocr_typo_and_sets_not_exact(client):
    items = client.post('/api/menu/translate',json={'text':'치즈김밥 5000원\n비방밥 10000\n모둠정식 15000'}).json()['items']
    assert items[0]['match_status'] == 'related'
    assert items[0]['candidates'][0]['food_id'] == 2
    assert items[1]['match_status'] == 'needs_confirmation'
    assert items[1]['translation'] == ''
    assert items[1]['candidates'][0]['food_id'] == 1
    assert items[2]['match_status'] == 'unmatched'
    assert items[2]['candidates'] == []


def test_input_errors_and_hidden_food(client):
    assert client.post('/api/menu/scan',files={'image_file':('bad.jpg',b'not an image','image/jpeg')}).status_code == 422
    assert client.post('/api/menu/translate',json={'text':'  '}).status_code == 422
    assert client.post('/api/menu/translate',json={'text':'김밥\n'*41}).status_code == 422
    item = client.post('/api/menu/translate',json={'text':'비공개음식 1000'}).json()['items'][0]
    assert item['candidates'] == []


def test_ocr_uses_real_upload_contract(client, monkeypatch):
    from io import BytesIO
    from PIL import Image
    data=BytesIO(); Image.new('RGB',(32,32),'white').save(data,format='PNG')
    monkeypatch.setattr(menu,'recognize',lambda raw:'비빔밥 10000원')
    response=client.post('/api/menu/scan',files={'image_file':('menu.png',data.getvalue(),'image/png')})
    assert response.status_code==200
    assert response.json()['items'][0]['translation']=='Bibimbap'
    assert response.json()['ocr_engine']=='easyocr-local'


@pytest.mark.parametrize(('language', 'label'), [
    ('en', 'Bibimbap'), ('ko', '비빔밥'), ('ja', 'ビビンバ'),
    ('zh-CN', '韩式拌饭'), ('zh-TW', '韓式拌飯'), ('vi', 'Cơm trộn Hàn Quốc'),
    ('th', 'บิบิมบับ'), ('id', 'Bibimbap'),
])
def test_menu_respects_selected_language(client, monkeypatch, language, label):
    monkeypatch.setattr(localization, 'model_request', lambda *args, **kwargs: pytest.fail('대표 메뉴에 모델을 호출함'))
    value = client.post('/api/menu/translate', json={'text':'비빔밥 10,000원', 'language':language})
    assert value.status_code == 200
    body = value.json()
    item = body['items'][0]
    assert body['language'] == language
    assert item['translation'] == label
    assert item['original'] == '비빔밥 10,000원' and item['price'] == '10,000원'
    assert item['candidates'][0]['food_id'] == 1


def test_takeout_note_uses_menu_context(client, monkeypatch):
    monkeypatch.setattr(localization, 'model_request', lambda *args, **kwargs: pytest.fail('검토 문구에 모델을 호출함'))
    response = client.post('/api/menu/translate', json={'text':'비빔밥 10,000원\n포장 가능\n곱빼기 추가 2인분', 'language':'ja'})
    assert response.json()['items'][0]['notes_translation'] == ['持ち帰り可', '大盛りを2人前追加']


def test_origin_never_guesses_country_or_ingredient():
    source = 'Country of origin: Rice domestic, Beef USA'
    assert menu.localized_origin(source, 'ko') == '쌀 국내산, 소고기 미국산'
    assert menu.localized_origin(source, 'ja') == '米 国内産（表示どおり）, 牛肉 米国産'
    assert menu.localized_origin('원산지 현미 미확인', 'th') is None


def test_menu_scan_keeps_layout_and_caches_verified_notes(client, monkeypatch):
    from io import BytesIO
    from PIL import Image
    photo = BytesIO()
    Image.new('RGB', (32, 32), 'white').save(photo, format='PNG')
    layout = menu.layout_from_detections([
        ([(10, 10), (70, 10), (70, 30), (10, 30)], '비빔밥 10,000원', .99),
        ([(10, 50), (70, 50), (70, 70), (10, 70)], '원산지 쌀 국내산', .99),
        ([(10, 80), (70, 80), (70, 100), (10, 100)], '반찬 2개 제공', .99),
    ], 100, 110)
    monkeypatch.setattr(menu, 'recognize', lambda raw: layout)
    calls = []

    def model_response(texts, language, deadline, *, correction=False):
        calls.append((texts, correction))
        assert language == 'ja'
        translations = {'반찬 2개 제공':'おかず2品付き' if correction else 'おかず3品付き'}
        return [translations[text] for text in texts]

    monkeypatch.setattr(localization, 'model_request', model_response)
    files = {'image_file':('menu.png', photo.getvalue(), 'image/png')}
    for _ in range(2):
        response = client.post('/api/menu/scan', files=files, data={'language':'ja'})
        assert response.status_code == 200, response.text
        body = response.json()
        item = body['items'][0]
        assert body['image'] == {'width':100, 'height':110}
        assert item['bbox'] is not None and item['price'] == '10,000원'
        assert item['origin_translation'] == ['米 国内産（表示どおり）']
        assert item['notes_translation'] == ['おかず2品付き']
    assert calls == [(['반찬 2개 제공'], False), (['반찬 2개 제공'], True)]
    assert client.post('/api/menu/scan', files=files, data={'language':'fr'}).status_code == 422


def test_menu_preserves_original_when_model_is_offline(client, monkeypatch):
    from httpx import ConnectError

    def unavailable(*args, **kwargs):
        raise ConnectError('번역 서버 연결 실패')

    monkeypatch.setattr(localization, 'model_request', unavailable)
    value = '비빔밥 10,000원\n원산지 쌀 국내산\n원산지 알 수 없는 재료 미확인\n모둠정식 12,000원'
    response = client.post('/api/menu/translate', json={'text':value, 'language':'th'})
    assert response.status_code == 200
    body = response.json()
    first, second = body['items']
    assert body['text'] == value
    assert first['translation'] == 'บิบิมบับ'
    assert first['origin'] == ['원산지 쌀 국내산', '원산지 알 수 없는 재료 미확인']
    assert first['origin_translation'] == ['ข้าว ผลิตในประเทศ (ตามที่ระบุ)', None]
    assert second['translation_status'] == 'unavailable' and second['price'] == '12,000원'


def test_bilingual_menu_and_origin_from_reported_screen(client):
    value = ('식 사류\n김치찌개 Kimchi Jjigae 6,500\n원산지 김치 국내산 , 돼지고기 국내산\n'
             '된장찌개 Doenjang Jjigae 6,500\n원산지 콩 : 국내산, 돼지고기 국내산\n'
             '순두부찌개 Sundubu Jjigae 6,000')
    response = client.post('/api/menu/translate',json={'text':value})
    assert response.status_code == 200
    items = response.json()['items']
    assert [i['name'] for i in items] == ['김치찌개','된장찌개','순두부찌개']
    assert [i['translation'] for i in items] == ['Kimchi jjigae','Doenjang jjigae','Sundubu jjigae']
    assert all(i['match_status']=='exact' for i in items)
    assert items[0]['origin'] == ['원산지 김치 국내산 , 돼지고기 국내산']
    assert items[1]['origin'] == ['원산지 콩 : 국내산, 돼지고기 국내산']
    assert items[2]['origin'] == []
    assert [i['price'] for i in items] == ['6,500','6,500','6,000']


def test_shared_origins_and_descriptions_have_no_photo_cards(client):
    value='비빔밥 10000\n신선한 채소와 함께 제공됩니다\n김밥 5000\n원산지 표시\n쌀 국내산\n돼지고기 미국산'
    data=client.post('/api/menu/translate',json={'text':value}).json()
    assert len(data['items'])==2
    assert data['items'][0]['notes']==['신선한 채소와 함께 제공됩니다']
    assert all(not i['origin'] for i in data['items'])
    assert data['notes']==['쌀 국내산','돼지고기 미국산']


def test_bilingual_variant_is_not_replaced_with_plain_dish(client):
    item=client.post('/api/menu/translate',json={'text':'치즈김밥 Cheese Gimbap 5000'}).json()['items'][0]
    assert item['name']=='치즈김밥'
    assert item['match_status']=='related'


def test_price_tokens_and_multiple_dishes_do_not_merge(client):
    value='주류 소주 맥주 4,O 00원 막걸리 3.COO원 콜라사이다 2,000원\n계절메뉴 콩국수 여름 7,000원 떡만두국 겨울 8,000원'
    items=client.post('/api/menu/translate',json={'text':value}).json()['items']
    assert [i['name'] for i in items]==['소주 맥주','막걸리','콜라사이다','콩국수','떡만두국']
    assert [i['price'] for i in items]==['4,000원','3,000원','2,000원','7,000원','8,000원']
    assert items[0]['price_original']=='4,O 00원'
    assert items[0]['price_status']=='ocr_corrected'
    assert items[0]['translation']=='Soju / Beer'
    assert items[3]['translation']=='Kongguksu (soy milk noodles)'
    assert all(not any(c.isdigit() for c in i['name']) for i in items)


def test_malformed_price_is_not_sliced_into_zero_won(client):
    item=client.post('/api/menu/translate',json={'text':'냉동만두 100,00'}).json()['items'][0]
    assert item['name']=='냉동만두'
    assert item['price']=='100,00'
    assert item['price_status']=='uncertain'
    assert item['translation']=='Frozen dumplings'


def test_drink_volume_is_not_a_price(client):
    items=client.post('/api/menu/translate',json={'text':'생맥주 500cc 4,000원\n만두 300 g 5000원'}).json()['items']
    assert len(items)==2
    assert [i['price'] for i in items]==['4,000원','5000원']
    assert '500cc' in items[0]['name']


def test_scan_keeps_menu_positions_and_excludes_origin_overlay(client,monkeypatch):
    from PIL import Image
    from io import BytesIO
    detections=[([[10,10],[190,10],[190,30],[10,30]],'비빔밥 10000원 김밥 5000원',.9),
                ([[10,35],[90,35],[90,45],[10,45]],'원산지 쌀 국내산',.9)]
    layout=menu.layout_from_detections(detections,200,100)
    monkeypatch.setattr(menu,'recognize',lambda raw:layout)
    data=BytesIO();Image.new('RGB',(200,100),'white').save(data,format='PNG')
    body=client.post('/api/menu/scan',files={'image_file':('test.png',data.getvalue(),'image/png')}).json()
    assert body['image']=={'width':200,'height':100}
    assert len(body['items'])==2
    assert body['items'][0]['origin']==['원산지 쌀 국내산']
    assert body['items'][1]['origin']==[]
    first,second=[i['bbox'] for i in body['items']]
    assert first[0]+first[2]<second[0]
    assert first[1]==second[1]==.1
    assert first[3]==pytest.approx(.2)
    for item in body['items']:
        x,y,w,h=item['bbox']
        assert 0<=x<x+w<=1 and 0<=y<y+h<=1


def test_columns_stay_separate_when_a_price_is_missing():
    def detection(x, y, width, text, height=20):
        return ([[x,y],[x+width,y],[x+width,y+height],[x,y+height]],text,.95)
    layout = menu.layout_from_detections([
        detection(20,40,90,'물냉면'),
        detection(250,34,120,'칼제비생면'),
        detection(400,34,70,'6,000원'),
        detection(20,80,90,'비빔냉면'),
        detection(150,80,70,'5,000원'),
    ],500,200)
    lines, _ = menu.menu_lines(layout['text'],layout)
    by_name = {line['name']:line for line in lines}
    assert set(by_name) == {'물냉면','칼제비생면','비빔냉면'}
    assert by_name['물냉면']['price'] == ''
    assert by_name['칼제비생면']['price'] == '6,000원'
    assert by_name['비빔냉면']['price'] == '5,000원'
    left = menu.span_box(by_name['물냉면']['span'],layout)
    right = menu.span_box(by_name['칼제비생면']['span'],layout)
    assert left[0]+left[2] < right[0]


def test_small_text_rows_and_orphan_prices_do_not_merge():
    layout = menu.layout_from_detections([
        ([[10,10],[60,10],[60,18],[10,18]],'물냉면',.9),
        ([[100,16],[150,16],[150,24],[100,24]],'칼제비생면',.9),
        ([[200,30],[240,30],[240,38],[200,38]],'6,000원',.9),
    ],300,100)
    lines, _ = menu.menu_lines(layout['text'],layout)
    assert [line['name'] for line in lines] == ['물냉면','칼제비생면']
    assert all(line['price'] == '' for line in lines)


def test_reported_chicken_and_half_dumpling_labels(client):
    body=client.post('/api/menu/translate',json={'text':'■ 닭볶음탕 Dak Bokkeumtang 2인 25,000원\n원산지 닭 : 국내산\n만두반반 6,000원'}).json()
    chicken,dumplings=body['items']
    assert chicken['name']=='닭볶음탕'
    assert chicken['translation']=='Dak bokkeumtang (spicy braised chicken)'
    assert chicken['short_translation']=='Spicy chicken stew'
    assert chicken['origin']==['원산지 닭 : 국내산']
    assert chicken['origin_en']==['Chicken : Domestic (as stated)']
    assert dumplings['translation']=='Half-and-half dumplings'
    assert dumplings['short_translation']=='Half-and-half dumplings'
    assert all(item['translation_status']=='glossary' for item in body['items'])


def test_food_modifiers_do_not_invent_half_and_half_ingredients():
    from app.food_names import known_food_name
    assert known_food_name('반반 치킨')=='Half-and-half Korean fried chicken'
    assert known_food_name('매운 닭볶음탕')=='Spicy Dak bokkeumtang'
    assert known_food_name('반반 미등록메뉴')==''


def test_reported_bad_translations_and_noise_are_not_displayed(client,monkeypatch):
    def fail_if_called(names):
        raise AssertionError('음식명을 일반 문장 번역기로 보내면 안 됩니다.')
    monkeypatch.setattr(menu,'translate_names',fail_if_called)
    body=client.post('/api/menu/translate',json={'text':"여;';\n수제비생면 5000원\n고기만두 5000원\n만두 37\n07? wdsiongo;'"}).json()
    assert len(body['items'])==2
    assert body['notes']==[]
    assert all(i['notes']==[] for i in body['items'])
    assert body['items'][0]['translation']=='Fresh sujebi noodles'
    assert body['items'][0]['candidates'][0]['name_en']=='Sujebi (hand-torn noodle soup)'
    assert body['items'][1]['translation']=='Meat dumplings'
    assert body['items'][1]['candidates'][0]['name_en']=='Meat dumplings'


def test_unreviewed_imported_name_is_not_used_as_translation(client,monkeypatch):
    monkeypatch.setattr(settings,'demo_data',True)
    item=client.post('/api/menu/translate',json={'text':'이름미검수 5000원'}).json()['items'][0]
    assert item['translation']==''
    assert item['translation_status']=='unavailable'
    assert item['candidates'][0]['name_en']==''
    assert client.post('/api/menu/translate',json={'text':'여름'}).status_code==422


def test_unreliable_price_is_not_presented_as_read(client,monkeypatch):
    item=client.post('/api/menu/translate',json={'text':'콜라사이다 2,007원'}).json()['items'][0]
    assert item['price_status']=='uncertain'
    assert item['price_original']=='2,007원'
    assert menu.span_confidence([2,5],{'regions':[{'start':0,'end':10,'confidence':.4}]})==.4


def test_gochujang_is_not_matched_to_doenjang_and_origin_is_english(client):
    response=client.post('/api/menu/translate',json={'text':'고추장찌개 Gojuchang Jjigae 6,500\n원산지 고추장 국내산'})
    assert response.status_code==200
    item=response.json()['items'][0]
    assert item['translation']=='Gochujang jjigae (red chili paste stew)'
    assert item['match_status']=='unmatched'
    assert item['candidates']==[]
    assert item['origin']==['원산지 고추장 국내산']
    assert item['origin_en']==['Gochujang (red chili paste) Domestic (as stated)']
    typo=client.post('/api/menu/translate',json={'text':'고추장찌게 6500'}).json()['items'][0]
    assert all(c['name_ko']!='된장찌개' for c in typo['candidates'])


def test_origin_translation_preserves_countries_without_guessing():
    assert menu.origin_english('원산지 돼지고기 미국산, 쌀 국내산')=='Pork USA, Rice Domestic (as stated)'
    assert 'translation review' in menu.origin_english('원산지 알수없는재료 미확인')


def test_fresh_noodle_and_set_names_are_translated_without_catalog_rows(client):
    body=client.post('/api/menu/translate',json={'text':'칼국수생면 5000원\n수제비생면 5000원\n칼제비생면 6000원\n칼국수세트 7000원\n수제비세트 7000원\n칼제비세트 8000원'}).json()
    assert len(body['items'])==6
    assert [i['translation'] for i in body['items']]==[
        'Fresh kalguksu noodles','Fresh sujebi noodles','Fresh kaljebi noodles',
        'Kalguksu set','Sujebi set','Kaljebi set']
    assert [i['short_translation'] for i in body['items']][:3]==['Fresh kalguksu','Fresh sujebi','Fresh kaljebi']
    assert all(not i['candidates'] for i in body['items'][3:])


def test_known_menu_does_not_disappear_when_price_ocr_fails(client):
    item=client.post('/api/menu/translate',json={'text':'칼제비생면'}).json()['items'][0]
    assert item['translation']=='Fresh kaljebi noodles'
    assert item['price_status']=='missing'
    assert item['price']==''


@pytest.mark.parametrize('price', ['', ' 9,000원'])
def test_menu_typo_keeps_original_line_and_candidate_with_or_without_price(client, price):
    body = client.post('/api/menu/translate', json={'text': f'비빛밥{price}\n김치찌개 8,000원'}).json()
    typo, known = body['items']
    assert typo['original'] == f'비빛밥{price}'
    assert typo['price_original'] == price.strip()
    assert typo['match_status'] == 'needs_confirmation'
    assert typo['translation'] == ''
    assert [candidate['name_ko'] for candidate in typo['candidates']] == ['비빔밥']
    assert known['translation'] == 'Kimchi jjigae'


def test_unrecognized_set_is_not_given_a_made_up_translation(client):
    item=client.post('/api/menu/translate',json={'text':'사장님세트 12000원'}).json()['items'][0]
    assert item['translation']==''
    assert item['candidates']==[]


@pytest.mark.parametrize('recognized', ['비빔냉면','비범냉면','비범 냉면'])
def test_reproduced_cold_noodle_ocr_error_is_translated(client, recognized):
    item=client.post('/api/menu/translate',json={'text':f'{recognized} 5,000원'}).json()['items'][0]
    assert item['name']=='비빔냉면'
    assert item['translation']=='Spicy mixed cold noodles'
    assert item['short_translation']=='Bibim naengmyeon'
    assert item['recognized_name']==recognized
    assert item['original']==f'{recognized} 5,000원'
    assert item['name_status']==('read' if recognized=='비빔냉면' else 'ocr_corrected')


def test_ocr_correction_does_not_replace_other_foods():
    assert menu.corrected_menu_name('비빔국수')=='비빔국수'
    assert menu.corrected_menu_name('회냉면')=='회냉면'
    assert menu.corrected_menu_name('비범정식')=='비범정식'
    assert menu.corrected_menu_name('비임밥세트') == '비임밥세트'


@pytest.mark.parametrize(('recognized_name', 'canonical', 'label'), [
    ('비임밥', '비빔밥', 'ビビンバ'),
    ('비범밥', '비빔밥', 'ビビンバ'),
    ('비범국수', '비빔국수', 'ビビングクス'),
    ('순무부찌개', '순두부찌개', 'スンドゥブチゲ'),
])
def test_scan_corrects_reproduced_ocr_errors(client, monkeypatch, recognized_name, canonical, label):
    from io import BytesIO
    from PIL import Image

    data = BytesIO()
    Image.new('RGB', (300, 120), 'white').save(data, format='PNG')
    recognized = f'{recognized_name} 10,000원'
    layout = menu.layout_from_detections([
        ([(18, 10), (168, 10), (168, 44), (18, 44)], recognized, .95),
        ([(18, 65), (152, 65), (152, 99), (18, 99)], '김밥 5,000원', .95),
    ], 300, 120)
    monkeypatch.setattr(menu, 'recognize', lambda raw: layout)
    monkeypatch.setattr(localization, 'model_request', lambda *args, **kwargs: pytest.fail('검토 문구에 모델을 호출함'))

    response = client.post('/api/menu/scan', files={'image_file': ('menu.png', data.getvalue(), 'image/png')},
                           data={'language': 'ja'})
    assert response.status_code == 200
    result = response.json()
    corrected, gimbap = result['items']
    assert result['language'] == 'ja'
    assert result['text'] == f'{recognized}\n김밥 5,000원'
    assert corrected['original'] == recognized
    assert corrected['recognized_name'] == recognized_name
    assert corrected['name'] == canonical
    assert corrected['name_status'] == 'ocr_corrected'
    assert corrected['translation'] == label
    assert corrected['price_original'] == '10,000원'
    assert corrected['bbox']
    if canonical == '비빔밥':
        assert corrected['match_status'] == 'exact'
        assert corrected['candidates'][0]['food_id'] == 1
    assert gimbap['name'] == '김밥'
    assert gimbap['name_status'] == 'read'


@pytest.mark.parametrize(('language', 'translation'), [
    ('en', 'Cold noodles with seasoned raw fish'),
    ('ja', '刺身入り冷麺'),
])
def test_hoe_naengmyeon_glossary_preserves_menu_name(client, monkeypatch, language, translation):
    monkeypatch.setattr(localization, 'model_request', lambda *args, **kwargs: pytest.fail('검토 문구에 모델을 호출함'))
    response = client.post('/api/menu/translate', json={'text': '회냉면 12,000원', 'language': language})
    assert response.status_code == 200
    item = response.json()['items'][0]
    assert item['name'] == '회냉면'
    assert item['name_status'] == 'read'
    assert item['translation'] == translation
    assert item['price_original'] == '12,000원'
    assert item['candidates'] == []


def test_typed_menu_keeps_full_notices_and_translates_each_line(client, monkeypatch):
    notices = {
        '반찬은 손님 요청에 따라 달라집니다': 'Side dishes vary on request',
        '주말 오후 4시부터 주차장 입구가 바뀝니다': 'On weekends the parking entrance changes at 4 p.m.',
    }
    monkeypatch.setattr(menu, 'short_translations', lambda db, texts, language:
                        {text: notices[text] for text in texts if text in notices})
    originals = [note.replace('오후 4시', '오후 네 시') for note in notices]
    value = '비빔밥 10,000원\n' + '\n'.join(originals)
    response = client.post('/api/menu/translate', json={'text': value, 'language': 'en'})
    assert response.status_code == 200
    item = response.json()['items'][0]
    assert item['notes'] == originals
    assert item['notes_translation'] == list(notices.values())
