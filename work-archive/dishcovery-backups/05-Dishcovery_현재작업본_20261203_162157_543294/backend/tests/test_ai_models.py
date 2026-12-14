"""검색과 챌린지에서 각 인코더의 벡터를 올바르게 사용하는지 검사합니다."""
from io import BytesIO
from types import SimpleNamespace

import numpy as np
import pytest
from PIL import Image

from app import ai
from app.config import settings
from app.food_preprocessing import restore_food_exposure
from app.food_prototypes import add_prototype_scores, load_food_prototypes


def test_photo_and_description_use_separate_embedding_spaces(monkeypatch, tmp_path):
    monkeypatch.setattr(ai, 'validate_photo_input', lambda *args: None)
    monkeypatch.setattr(settings, 'ai_photo_encoder', 'siglip')
    monkeypatch.setattr(settings, 'storage_dir', str(tmp_path))
    monkeypatch.setattr(settings, 'ai_cache_dir', str(tmp_path))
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

    monkeypatch.setattr(ai, 'food_vectors', lambda raws, encoder, **_: np.array([image(raw, encoder) for raw in raws]))
    monkeypatch.setattr(ai, 'text_vectors', text)
    dishes = [SimpleNamespace(food_id=i, name_ko=name, name_en=name, description_en='', category='rice', spice_level=0)
              for i, name in enumerate(('Bibimbap', 'Gimbap'), 1)]
    reference = SimpleNamespace(image_id=1, food_id=1, split_type='reference', storage_key='bibimbap.jpg')
    try:
        result = ai.rank_foods(dishes, [reference], b'query', 'mixed rice')
        assert result[0]['food_id'] == 1
        assert ('image', b'query', 'siglip') in calls and ('image', b'reference', 'siglip') in calls
        assert ('text', ('mixed rice',), 'clip') in calls
    finally:
        ai.food_photo_index.cache_clear()


def test_food_preprocessing_keeps_aspect_ratio_and_lifts_dark_exposure():
    out = BytesIO()
    Image.new('RGB', (32, 16), (45, 45, 45)).save(out, format='PNG')
    prepared = ai.prepare_food_photo(out.getvalue())
    assert prepared.size == (32, 32)
    assert prepared.getpixel((16, 16))[0] > 45
    assert prepared.getpixel((0, 0)) != prepared.getpixel((16, 16))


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


@pytest.mark.parametrize('robust_available', [True, False])
def test_food_ranking_uses_raw_input_only_when_additional_classifier_loads(monkeypatch, robust_available):
    monkeypatch.setattr(ai, 'validate_photo_input', lambda *args: None)
    monkeypatch.setattr(settings, 'ai_photo_encoder', 'siglip')
    monkeypatch.setattr(settings, 'food_classifier_path', 'primary.pt')
    monkeypatch.setattr(settings, 'food_classifier_robust_path', 'robust.pt')
    primary, robust = object(), object()
    classifiers = {'primary.pt': primary, 'robust.pt': robust if robust_available else None}
    monkeypatch.setattr(ai, 'load_food_classifier', classifiers.get)
    calls = []

    def image(_raws, _encoder, *, preprocess=True):
        calls.append(preprocess)
        return np.array([[1.0, float(preprocess)]])

    def photo_scores(_foods, _entries, _labels, vector, _encoder):
        assert vector.tolist() == [1.0, float(not robust_available)]
        return np.array([.5, .2])

    def combine(_foods, _raw, scores, *, robust=None, restored=None):
        assert robust is classifiers['robust.pt']
        return scores

    monkeypatch.setattr(ai, 'food_vectors', image)
    monkeypatch.setattr(ai, 'text_vectors', lambda *_: np.array([[1.0, 0.0], [-1.0, 0.0]]))
    monkeypatch.setattr(ai, 'food_photo_scores', photo_scores)
    monkeypatch.setattr(ai, 'add_classifier_scores', combine)
    dishes = [SimpleNamespace(food_id=i, name_ko=name, name_en=name, description_en='', category='rice', spice_level=0)
              for i, name in enumerate(('Bibimbap', 'Gimbap'), 1)]

    result = ai.rank_foods(dishes, [], b'query')
    assert result[0]['food_id'] == 1
    assert calls == ([True, False] if robust_available else [True])


