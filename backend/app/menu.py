"""메뉴판을 로컬에서 인식하고 음식 후보와 선택 언어 번역을 연결합니다."""
from functools import lru_cache
from io import BytesIO
import logging
import re
import unicodedata
from difflib import SequenceMatcher
from threading import Lock
from typing import Annotated

import numpy as np
from PIL import Image
from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import get_session
from .images import InputError, MAX_BYTES, sanitize_image
from .models import Food
from .food_names import FOOD_NAMES, food_name_en, known_food_name, short_food_name
from .catalog import food_display_photos, visible_foods
from .localization import TranslationLanguage, short_translations

router = APIRouter(prefix='/api/menu', tags=['menu'])
logger = logging.getLogger(__name__)
inference_lock = Lock()
MODEL = 'Helsinki-NLP/opus-mt-ko-en'
REVISION = 'e42d1f41b66194e6d10512f8a27bebc1f4f5097e'

# 자주 쓰이는 메뉴명과 안내는 언어별 표현을 고정해 문맥이 달라지는 일을 줄입니다.
MENU_LOCALES = ('ja', 'zh-CN', 'zh-TW', 'vi', 'th', 'id')
MENU_LOCALIZED_TEXT = {
    '비빔밥': ('ビビンバ', '韩式拌饭', '韓式拌飯', 'Cơm trộn Hàn Quốc', 'บิบิมบับ', 'Bibimbap'),
    '비빔국수': ('ビビングクス', '韩式拌面', '韓式拌麵', 'Mì trộn Hàn Quốc', 'บะหมี่คลุกเกาหลี', 'Mi campur Korea'),
    '김밥': ('キンパ', '韩式紫菜包饭', '韓式紫菜包飯', 'Cơm cuộn rong biển', 'คิมบับ', 'Gimbap'),
    '김치찌개': ('キムチチゲ', '泡菜汤', '泡菜鍋', 'Canh kim chi', 'ซุปกิมจิ', 'Sup kimchi'),
    '된장찌개': ('テンジャンチゲ', '韩式大酱汤', '韓式大醬湯', 'Canh tương đậu Hàn Quốc', 'ซุปเต้าเจี้ยวเกาหลี', 'Sup pasta kedelai Korea'),
    '순두부찌개': ('スンドゥブチゲ', '嫩豆腐汤', '嫩豆腐鍋', 'Canh đậu phụ non', 'ซุปเต้าหู้อ่อนเกาหลี', 'Sup tahu lembut Korea'),
    '떡볶이': ('トッポッキ', '韩式炒年糕', '韓式炒年糕', 'Bánh gạo cay Hàn Quốc', 'ต็อกบกกี', 'Tteokbokki'),
    '불고기': ('プルコギ', '韩式烤肉', '韓式烤肉', 'Thịt nướng kiểu Hàn', 'พุลโกกิ', 'Bulgogi'),
    '냉면': ('冷麺', '韩式冷面', '韓式冷麵', 'Mì lạnh Hàn Quốc', 'บะหมี่เย็นเกาหลี', 'Mi dingin Korea'),
    '회냉면': ('刺身入り冷麺', '生鱼片冷面', '生魚片冷麵', 'Mì lạnh với cá sống', 'บะหมี่เย็นใส่ปลาดิบ', 'Mi dingin dengan ikan mentah'),
    '포장 가능': ('持ち帰り可', '可打包带走', '可外帶', 'Có thể mua mang về', 'สั่งกลับบ้านได้', 'Bisa dibawa pulang'),
    '리필 가능': ('おかわり可', '可续加', '可續加', 'Có thể gọi thêm', 'เติมได้', 'Bisa isi ulang'),
}
ORIGIN_LOCALIZED_TEXT = {
    '쌀': ('米', '大米', '米', 'Gạo', 'ข้าว', 'Beras'),
    '소고기': ('牛肉', '牛肉', '牛肉', 'Thịt bò', 'เนื้อวัว', 'Daging sapi'),
    '돼지고기': ('豚肉', '猪肉', '豬肉', 'Thịt heo', 'เนื้อหมู', 'Daging babi'),
    '닭고기': ('鶏肉', '鸡肉', '雞肉', 'Thịt gà', 'เนื้อไก่', 'Daging ayam'),
    '김치': ('キムチ', '泡菜', '泡菜', 'Kim chi', 'กิมจิ', 'Kimchi'),
    '배추': ('白菜', '大白菜', '大白菜', 'Cải thảo', 'ผักกาดขาว', 'Sawi putih'),
    '두부': ('豆腐', '豆腐', '豆腐', 'Đậu phụ', 'เต้าหู้', 'Tahu'),
    '콩': ('大豆', '大豆', '大豆', 'Đậu nành', 'ถั่วเหลือง', 'Kedelai'),
    '고춧가루': ('唐辛子粉', '辣椒粉', '辣椒粉', 'Bột ớt', 'พริกป่น', 'Bubuk cabai'),
    '고추장': ('コチュジャン', '韩式辣椒酱', '韓式辣椒醬', 'Tương ớt Hàn Quốc', 'โคชูจัง', 'Gochujang'),
    '된장': ('テンジャン', '韩式大酱', '韓式大醬', 'Tương đậu Hàn Quốc', 'เต้าเจี้ยวเกาหลี', 'Doenjang'),
    '오징어': ('イカ', '鱿鱼', '魷魚', 'Mực', 'ปลาหมึก', 'Cumi-cumi'),
    '낙지': ('テナガダコ', '长蛸', '長蛸', 'Bạch tuộc', 'หมึกสาย', 'Gurita'),
    '국내산': ('国内産（表示どおり）', '本国产（按原标注）', '本國產（按原標示）', 'Nội địa (theo ghi chú)', 'ผลิตในประเทศ (ตามที่ระบุ)', 'Dalam negeri (sesuai keterangan)'),
    '수입산': ('輸入', '进口', '進口', 'Nhập khẩu', 'นำเข้า', 'Impor'),
    '한국산': ('韓国産', '韩国产', '韓國產', 'Xuất xứ Hàn Quốc', 'จากเกาหลีใต้', 'Asal Korea Selatan'),
    '중국산': ('中国産', '中国产', '中國產', 'Xuất xứ Trung Quốc', 'จากจีน', 'Asal Tiongkok'),
    '미국산': ('米国産', '美国产', '美國產', 'Xuất xứ Hoa Kỳ', 'จากสหรัฐอเมริกา', 'Asal Amerika Serikat'),
    '호주산': ('豪州産', '澳大利亚产', '澳洲產', 'Xuất xứ Úc', 'จากออสเตรเลีย', 'Asal Australia'),
    '일본산': ('日本産', '日本产', '日本產', 'Xuất xứ Nhật Bản', 'จากญี่ปุ่น', 'Asal Jepang'),
    '베트남산': ('ベトナム産', '越南产', '越南產', 'Xuất xứ Việt Nam', 'จากเวียดนาม', 'Asal Vietnam'),
    '캐나다산': ('カナダ産', '加拿大产', '加拿大產', 'Xuất xứ Canada', 'จากแคนาดา', 'Asal Kanada'),
    '칠레산': ('チリ産', '智利产', '智利產', 'Xuất xứ Chile', 'จากชิลี', 'Asal Cile'),
}
ORIGIN_ALIASES = {'쇠고기':'소고기', '닭':'닭고기', '국산':'국내산'}
ORIGIN_ENGLISH_ALIASES = {
    'rice':'쌀', 'beef':'소고기', 'pork':'돼지고기', 'chicken':'닭고기',
    'kimchi':'김치', 'napa cabbage':'배추', 'tofu':'두부', 'soybeans':'콩', 'squid':'오징어', 'octopus':'낙지',
    'red pepper powder':'고춧가루', 'gochujang':'고추장', 'doenjang':'된장',
    'domestic (as stated)':'국내산', 'domestic':'국내산', 'imported':'수입산',
    'south korea':'한국산', 'china':'중국산', 'united states':'미국산', 'usa':'미국산',
    'australia':'호주산', 'japan':'일본산', 'vietnam':'베트남산', 'canada':'캐나다산', 'chile':'칠레산',
}
ORIGIN_TOKEN = re.compile('|'.join([
    *sorted((*ORIGIN_LOCALIZED_TEXT, *ORIGIN_ALIASES), key=len, reverse=True),
    *(r'(?<!\w)' + re.escape(term) + r'(?!\w)' for term in sorted(ORIGIN_ENGLISH_ALIASES, key=len, reverse=True)),
]), re.I)


