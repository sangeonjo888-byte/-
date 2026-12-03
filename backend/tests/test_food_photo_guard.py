"""음식 사진 판정과 자르기 요청의 원본 확인을 검사합니다."""
from io import BytesIO

import numpy as np
from PIL import Image
import pytest

from app import ai, search
from app.config import settings
from app.food_photo_gate import (EMPTY_TABLEWARE, FOOD_PHOTO_UNCLEAR, PACKAGED_FOOD,
                                 photo_rejection)
from app.images import InputError
from test_api import client, photo


def scores(food, tableware, packaging, original_food_margin):
    return np.array([*([food] * 4), *([tableware] * 4), *packaging, original_food_margin, 0])


@pytest.mark.parametrize(('input_scores', 'reason'), [
    (scores(.09, .13, [.04] * 4, .03), EMPTY_TABLEWARE),
    (scores(.07, .02, [.09] * 4, -.005), PACKAGED_FOOD),
    (scores(.07, .04, [.09, .06, .06, .04], .015), FOOD_PHOTO_UNCLEAR),
    (scores(.09, .12, [.05] * 4, -.05), None),
    (scores(.13, .11, [.06] * 4, .03), None),
])
def test_rejection_distinguishes_dishes_wrappers_and_ambiguous_photos(input_scores, reason):
    assert photo_rejection(input_scores, input_scores) == reason


@pytest.mark.parametrize(('mode', 'mix'), [('original', 0), ('manual', 0), ('auto', 0), ('auto', .25)])
@pytest.mark.parametrize(('case_scores', 'reason'), [
    (scores(.09, .13, [.04] * 4, .03), EMPTY_TABLEWARE),
    (scores(.07, .02, [.09] * 4, -.005), PACKAGED_FOOD),
])
def test_visible_wrapper_or_empty_tableware_stays_blocked_after_cropping(client, monkeypatch, mode, mix,
                                                                         case_scores, reason):
    monkeypatch.setattr(settings, 'food_auto_crop_mix', mix)
    sizes = []
    food_scores = scores(.13, .11, [.06] * 4, .03)

    def vectors(raws, encoder, **_):
        with Image.open(BytesIO(raws[0])) as image:
            sizes.append(image.size)
        return np.array([[1., 0.]] if sizes[-1] == (16, 16) else [[0., 1.]])

    monkeypatch.setattr(ai, 'food_vectors', vectors)
    monkeypatch.setattr(ai, 'text_vectors', lambda *args: np.stack((case_scores, food_scores), axis=1))
    data = {'language': 'en'}
    if mode != 'original':
        data.update(crop_mode=mode, crop='[0.2,0.2,0.8,0.8]')
    response = client.post('/api/searches', data=data,
                           files={'image_file': ('photo.png', photo(), 'image/png')})
    assert response.status_code == 422, response.text
    payload = response.json()
    assert payload['error_code'] == reason
    assert 'photo' in payload['message']
    assert 'search_token' not in payload
    assert sizes == [(16, 16), (16, 16)]


@pytest.mark.parametrize('mix', [0, .25])
def test_unusable_crop_preserves_the_original_food_result(monkeypatch, mix):
    monkeypatch.setattr(settings, 'food_auto_crop_mix', mix)
    foods = [{'food_id': 1, 'score': 85.0}]

    def rank(_foods, _photos, raw, *args):
        if raw == b'crop':
            raise InputError(422, EMPTY_TABLEWARE, '빈 그릇입니다.')
        return foods

    monkeypatch.setattr(search, 'rank_foods', rank)
    monkeypatch.setattr(search, 'score_foods', lambda *args: [(85.0, item) for item in rank(*args)])
    assert search.rank_automatic_crop([], [], b'full', b'crop', '') == (foods, 'original')
