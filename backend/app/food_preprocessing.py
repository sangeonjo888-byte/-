"""음식 검색 입력의 어두운 중간톤을 완만하게 복원합니다."""
import numpy as np
from PIL import Image, ImageFilter


def restore_food_exposure(photo: Image.Image) -> Image.Image:
    """어두운 사진에만 밝기 보정을 적용해 원래 색과 구도를 보존합니다."""
    sample = photo.copy()
    sample.thumbnail((160, 160), Image.Resampling.BILINEAR)
    shadows, midtone, highlights = np.percentile(np.asarray(sample.convert('L')), (15, 50, 85))
    if midtone >= 103 or highlights >= 158:
        return photo

    strength = min(1.0, (103 - midtone) / 65) * min(1.0, (158 - highlights) / 46)
    if strength < .08:
        return photo
    gamma = 1 - .30 * strength
    table = [round(255 * (v / 255) ** gamma) for v in range(256)]
    corrected = photo.copy()
    corrected.thumbnail((768, 768), Image.Resampling.LANCZOS)
    corrected = corrected.point(table * 3)
    if midtone - shadows >= 15:
        corrected = corrected.filter(ImageFilter.UnsharpMask(radius=1, percent=30, threshold=5))
    return corrected