@lru_cache(maxsize=1)
def ocr_reader():
    import easyocr
    return easyocr.Reader(['ko', 'en'], gpu=False, verbose=False,
                          model_storage_directory=f'{settings.ai_cache_dir}/menu-ocr', download_enabled=False)


@lru_cache(maxsize=1)
def translator():
    import torch
    from transformers import MarianMTModel, MarianTokenizer
    torch.set_num_threads(4)
    args = {'cache_dir': settings.ai_cache_dir, 'local_files_only': True, 'revision': REVISION}
    return MarianTokenizer.from_pretrained(MODEL, **args), MarianMTModel.from_pretrained(MODEL, **args).eval()


def translate_names(names):
    if not names:
        return []
    import torch
    tokenizer, model = translator()
    translated = []
    with torch.inference_mode():
        for start in range(0, len(names), 8):
            batch = tokenizer(names[start:start+8], return_tensors='pt', padding=True, truncation=True, max_length=128)
            result = model.generate(**batch, max_new_tokens=128, num_beams=2)
            translated.extend(tokenizer.batch_decode(result, skip_special_tokens=True))
    return translated


def normalize(value):
    return re.sub(r'[\s·.\-_]', '', unicodedata.normalize('NFC', value)).casefold()


def recognize(raw):
    with Image.open(BytesIO(raw)) as image:
        image.thumbnail((2400, 2400))
        width, height = image.size
        result = ocr_reader().readtext(np.asarray(image), detail=1, paragraph=False, workers=0,
                                       mag_ratio=1.5, canvas_size=3000, width_ths=.2)
    return layout_from_detections(result, width, height)


