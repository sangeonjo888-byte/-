"""Ollama로 포장에 보이는 글자를 읽고 등록 상품과 대조합니다."""
import base64
import json
from io import BytesIO

from PIL import Image
import re
import unicodedata
from urllib.error import URLError
from urllib.request import Request, urlopen


SCHEMA = {
    'type': 'object',
    'properties': {
        'text': {'type': 'string'},
        'barcode': {'type': 'string'},
    },
    'required': ['text', 'barcode'],
}


def read_package(raw, model):
    with Image.open(BytesIO(raw)) as image:
        image.thumbnail((384, 384))
        buffer = BytesIO()
        image.convert('RGB').save(buffer, format='JPEG', quality=90)
    payload = {
        'model': model,
        'stream': False,
        'keep_alive': '15m',
        'format': SCHEMA,
        'options': {'temperature': 0, 'num_predict': 256, 'num_ctx': 4096},
        'messages': [{
            'role': 'user',
            'content': (
                'Transcribe the most prominent visible brand, product name, flavor and size '
                'on this single food package, in the original script. Put that in text. '
                'Only copy the number printed below a visible barcode into barcode. '
                'Use empty strings for unreadable or missing information. Do not guess.'
            ),
            'images': [base64.b64encode(buffer.getvalue()).decode('ascii')],
        }],
    }
    request = Request(
        'http://127.0.0.1:11434/api/chat',
        data=json.dumps(payload).encode(),
        headers={'Content-Type': 'application/json'},
    )
    try:
        with urlopen(request, timeout=65) as response:
            result = json.loads(json.load(response)['message']['content'])
        return result['text'], result['barcode']
    except (URLError, TimeoutError, ValueError, KeyError, TypeError):
        return '', ''


def normalize(text):
    return ''.join(c for c in unicodedata.normalize('NFKC', text).casefold() if c.isalnum())


def package_match(product, label):
    name = product['name'].split(')', 1)[-1]
    name = normalize(re.sub(r'\s*\d+(?:\.\d+)?\s*(?:ml|kg|g|l)\b', '', name, flags=re.I))
    return len(name) >= 3 and name in label
