"""검색과 챌린지에서 각 인코더의 벡터를 올바르게 사용하는지 검사합니다."""
from io import BytesIO
from types import SimpleNamespace

import numpy as np
from PIL import Image

from app import ai
from app.config import settings


def test_photo_and_description_use_separate_embedding_spaces(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, 'ai_photo_encoder', 'siglip')
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    public = tmp_path / 'public'
    public.mkdir()
    (public / 'bibimbap.jpg').write_bytes(b'reference')
    calls = []

    def image(raw, encoder='clip'):
        calls.append(('image', raw, encoder))
        return np.array([1.0, 0.0, 0.0]) if encoder == 'siglip' else np.array([1.0, 0.0])

    def text(labels, encoder='clip'):
        calls.append(('text', labels, encoder))
        return np.eye(3 if encoder == 'siglip' else 2)[:len(labels)]

    monkeypatch.setattr(ai, 'image_vector', image)
    monkeypatch.setattr(ai, 'text_vectors', text)
    dishes = [SimpleNamespace(food_id=i, name_ko=name, name_en=name, description_en='', category='rice', spice_level=0)
              for i, name in enumerate(('Bibimbap', 'Gimbap'), 1)]
    reference = SimpleNamespace(food_id=1, split_type='reference', storage_key='bibimbap.jpg')
    try:
        result = ai.rank_foods(dishes, [reference], b'query', 'mixed rice')
        assert result[0]['food_id'] == 1
        assert ('image', b'query', 'siglip') in calls and ('image', b'reference', 'siglip') in calls
        assert ('text', ('mixed rice',), 'clip') in calls
    finally:
        ai.file_vector.cache_clear()


def test_challenge_embeds_both_photos_with_configured_encoder(monkeypatch):
    monkeypatch.setattr(settings, 'ai_challenge_encoder', 'siglip')
    calls = []

    def image(_raw, encoder='clip'):
        calls.append(encoder)
        return np.array([1.0, 0.0])

    monkeypatch.setattr(ai, 'image_vector', image)
    out = BytesIO()
    Image.new('RGB', (12, 12), 'red').save(out, format='PNG')
    picture = out.getvalue()
    scores, total = ai.challenge_score(picture, picture)
    assert calls == ['siglip', 'siglip'] and scores['food'] == total == 100