def layout_from_detections(result, width, height):
    """OCR 위치를 원본 이미지 비율 좌표와 텍스트 범위로 함께 보존합니다."""
    rows = []
    for box, value, confidence in sorted(result, key=lambda r: (min(p[1] for p in r[0]), min(p[0] for p in r[0]))):
        y = sum(p[1] for p in box) / 4
        h = max(p[1] for p in box) - min(p[1] for p in box)
        # 작은 글씨에서도 서로 다른 행을 합치지 않고 가장 가까운 기준선을 선택합니다.
        nearby = [r for r in rows if abs(r['y']-y) < min(r['height'], h)*.45]
        row = min(nearby, key=lambda r: abs(r['y']-y)) if nearby else None
        if row is None:
            row = {'y':y, 'height':h, 'parts':[]}
            rows.append(row)
        row['parts'].append((box, value, float(confidence)))
    content, regions = '', []
    for row in rows:
        if content:
            content += '\n'
        previous_box = None
        for index, (box, value, confidence) in enumerate(sorted(row['parts'], key=lambda r:min(p[0] for p in r[0]))):
            if index:
                gap = min(p[0] for p in box)-max(p[0] for p in previous_box)
                text_height = min(max(p[1] for p in b)-min(p[1] for p in b) for b in (box, previous_box))
                # 가격을 못 읽어도 먼 열의 이름까지 한 메뉴로 이어 붙이지 않습니다.
                new_cell = gap > text_height*1.5 and not PRICE.match(value.strip())
                content += '\n' if new_cell else ' '
            left, top = max(0, min(p[0] for p in box)/width), max(0, min(p[1] for p in box)/height)
            right, bottom = min(1, max(p[0] for p in box)/width), min(1, max(p[1] for p in box)/height)
            regions.append({'start':len(content), 'end':len(content)+len(value), 'text':value,
                            'bbox':[float(left),float(top),float(right-left),float(bottom-top)], 'confidence':confidence})
            content += value
            previous_box = box
    return {'text':content, 'width':width, 'height':height, 'regions':regions}


