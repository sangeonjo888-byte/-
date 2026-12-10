from io import BytesIO
from math import ceil, floor
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError

# 업로드 원본을 기준으로 모든 사진 API에 같은 형식·용량 제한을 적용합니다.
ALLOWED_IMAGE_FORMATS = ('JPEG', 'PNG', 'WEBP')
MAX_MIB = 10
MAX_BYTES = MAX_MIB * 1024 * 1024
MAX_PIXELS = 20_000_000


class InputError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


def decode_upload(raw: bytes, *, white_background: bool = False) -> Image.Image:
    if len(raw) > MAX_BYTES:
        raise InputError(413, 'IMAGE_TOO_LARGE', f'사진은 {MAX_MIB}MiB({MAX_BYTES:,}바이트) 이하여야 합니다.')
    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            # 파일명·MIME과 무관하게 원본 헤더에서 형식을 확인합니다.
            with Image.open(BytesIO(raw)) as source:
                if source.format not in ALLOWED_IMAGE_FORMATS:
                    raise InputError(415, 'UNSUPPORTED_IMAGE', 'JPG, PNG, WebP만 지원합니다.')
                if source.width * source.height > MAX_PIXELS:
                    raise InputError(413, 'IMAGE_TOO_LARGE', '사진은 2천만 화소 이하여야 합니다.')
                if getattr(source, 'n_frames', 1) > 1:
                    raise InputError(415, 'ANIMATED_IMAGE', '움직이는 사진은 지원하지 않습니다.')
                oriented = ImageOps.exif_transpose(source)
                if white_background and ('A' in oriented.getbands() or 'transparency' in oriented.info):
                    # 웹에서 만든 JPEG와 같은 배경으로 투명 영역을 합성합니다.
                    transparent = oriented.convert('RGBA')
                    background = Image.new('RGBA', oriented.size, 'white')
                    return Image.alpha_composite(background, transparent).convert('RGB')
                return oriented.convert('RGB')
    except (UnidentifiedImageError, OSError, ValueError):
        raise InputError(422, 'INVALID_IMAGE', '손상되었거나 읽을 수 없는 사진입니다.') from None
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise InputError(413, 'IMAGE_TOO_LARGE', '사진 해상도가 너무 큽니다.') from None


def encode_clean_jpeg(image: Image.Image, crop: tuple[float, float, float, float] | None = None) -> bytes:
    if crop is not None:
        left, top, right, bottom = crop
        width, height = image.size
        image = image.crop((floor(left * width), floor(top * height),
                            ceil(right * width), ceil(bottom * height)))
    # 픽셀만 복사하여 EXIF, ICC 프로필, 주석 등 원본의 부가 정보를 제거합니다.
    clean = Image.new('RGB', image.size)
    clean.paste(image)
    output = BytesIO()
    clean.save(output, format='JPEG', quality=90)
    return output.getvalue()


def sanitize_image(raw: bytes, *, crop: tuple[float, float, float, float] | None = None,
                   white_background: bool = False) -> bytes:
    with decode_upload(raw, white_background=white_background) as image:
        return encode_clean_jpeg(image, crop)
