from io import BytesIO
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 20_000_000


class InputError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


def sanitize_image(raw: bytes) -> bytes:
    if len(raw) > MAX_BYTES:
        raise InputError(413, 'IMAGE_TOO_LARGE', '사진은 10MB 이하여야 합니다.')
    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(BytesIO(raw), formats=['JPEG', 'PNG', 'WEBP']) as source:
                if source.format not in {'JPEG', 'PNG', 'WEBP'}:
                    raise InputError(415, 'UNSUPPORTED_IMAGE', 'JPG, PNG, WebP만 지원합니다.')
                if source.width * source.height > MAX_PIXELS:
                    raise InputError(413, 'IMAGE_TOO_LARGE', '사진은 2천만 화소 이하여야 합니다.')
                if getattr(source, 'n_frames', 1) > 1:
                    raise InputError(415, 'ANIMATED_IMAGE', '움직이는 사진은 지원하지 않습니다.')
                rotated = ImageOps.exif_transpose(source).convert('RGB')
                # 픽셀만 복사하여 EXIF, ICC 프로필, 주석 등 원본의 부가 정보를 제거합니다.
                clean = Image.new('RGB', rotated.size)
                clean.paste(rotated)
                output = BytesIO()
                clean.save(output, format='JPEG', quality=90)
                return output.getvalue()
    except (UnidentifiedImageError, OSError, ValueError):
        raise InputError(422, 'INVALID_IMAGE', '손상되었거나 읽을 수 없는 사진입니다.') from None
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise InputError(413, 'IMAGE_TOO_LARGE', '사진 해상도가 너무 큽니다.') from None