def span_box(span, layout):
    """한 OCR 상자에 여러 메뉴가 있으면 문자 폭 비율로 영역을 나눕니다."""
    if not layout:
        return None
    boxes = []
    for region in layout['regions']:
        start, end = max(span[0],region['start']), min(span[1],region['end'])
        if end <= start:
            continue
        weights = [2 if unicodedata.east_asian_width(c) in ('W','F') else 1 for c in region['text']]
        total = max(1,sum(weights))
        x,y,w,h = region['bbox']
        left = x+w*sum(weights[:start-region['start']])/total
        right = x+w*sum(weights[:end-region['start']])/total
        boxes.append([left,y,right,y+h])
    if not boxes:
        return None
    x,y = min(b[0] for b in boxes),min(b[1] for b in boxes)
    return [x,y,max(b[2] for b in boxes)-x,max(b[3] for b in boxes)-y]


def span_confidence(span, layout):
    if not layout or not span:
        return None
    values = [r['confidence'] for r in layout['regions'] if min(span[1],r['end'])>max(span[0],r['start'])]
    return min(values) if values else None


# 쉼표가 있는 숫자를 먼저 통째로 읽어 4,O 00원에서 00원만 잘라내지 않습니다.
PRICE = re.compile(r'(?<![0-9A-Za-z,.])(?:₩\s*)?(?:[0-9]{1,3}\s*[,，.]\s*[0-9OoCcＣＯ]{1,3}(?:[ \t]+[0-9OoCcＣＯ]{1,3})*|[0-9][0-9OoCcＣＯ]{2,6}|[0-9]+(?:\.[0-9]+)?\s*(?:천원|만원|원))(?:[ \t]*원)?(?![0-9A-Za-z,.])')


def price_value(raw):
    numeric = re.sub(r'[₩원\s]', '', raw)
    fixed = numeric.translate(str.maketrans({'O':'0','o':'0','C':'0','c':'0','Ｃ':'0','Ｏ':'0','，':','}))
    digits = re.sub(r'[,.]', '', fixed)
    if digits.isdigit() and int(digits)>=1000 and int(digits)%10:
        return raw, 'uncertain'
    # 자릿수가 불명확한 가격은 값을 추측하거나 0원으로 확정하지 않습니다.
    if re.fullmatch(r'\d{1,3}[,.]\d{3}', fixed):
        return fixed.replace('.', ',')+('원' if raw.rstrip().endswith('원') else ''), 'ocr_corrected' if fixed!=numeric else 'read'
    if re.fullmatch(r'\d{3,7}', fixed):
        return fixed+('원' if raw.rstrip().endswith('원') else ''), 'ocr_corrected' if fixed!=numeric else 'read'
    return raw, 'uncertain'


HEADINGS = {'식사류', '식사', '메뉴', '메뉴판', '메인메뉴', '요리류', '안주류', '주류', '음료', '음료수', '사이드메뉴', '메뉴안내', '가격표', 'menu', 'meals', 'drinks'}
ORIGIN = re.compile(r'원\s*산\s*지|국내산|국산|수입산|[가-힣]+산\s*(?:[,，:：)]|$)|country\s+of\s+origin', re.I)
MENU_TRANSLATIONS = {
    **FOOD_NAMES,
    '회냉면': 'Cold noodles with seasoned raw fish',
    '소주': 'Soju', '맥주': 'Beer', '소주맥주': 'Soju / Beer', '소주,맥주': 'Soju / Beer',
    '막걸리': 'Makgeolli (rice wine)', '콜라': 'Cola', '사이다': 'Lemon-lime soda',
    '콜라사이다': 'Cola / lemon-lime soda', '콜라,사이다': 'Cola / lemon-lime soda',
    '냉동만두': 'Frozen dumplings', '냉면세트': 'Cold noodle set',
    '콩국수': 'Kongguksu (soy milk noodles)', '떡만두국': 'Rice cake and dumpling soup',
}



def meaningful_note(value, *, typed=False):
    """메뉴 안내 근거가 없는 짧은 글자·문장부호·워터마크는 숨깁니다."""
    letters = re.findall(r'[가-힣A-Za-z]', value)
    if len(letters) < 3:
        return False
    if ORIGIN.search(value):
        return True
    # 직접 입력한 문장은 허용하되 OCR 숫자 조각과 잘못 붙은 워터마크는 계속 거릅니다.
    if typed and re.search(r'(?:[가-힣]{2,}\s+){2}[가-힣]{2,}|(?:[A-Za-z]{2,}\s+){2}[A-Za-z]{2,}', value):
        return True
    return bool(re.search(r'제공|포함|추가|포장|셀프|리필|주문|알레르기|매운맛|곱빼기|영업|휴무|주차|반찬|브레이크\s*타임|라스트\s*오더|[0-9]+\s*(?:개|인분|그램|ml|cc)|\b(?:included|extra|takeout|allergen|refill)\b',value,re.I))


