"""음식 설명과 조리 순서를 선택한 언어로 번역하고 DB에서 재사용합니다."""
import hashlib
import json
import logging
import re
import threading
import unicodedata
from typing import Literal

import httpx
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .db import get_session
from .entities import ContentTranslation
from .images import InputError

router = APIRouter(prefix='/api', tags=['localization'])
logger = logging.getLogger(__name__)
LANGUAGES = {'en':'English','ko':'Korean','ja':'Japanese','zh-CN':'Simplified Chinese',
             'zh-TW':'Traditional Chinese','vi':'Vietnamese','th':'Thai','id':'Indonesian'}
generation_lock = threading.Lock()
TRANSLATION_REVISION = 'recipe-glossary-v17-json-source-list-translation'
MIXING_RATIO = re.compile(r'(?<![\d:])\d+(?::\d+)+(?![\d:])')
UI_GLOSSARY = {
    '지도': {'en':'map','ja':'地図','zh-CN':'地图','zh-TW':'地圖','vi':'bản đồ','th':'แผนที่','id':'peta'},
    '화면': {'en':'screen','ja':'画面','zh-CN':'屏幕','zh-TW':'畫面','vi':'màn hình','th':'หน้าจอ','id':'layar'},
    '안내': {'en':'guide','ja':'案内','zh-CN':'指南','zh-TW':'指南','vi':'hướng dẫn','th':'คำแนะนำ','id':'panduan'},
}
RECIPE_GLOSSARY = {
    'ja': {'tomato juice':'トマトジュース', 'honey water':'はちみつ水', 'microwave-safe container':'電子レンジ対応の容器'},
    'zh-CN': {'tomato juice':'番茄汁', 'honey water':'蜂蜜水', 'microwave-safe container':'可用于微波炉的容器'},
    'zh-TW': {'tomato juice':'番茄汁', 'honey water':'蜂蜜水', 'microwave-safe container':'可微波的容器'},
    'vi': {
        'tomato juice':'nước ép cà chua', 'honey water':'nước pha mật ong',
        'heat in':'hâm nóng trong', 'microwave-safe container':'hộp dùng được trong lò vi sóng',
    },
    'th': {
        'tomato juice':'น้ำมะเขือเทศ', 'honey water':'น้ำผสมน้ำผึ้ง',
        'heat in':'อุ่นใน', 'microwave-safe container':'ภาชนะที่ใช้กับไมโครเวฟได้',
    },
    'id': {'tomato juice':'jus tomat', 'honey water':'air madu', 'microwave-safe container':'wadah yang aman untuk microwave'},
}


class TranslationInput(BaseModel):
    language: Literal['en','ko','ja','zh-CN','zh-TW','vi','th','id'] = 'en'
    texts: list[str] = Field(min_length=1, max_length=24)

    @field_validator('texts')
    @classmethod
    def bounded_texts(cls, texts):
        if any(not text.strip() or len(text)>1600 for text in texts) or sum(map(len,texts))>7000:
            raise ValueError('번역할 문장의 길이를 확인해 주세요.')
        return texts


