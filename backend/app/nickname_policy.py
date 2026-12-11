"""닉네임의 욕설·비하·성적 표현과 간단한 구분 문자 우회를 검사합니다."""
import re
import unicodedata

from .images import InputError


def _fold(value):
    # 완성형·호환 자모·분리 자모를 같은 비교 문자열로 맞춥니다.
    result = []
    for char in unicodedata.normalize('NFKD', value.casefold()):
        if '\u11a8' <= char <= '\u11c2':
            name = unicodedata.name(char).replace('JONGSEONG', 'CHOSEONG')
            try:
                char = unicodedata.lookup(name)
            except KeyError:
                pass
        if unicodedata.category(char)[0] in ('L', 'N'):
            result.append(char)
    return ''.join(result)


_KOREAN = (
    '씨발', '시발', '씨팔', '시팔', '씨바', '씹새', '개새끼', '개세끼', '개색기',
    '병신', '븅신', '빙신', '지랄', '좆', '존나', '졸라', '엿먹어', '꺼져',
    '느금마', '니애미', '니에미', '니애비', '니에비', '애미뒤진', '애비뒤진',
    '보지', '자지', '섹스', '강간', '성희롱', '한남충', '한녀충', '짱깨',
    'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅈㄹ', 'ㅈ같',
)
_COMPACT = tuple(_fold(word) for word in (*_KOREAN, 'fuck', 'nigger', 'nigga', 'shithead', 'sexy'))
_ENGLISH_WORDS = re.compile(r'(?<![a-z])(?:shit|bitch|cunt|porn|sex|asshole)(?![a-z])')


def ensure_allowed_nickname(value):
    normalized = unicodedata.normalize('NFKC', value).casefold()
    # 일반 단어의 일부를 무조건 욕설로 처리하지 않습니다. 다른 욕설은 계속 검사합니다.
    compact = _fold(normalized.replace('시발점', ''))
    english = ''.join(char for char in normalized if unicodedata.category(char) != 'Cf')
    joined = ''.join(char for char in english if char.isalnum())
    if any(word in compact for word in _COMPACT) or _ENGLISH_WORDS.search(english) or _ENGLISH_WORDS.search(joined):
        raise InputError(422, 'INAPPROPRIATE_NICKNAME', '욕설·비하 또는 부적절한 표현이 포함된 닉네임은 사용할 수 없습니다.')