def origin_english(value):
    """명시된 재료·국가만 번역하고 원문에 없는 원산지는 추론하지 않습니다."""
    terms = {'고추장':'Gochujang (red chili paste)', '된장':'Doenjang (soybean paste)',
             '돼지고기':'Pork', '쇠고기':'Beef', '소고기':'Beef', '닭고기':'Chicken', '닭':'Chicken',
             '고춧가루':'Red pepper powder', '김치':'Kimchi', '배추':'Napa cabbage',
             '두부':'Tofu', '쌀':'Rice', '콩':'Soybeans', '오징어':'Squid', '낙지':'Octopus',
             '국내산':'Domestic (as stated)', '국산':'Domestic (as stated)', '수입산':'Imported',
             '한국산':'South Korea', '중국산':'China', '미국산':'USA', '호주산':'Australia',
             '일본산':'Japan', '베트남산':'Vietnam', '캐나다산':'Canada', '칠레산':'Chile'}
    result = re.sub(r'^\s*원\s*산\s*지\s*[:：]?', '', value).strip()
    for key in sorted(terms,key=len,reverse=True):
        result=result.replace(key,terms[key])
    if re.search('[가-힣]', result):
        return 'Origin information needs translation review. Please view the original text.'
    return result


def note_english(value):
    if not re.search('[가-힣]',value):
        return value
    if ORIGIN.search(value):
        return origin_english(value)
    return 'Additional menu information needs translation review. Please view the original text.'


def localized_origin(value, language):
    """확인할 수 있는 재료와 원산지 표기만 용어집으로 옮깁니다."""
    if language == 'ko' and re.search('[가-힣]', value):
        return value
    source = re.sub(r'^\s*(?:원\s*산\s*지|country\s+of\s+origin)\s*[:：]?', '', value, flags=re.I).strip()
    if not ORIGIN_TOKEN.search(source) or any(char.isalpha() for char in ORIGIN_TOKEN.sub('', source)):
        return None
    index = None if language == 'ko' else MENU_LOCALES.index(language)

    def translate(match):
        token = match[0].casefold()
        canonical = ORIGIN_ALIASES.get(token) or ORIGIN_ENGLISH_ALIASES.get(token) or token
        return canonical if index is None else ORIGIN_LOCALIZED_TEXT[canonical][index]

    return ORIGIN_TOKEN.sub(translate, source)


def compatible_food(name, candidate):
    # 찌개의 공통 어미가 비슷해도 주재료가 다른 음식은 사진 후보로 내보내지 않습니다.
    return all(term not in name or term in candidate for term in ('고추장','된장','김치','순두부','청국장'))


def menu_name(value):
    value = value.strip(' \t■□▪▫●○•·')
    # 한글 뒤의 병기 영문만 분리합니다. LA갈비와 치즈김밥의 수식어는 보존합니다.
    match = re.match(r'^([가-힣][가-힣\s·()/-]*)(?=[A-Za-z])', value)
    value = match.group(1).strip() if match else value.strip()
    value = re.sub(r'^(?:주류|계절[메더머]뉴)\s*', '', value)
    return re.sub(r'\s*(?:여름|겨울|겨움)$', '', value).strip()


def corrected_menu_name(name):
    """실제 OCR에서 재현한 오독만 보정하고 임의의 유사 음식으로 바꾸지 않습니다."""
    corrections = {
        '비임밥': '비빔밥',
        '비범밥': '비빔밥',
        '비범국수': '비빔국수',
        '비범냉면': '비빔냉면',
        '순무부찌개': '순두부찌개',
    }
    return corrections.get(normalize(name), name)