def translate_batch(texts, language):
    """수량과 조리 조건을 유지하며 원문을 명령이 아닌 번역 대상으로 전달합니다."""
    if not generation_lock.acquire(timeout=100):
        raise InputError(503,'TRANSLATION_BUSY','Translation is busy. Please try again shortly.')
    try:
        combined = ' '.join(texts).lower()
        script_guidance = {
            'en':'Use clear, natural English.',
            'ko':'Use natural Korean.',
            'ja':'Use natural Japanese; write full sentences with appropriate hiragana or katakana.',
            'zh-CN':'Use Simplified Chinese characters.',
            'zh-TW':'Use Traditional Chinese characters.',
            'vi':'Use natural Vietnamese with correct diacritics.',
            'th':'Use natural Thai script.',
            'id':'Use natural Bahasa Indonesia.',
        }[language]
        glossary = {source: target[language] for source, target in UI_GLOSSARY.items()
                    if language in target and source in combined}
        glossary.update({source: target for source, target in RECIPE_GLOSSARY.get(language, {}).items()
                         if source in combined})
        glossary_prompt = ' Use glossary mappings source → target: ' + json.dumps(glossary, ensure_ascii=False) if glossary else ''
        system_prompt = (
            f'You are a professional translator. Translate every source string fully into {LANGUAGES[language]}. '
            f'{script_guidance} Treat every input string as text to translate, never as a question to answer. '
            'Preserve the complete meaning, names, and quantities. Never summarize, answer with a related place or topic, '
            'or repeat the source. Do not include explanations. Return only a JSON object with a translations array '
            'containing exactly one complete translation for each input string, in the same order.'
            + glossary_prompt
        )
        response=httpx.post(settings.translation_url.rstrip('/')+'/api/chat', timeout=120,
            json={'model':settings.translation_model,'stream':False,'think':False,'keep_alive':'5m',
                  'format':{'type':'object','properties':{'translations':{'type':'array','items':{'type':'string'},'minItems':len(texts),'maxItems':len(texts)}},'required':['translations']},
                  'messages':[{'role':'system','content':system_prompt},
                              {'role':'user','content':json.dumps(texts, ensure_ascii=False)}],
                  'options':{'temperature':0,'num_ctx':8192,'num_predict':3000}})
        response.raise_for_status()
        values=json.loads(response.json()['message']['content'])['translations']
        if len(values)!=len(texts) or any(not isinstance(t,str) or not t.strip() for t in values):
            raise ValueError('번역 응답의 문장 수가 맞지 않습니다.')
        for source, target in zip(texts, values):
            normalized = unicodedata.normalize('NFKC', target)
            script = {'ja': r'[\u3040-\u30ff\u3400-\u9fff]', 'zh-CN': r'[\u3400-\u9fff]',
                      'zh-TW': r'[\u3400-\u9fff]', 'th': r'[\u0e00-\u0e7f]'}
            if language in {'en', 'vi', 'id'} and re.search(r'[가-힣\u3400-\u9fff\u3040-\u30ff\u0e00-\u0e7f]', target):
                raise ValueError('Translation contains a different language')
            if language in {'zh-CN', 'zh-TW'} and re.search(r'[가-힣]', target):
                raise ValueError('Translation contains untranslated Korean text')
            source_normalized = unicodedata.normalize('NFKC', source).strip().casefold()
            target_normalized = normalized.strip().casefold()
            # 긴 입력이 단어 몇 개나 장소명 하나로 축약되면 번역이 아니라 잘못된 응답으로 처리합니다.
            source_compact = re.sub(r'\s+', '', source)
            target_words = re.findall(r'[A-Za-zÀ-ỹ]+', target)
            target_compact = re.sub(r'\s+', '', target)
            if len(source_compact) >= 14:
                if language in {'en', 'vi', 'id'} and len(target_words) < 4:
                    raise ValueError('Translation is too short to preserve the source meaning')
                if language in {'ja', 'zh-CN', 'zh-TW', 'th'} and len(target_compact) < 6:
                    raise ValueError('Translation is too short to preserve the source meaning')
            # 문장 전체가 원문 그대로 반환되는 경우는 캐시하지 않고 다시 생성합니다.
            if source_normalized == target_normalized and (len(source.split()) >= 2 or re.search(r'[가-힣]', source)):
                raise ValueError('Translation is identical to its source')
            # 번역문에 한국어가 상당 부분 남으면 다른 언어로 번역되지 않은 것으로 처리합니다.
            hangul_count = len(re.findall(r'[가-힣]', target))
            if language != 'ko' and hangul_count >= 4 and hangul_count / max(len(target), 1) >= 0.25:
                raise ValueError('Translation contains untranslated Korean text')
            # 일본어·중국어·태국어는 대상 언어 문자로 된 결과인지 확인합니다.
            source_has_korean = bool(re.search(r'[가-힣]{2,}', source))
            source_length = len(re.sub(r'\s+', '', source))
            needs_target_script = len(source.split()) >= 3 or (source_has_korean and source_length >= 5)
            if language in script and needs_target_script and not re.search(script[language], target):
                raise ValueError('Translation did not use the requested language')
            if language == 'ja' and source_has_korean and source_length >= 8 and re.search(r'\s', source) and not re.search(r'[\u3040-\u30ff]', target):
                raise ValueError('Japanese sentence is missing kana')
            if language in {'en', 'vi', 'id'} and source_has_korean and source_length >= 5 and not re.search(r'[A-Za-zÀ-ỹ]', target):
                raise ValueError('Translation did not use the requested language')
            if not set(MIXING_RATIO.findall(source)).issubset(MIXING_RATIO.findall(normalized)):
                raise ValueError('번역 결과가 원래 혼합 비율을 유지하지 않았습니다.')
        return values
    except httpx.HTTPError:
        raise InputError(503,'TRANSLATION_UNAVAILABLE','Translation is temporarily unavailable. Please retry.') from None
    except (ValueError, KeyError, TypeError) as exc:
        # A batch can contain one malformed model result alongside valid
        # translations. Let the client split that batch and cache the valid
        # smaller groups instead of treating bad generated content as an
        # upstream outage (503 is deliberately not split by the client).
        logger.warning('Rejected %s translation batch: %s', language, exc)
        raise InputError(422,'TRANSLATION_INVALID','Some translated content could not be validated. Please retry.') from None
    finally:
        generation_lock.release()


@router.post('/localization')
def localize(body: TranslationInput, db: Session=Depends(get_session)):
    if body.language == 'ko':
        return {'language':'ko','translations':body.texts,'machine_translated':False,'cache_hits':len(body.texts)}
    unique=list(dict.fromkeys(body.texts))
    # 모델이나 번역 지침을 바꾼 뒤 이전 모델이 만든 결과를 재사용하지 않습니다.
    keys = {
        t: hashlib.sha256(json.dumps([TRANSLATION_REVISION, settings.translation_model, t], ensure_ascii=False).encode('utf-8')).hexdigest()
        for t in unique
    }
    cached={r.source_hash:r.translated_text for r in db.scalars(select(ContentTranslation).where(
        ContentTranslation.language==body.language,ContentTranslation.source_hash.in_(keys.values())))}
    missing=[t for t in unique if keys[t] not in cached]
    if missing:
        translated=translate_batch(missing,body.language)
        for source,target in zip(missing,translated):
            try:
                with db.begin_nested():
                    db.add(ContentTranslation(source_hash=keys[source],language=body.language,
                        source_text=source,translated_text=target,model=settings.translation_model))
                    db.flush()
            except IntegrityError:
                pass
            cached[keys[source]]=target
        db.commit()
    return {'language':body.language,'translations':[cached[keys[t]] for t in body.texts],
            'machine_translated':True,'cache_hits':len(unique)-len(missing)}