def test_adaptive_food_exposure_only_corrects_dark_photos():
    dark = Image.new('RGB', (64, 32), (45, 30, 20))
    daylight = Image.new('RGB', (64, 32), (182, 138, 105))
    restored = restore_food_exposure(dark)

    assert restored.size == dark.size
    assert restored.getpixel((20, 20))[0] > dark.getpixel((20, 20))[0]
    assert restore_food_exposure(daylight) is daylight



def test_food_ranking_blends_raw_and_exposure_scores_for_dark_input(monkeypatch):
    monkeypatch.setattr(ai, 'validate_photo_input', lambda *args: None)
    monkeypatch.setattr(settings, 'ai_photo_encoder', 'siglip')
    monkeypatch.setattr(settings, 'food_classifier_path', 'primary.pt')
    monkeypatch.setattr(settings, 'food_classifier_robust_path', 'robust.pt')
    monkeypatch.setattr(settings, 'food_photo_exposure_mix', .5)
    old, robust = object(), object()
    monkeypatch.setattr(ai, 'load_food_classifier', {'primary.pt': old, 'robust.pt': robust}.get)
    monkeypatch.setattr(ai, 'food_vectors', lambda *a, **k: np.array([[1.0, 0.0]]))
    monkeypatch.setattr(ai, 'text_vectors', lambda *a: np.array([[1.0, 0.0], [-1.0, 0.0]]))
    monkeypatch.setattr(ai, 'embed_food_images', lambda *a: np.array([[0.0, 1.0]]))
    monkeypatch.setattr(ai, 'food_photo_scores', lambda _f, _r, _l, v, _e: np.array([.4, 0]) if v[0] else np.array([0, .8]))

    def combine(_foods, _raw, scores, *, robust=None, restored=None):
        assert restored.getpixel((4, 4))[0] > 30
        np.testing.assert_allclose(scores, np.tanh(np.arctanh([.4, .8]) / 2))
        return scores

    monkeypatch.setattr(ai, 'add_classifier_scores', combine)
    foods = [SimpleNamespace(food_id=i, name_ko=n, name_en=n, description_en='', category='rice', spice_level=0)
             for i, n in enumerate(('Bibimbap', 'Gimbap'), 1)]
    buffer = BytesIO()
    Image.new('RGB', (12, 12), (30, 30, 30)).save(buffer, 'PNG')

    assert ai.rank_foods(foods, [], buffer.getvalue())[0]['food_id'] == 2




def test_prototype_index_keeps_id_and_name_alignment(tmp_path):
    path = tmp_path / 'food-prototypes.npz'
    np.savez(path, version=np.array(1), model_id=np.array('test-siglip'),
             ids=np.array([7, 8]), names=np.array(['비빔밥', '김밥']),
             offsets=np.array([0, 2, 3]), vectors=np.array([[1, 0], [.9, .1], [0, 1]]))
    bank = load_food_prototypes(str(path), 'test-siglip', 2)
    assert bank is not None
    assert load_food_prototypes(str(path), 'other-model', 2) is None
    foods = [SimpleNamespace(food_id=8, name_ko='김밥'),
             SimpleNamespace(food_id=7, name_ko='비빔밥'),
             SimpleNamespace(food_id=7, name_ko='다른 이름')]
    scores = add_prototype_scores(foods, np.zeros(3), bank, np.array([1, 0]), 1)
    assert scores[1] > scores[2] == 0 > scores[0]

    confident = np.tanh([3.0, 0.0, 0.0])
    unguarded = add_prototype_scores(foods, confident, bank, np.array([1, 0]), 2)
    guarded = add_prototype_scores(foods, confident, bank, np.array([1, 0]), 2, margin_scale=2)
    assert guarded[0] > unguarded[0] and guarded[1] < unguarded[1]
    assert guarded[2] == unguarded[2]