def menu_lines(value, layout=None):
    lines, notes = [], []
    origin_section = False
    offset = 0
    for source_line in value.splitlines(keepends=True):
        line_start = offset + len(source_line)-len(source_line.lstrip())
        offset += len(source_line)
        raw = source_line.strip()
        if not raw:
            continue
        compact = normalize(raw).strip(':：')
        if compact in HEADINGS:
            origin_section = False
            continue
        if compact in ('원산지', '원산지표시', '원산지안내', '원산지표시판'):
            origin_section = True
            continue
        if ORIGIN.search(raw):
            if lines and not origin_section:
                target = lines[-1]
                if layout:
                    origin_box = span_box([line_start,line_start+len(raw)],layout)
                    candidates = []
                    for line in lines:
                        box = span_box(line['span'],layout)
                        if box and origin_box:
                            overlap = min(box[0]+box[2],origin_box[0]+origin_box[2])-max(box[0],origin_box[0])
                            gap = origin_box[1]-(box[1]+box[3])
                            if overlap > 0 and gap >= -.02:
                                candidates.append((max(0,gap),abs(box[0]-origin_box[0]),line))
                    # 다른 열의 마지막 메뉴에 원산지를 임의로 붙이지 않습니다.
                    target = min(candidates,key=lambda c:c[:2])[2] if candidates else None
                if target is not None:
                    target['origin'].append(raw)
                else:
                    notes.append(raw)
            else:
                notes.append(raw)
            continue
        if origin_section:
            notes.append(raw)
            continue
        start = 0
        for match in PRICE.finditer(raw):
            # 용량·수량 표기는 가격이 아닙니다. cc의 c를 0으로 보정하지 않습니다.
            if re.fullmatch(r'\d+\s*cc', match.group(), re.I) or re.match(r'\s*(?:cc|ml|kg|g|인분|개)(?:\b|$)',raw[match.end():],re.I):
                continue
            name = raw[start:match.start()].strip(' .·:-')
            if name:
                price, price_status = price_value(match.group())
                display_name = menu_name(name)
                if not display_name:
                    notes.append(raw[start:match.end()].strip())
                    start = match.end()
                    continue
                name_start = raw.find(display_name, start, match.start())
                if name_start < 0:
                    name_start = start
                lines.append({'original':raw[start:match.end()].strip(), 'name':display_name,
                              'price':price, 'price_original':match.group(), 'price_status':price_status,
                              'price_span':[line_start+match.start(),line_start+match.end()],
                              'span':[line_start+name_start,line_start+name_start+len(display_name)], 'origin':[], 'notes':[]})
            elif lines and not lines[-1]['price'] and not layout:
                lines[-1]['original'] += ' '+match.group()
                lines[-1]['price'], lines[-1]['price_status'] = price_value(match.group())
                lines[-1]['price_original'] = match.group()
                lines[-1]['price_span'] = [line_start+match.start(),line_start+match.end()]
            start = match.end()
        tail = raw[start:].strip(' .·:-')
        if tail:
            lines.append({'original':tail, 'name':menu_name(tail), 'price':'', 'price_original':'', 'price_status':'missing',
                          'span':[line_start+start,line_start+len(raw)], 'origin':[], 'notes':[]})
    if len(lines) > 40:
        raise InputError(422, 'MENU_TOO_LONG', '메뉴는 한 번에 40줄 이하로 나눠 주세요.')
    return lines, notes


