"""음식 사진에서 눈에 띄는 피사체의 범위를 찾고 배경을 줄입니다."""
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from threading import BoundedSemaphore

import numpy as np
from PIL import Image, ImageFilter
from .config import settings

CropBounds = tuple[float, float, float, float]
_size = 320
_mean = np.array([.485, .456, .406], dtype=np.float32)
_std = np.array([.229, .224, .225], dtype=np.float32)
_slots = BoundedSemaphore(2)


@dataclass(frozen=True)
class FoodSubject:
    crop: CropBounds
    mask: Image.Image


def subject_model_path() -> Path:
    """지정된 모델 경로를 우선하고, 기본값은 AI 캐시의 U²-NetP 파일을 사용합니다."""
    return Path(settings.food_subject_model_path) if settings.food_subject_model_path else Path(settings.ai_cache_dir) / 'u2netp.onnx'


@lru_cache(maxsize=2)
def load_subject_model(path: str):
    """원격 호출 없이 지정된 로컬 ONNX 모델을 준비합니다."""
    import onnxruntime as ort

    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    return ort.InferenceSession(path, sess_options=options, providers=['CPUExecutionProvider'])


def find_food_subject(photo: Image.Image, model) -> FoodSubject | None:
    """신뢰할 수 있는 마스크에만 여백을 남긴 자르기 좌표를 제안합니다."""
    thumb = photo.convert('RGB').resize((_size, _size), Image.Resampling.BILINEAR)
    rgb = np.asarray(thumb, dtype=np.float32)
    maximum = float(rgb.max())
    if maximum < 8 or float(rgb.std()) < 2:
        return None
    tensor = np.ascontiguousarray(((rgb / maximum - _mean) / _std).transpose(2, 0, 1)[None])
    with _slots:
        mask = np.asarray(model.run([model.get_outputs()[0].name], {model.get_inputs()[0].name: tensor})[0]).squeeze()
    if mask.shape != (_size, _size) or not np.isfinite(mask).all():
        return None
    low, high = float(mask.min()), float(mask.max())
    if high < .50 or high - low < .35:
        return None
    normalized = (mask - low) / (high - low)
    foreground = Image.fromarray(np.uint8(normalized >= .55) * 255).filter(ImageFilter.MedianFilter(5))
    fill = np.count_nonzero(np.asarray(foreground)) / (_size * _size)
    bounds = foreground.getbbox()
    if bounds is None or not .11 <= fill <= .88:
        return None
    left, top, right, bottom = (v / _size for v in bounds)
    width, height = right - left, bottom - top
    # 피사체가 화면 밖으로 이어지면 주변 재료나 그릇을 잘라낼 위험이 큽니다.
    touches = sum(v < .01 for v in (left, top, 1 - right, 1 - bottom))
    if width < .23 or height < .23 or fill / (width * height) < .36 or touches > 2:
        return None
    pad_x, pad_y = max(.025, .10 * width), max(.025, .10 * height)
    crop = (max(0., left - pad_x), max(0., top - pad_y),
            min(1., right + pad_x), min(1., bottom + pad_y))
    if (crop[2] - crop[0]) * (crop[3] - crop[1]) >= .95:
        return None
    return FoodSubject(crop, Image.fromarray(np.uint8(normalized * 255)))


def render_food_subject(photo: Image.Image, subject: FoodSubject, *, remove_background=False) -> Image.Image:
    """선택된 범위를 자르고 학습 입력에 필요한 경우 배경을 중성색으로 가립니다."""
    width, height = photo.size
    left, top, right, bottom = subject.crop
    bounds = (int(left * width), int(top * height), int(np.ceil(right * width)), int(np.ceil(bottom * height)))
    cropped = photo.convert('RGB').crop(bounds)
    if not remove_background:
        return cropped
    alpha = subject.mask.resize(photo.size, Image.Resampling.BILINEAR).crop(bounds)
    alpha = alpha.point([round(255 * min(1., max(0., (v / 255 - .20) / .53))) for v in range(256)])
    return Image.composite(cropped, Image.new('RGB', cropped.size, (109, 109, 109)), alpha)
