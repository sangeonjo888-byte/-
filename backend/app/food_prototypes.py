"""학습용 기준 사진과 입력 사진의 유사도를 음식별로 집계합니다."""
from dataclasses import dataclass
from functools import lru_cache
import logging

import numpy as np

logger = logging.getLogger(__name__)


def prototype_scores(queries, vectors, offsets):
    """가장 가까운 사진과 상위 세 사진의 일치도를 함께 사용합니다."""
    similarities = queries @ vectors.T
    aggregated = []
    for start, end in zip(offsets[:-1], offsets[1:]):
        group = similarities[:, start:end]
        count = min(3, end - start)
        nearest = np.partition(group, -count, axis=1)[:, -count:]
        aggregated.append(.65 * nearest.max(axis=1) + .35 * nearest.mean(axis=1))
    scores = np.stack(aggregated, axis=1)
    centered = scores - scores.mean(axis=1, keepdims=True)
    return np.clip(centered / np.maximum(scores.std(axis=1, keepdims=True), 1e-6), -3, 6) / 3



@dataclass(frozen=True)
class FoodPrototypeIndex:
    labels: tuple[tuple[int, str], ...]
    offsets: np.ndarray
    vectors: np.ndarray


@lru_cache(maxsize=2)
def load_food_prototypes(path, model_id, dimension):
    """배포한 기준 사진 행렬과 음식 식별자를 미리 확인합니다."""
    try:
        with np.load(path, allow_pickle=False) as data:
            if data['version'].item() != 1 or data['model_id'].item() != model_id:
                raise ValueError('사진 기준의 모델이 일치하지 않습니다.')
            ids, names = data['ids'], data['names']
            offsets, vectors = data['offsets'], data['vectors']
        if (vectors.ndim != 2 or vectors.shape[1] != dimension or not np.isfinite(vectors).all()
                or ids.ndim != 1 or names.shape != ids.shape or len(ids) < 2 or len(set(ids)) != len(ids)
                or offsets.shape != (len(ids) + 1,) or offsets.dtype.kind not in 'iu'
                or offsets[0] != 0 or offsets[-1] != len(vectors) or not (offsets[1:] > offsets[:-1]).all()):
            raise ValueError('사진 기준의 배열 구조가 올바르지 않습니다.')
        return FoodPrototypeIndex(tuple(zip(ids.tolist(), names.tolist())), offsets,
                                  vectors.astype(np.float32, copy=False))
    except (OSError, ValueError, KeyError, EOFError, TypeError) as error:
        logger.warning('food_prototypes_unavailable type=%s', type(error).__name__)
        return None


def add_prototype_scores(foods, scores, index, vector, weight, corrected_vector=None,
                         exposure_mix=0, margin_scale=0):
    """검색 점수에 해당 음식의 다중 기준 유사도를 더합니다."""
    if corrected_vector is not None and exposure_mix == 1:
        queries = corrected_vector[None, :]
    elif corrected_vector is not None:
        queries = np.stack((vector, corrected_vector))
    else:
        queries = vector[None, :]
    evidence = weight * prototype_scores(queries, index.vectors, index.offsets)
    matched = evidence[0]
    if len(queries) > 1:
        matched = matched + exposure_mix * (evidence[1] - matched)
    by_label = dict(zip(index.labels, matched))
    extra = np.array([by_label.get((food.food_id, food.name_ko), 0) for food in foods], dtype=np.float64)
    # float64에서 역변환하면 숫자가 1에 가까운 높은 점수도 구별할 수 있습니다.
    logits = np.arctanh(np.clip(np.asarray(scores, dtype=np.float64), -1 + 1e-12, 1 - 1e-12))
    if margin_scale and len(logits) > 1:
        second, first = np.partition(logits, -2)[-2:]
        # 기존 후보가 뚜렷하면 여러 기준 사진의 영향력을 낮춥니다.
        extra /= 1 + max(first - second - .16, 0) * margin_scale
    return np.tanh(logits + extra)