def resolve_menu(db, value, layout=None, *, typed=False):
    foods = db.scalars(select(Food).where(visible_foods()).order_by(Food.food_id)).all()
    photos = food_display_photos(db, [food.food_id for food in foods])
    items = []
    lines, notes = menu_lines(value, layout)
    for line in lines:
        original, recognized_name, price = line['original'], line['name'], line['price']
        name = corrected_menu_name(recognized_name)
        key = normalize(name)
        if not key:
            continue
        known_translation = MENU_TRANSLATIONS.get(key) or known_food_name(name)
        matches = [f for f in foods if key in (normalize(f.name_ko), normalize(food_name_en(f)))]
        status = 'exact' if len(matches) == 1 else 'needs_confirmation' if matches else 'unmatched'
        if not matches and not any(word in key for word in ('모둠', '세트', '정식', '추천')):
            matches = sorted([f for f in foods if normalize(f.name_ko) in key and compatible_food(key,normalize(f.name_ko))], key=lambda f: -len(f.name_ko))[:3]
            if matches:
                status = 'related' if len(matches) == 1 else 'needs_confirmation'
            elif len(key) >= 3 and not known_translation:
                # OCR 오타 후보는 정확한 연결로 확정하지 않고 따로 표시합니다.
                nearby = [(SequenceMatcher(None, key, normalize(f.name_ko)).ratio(), f) for f in foods if compatible_food(key,normalize(f.name_ko))]
                matches = [f for score, f in sorted(nearby, key=lambda pair: -pair[0]) if score >= .65 and (
                    price or (re.fullmatch('[가-힣]+', name) and len(key) == len(normalize(f.name_ko))
                              and sum(a != b for a, b in zip(key, normalize(f.name_ko))) == 1)
                )][:3]
                if matches:
                    status = 'needs_confirmation'
        # 가격이 없어도 오타의 음식 후보가 있으면 메뉴 항목으로 남깁니다.
        if not price and not known_translation and status not in ('exact', 'needs_confirmation'):
            if items:
                items[-1]['notes'].append(original)
                items[-1]['origin'].extend(line['origin'])
            else:
                notes.append(original)
                notes.extend(line['origin'])
            continue
        item = {'original': original, 'name': name, 'price': price, 'origin': line['origin'], 'notes': line['notes'], 'translation': '',
                'recognized_name':recognized_name, 'name_status':'ocr_corrected' if name!=recognized_name else 'read',
                'bbox':span_box(line['span'],layout), 'price_original':line['price_original'], 'price_status':line['price_status'],
                'translation_status': 'catalog' if status == 'exact' else 'machine', 'match_status': status,
                'candidates': [{'food_id': f.food_id, 'name_ko': f.name_ko, 'name_en': food_name_en(f),
                                'photos': photos.get(f.food_id, [])} for f in matches[:3]]}
        confidence = span_confidence(line.get('price_span'),layout)
        if confidence is not None and confidence < .75:
            item['price_status'] = 'uncertain'
        if known_translation:
            # 검수한 음식 용어는 이전 수집 과정의 기계 번역보다 우선합니다.
            item['translation'] = known_translation
            item['translation_status'] = 'glossary'
            if status == 'exact':
                item['candidates'][0]['name_en'] = item['translation']
        elif status == 'exact':
            item['translation'] = food_name_en(matches[0])
            if not item['translation']:
                item['translation_status'] = 'unavailable'
        elif item['bbox'] and item['bbox'][0] <= .001 and not matches:
            # 사진 왼쪽에서 잘린 이름을 다른 음식명으로 번역하지 않습니다.
            item['translation'] = 'Name partly cut off'
            item['translation_status'] = 'needs_confirmation'
        elif status == 'needs_confirmation':
            # 오인식 가능성이 있는 이름을 억지로 번역하지 않습니다.
            item['translation_status'] = 'needs_confirmation'
        elif any(char.isalpha() for char in name) and not re.search('[가-힣ㄱ-ㅎㅏ-ㅣᄀ-ᇿ]', name):
            item['translation'], item['translation_status'] = name, 'original'
        else:
            item['translation_status'] = 'unavailable'
        items.append(item)
    notes = [note for note in notes if meaningful_note(note, typed=typed)]
    if not items and not (typed and notes):
        raise InputError(422, 'MENU_EMPTY', '메뉴명과 가격을 찾지 못했어요. 메뉴 부분이 잘 보이게 다시 촬영해 주세요.')
    for item in items:
        item['notes'] = [note for note in item['notes'] if meaningful_note(note, typed=typed)]
        item['origin'] = [note for note in item['origin'] if meaningful_note(note)]
        item['origin_en'] = [origin_english(note) for note in item['origin']]
        item['notes_en'] = [note_english(note) for note in item['notes']]
        item['short_translation'] = short_food_name(item['name'],item['translation'])
    return {'text': value if isinstance(value, str) else '', 'items': items, 'notes': notes, 'notes_en':[note_english(note) for note in notes]}


KOREAN_CLOCK_HOURS = {
    word: number for number, word in enumerate(
        ('한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'), 1
    )
}
KOREAN_CLOCK = re.compile(r'(오전|오후)\s*(열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*시')


def menu_note_source(note):
    # 원문 표시는 보존하고 번역 입력의 시각은 숫자로 통일해 수량 검사에서 같은 시각으로 비교합니다.
    return KOREAN_CLOCK.sub(lambda match: f'{match[1]} {KOREAN_CLOCK_HOURS[match[2]]}시', note)


def localize_menu(db, result, language):
    """문구만 번역하고 인식 위치, 가격, 원문과 음식 후보는 유지합니다."""
    result['language'] = language
    names = []
    notes = result['notes'] + [note for item in result['items'] for note in item['notes']]
    note_sources = {note: menu_note_source(note) if language != 'ko' else note for note in notes}
    texts = list(note_sources.values())
    origins = set()
    for item in result['items']:
        source = item['name']
        if item['match_status'] == 'exact' and not re.search('[가-힣]', source):
            source = item['candidates'][0]['name_ko']
        if item['translation_status'] == 'needs_confirmation':
            source = None
        names.append(source)
        if source and language != 'en':
            texts.append(source)
        origins.update(item['origin'])
        if language != 'en':
            texts.extend(candidate['name_ko'] for candidate in item['candidates'])
    origins.update(text for text in texts if ORIGIN.search(text))

    reviewed = {}
    if language in MENU_LOCALES:
        index = MENU_LOCALES.index(language)
        reviewed = {text: translations[index] for text, translations in MENU_LOCALIZED_TEXT.items()}
    translations = short_translations(db, [text for text in texts if text not in reviewed and text not in origins], language)
    translations.update(reviewed)
    translations.update({text: origin_english(text) if language == 'en' else localized_origin(text, language)
                         for text in origins})

    result['notes_translation'] = [translations.get(note_sources[note]) for note in result['notes']]
    for item, source in zip(result['items'], names):
        if language != 'en':
            target = translations.get(source) or ''
            item['translation'] = item['short_translation'] = target
            if target == source:
                item['translation_status'] = 'original'
            elif source in reviewed:
                item['translation_status'] = 'glossary'
            elif target:
                item['translation_status'] = 'machine'
            elif source:
                item['translation_status'] = 'unavailable'
        item['origin_translation'] = [translations.get(note) for note in item['origin']]
        item['notes_translation'] = [translations.get(note_sources[note]) for note in item['notes']]
        for candidate in item['candidates']:
            candidate['name_localized'] = candidate['name_en'] if language == 'en' else translations.get(candidate['name_ko'])
    return result


class MenuText(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    language: TranslationLanguage = 'en'


@router.post('/translate')
def translate_menu(body: MenuText, db: Annotated[Session, Depends(get_session)]):
    result = resolve_menu(db, body.text, typed=True)
    return localize_menu(db, result, body.language)


@router.post('/scan')
def scan_menu(db: Annotated[Session, Depends(get_session)], image_file: UploadFile = File(...),
              language: Annotated[TranslationLanguage, Form()] = 'en'):
    try:
        raw = sanitize_image(image_file.file.read(MAX_BYTES+1))
    finally:
        image_file.file.close()
    if not inference_lock.acquire(timeout=8):
        raise InputError(429, 'MENU_BUSY', '다른 메뉴를 처리 중입니다. 잠시 후 다시 시도해 주세요.')
    try:
        try:
            recognized = recognize(raw)
            layout = recognized if isinstance(recognized, dict) else None
            value = layout['text'] if layout else recognized
        except (OSError, ImportError, RuntimeError):
            logger.exception('menu_ocr_unavailable')
            raise InputError(503, 'MENU_OCR_UNAVAILABLE', '문자 인식을 사용할 수 없어요. 잠시 후 다시 시도해 주세요.') from None
        if len(value) > 4000:
            raise InputError(422, 'MENU_TOO_LONG', '메뉴판 부분을 나눠서 촬영해 주세요.')
        result = resolve_menu(db, value, layout)
        result.update(text=value, ocr_engine='easyocr-local', image={'width':layout['width'],'height':layout['height']} if layout else None)
    finally:
        inference_lock.release()
    return localize_menu(db, result, language)
