"""실제 파일 형식·용량 경계·애니메이션에 대한 공통 사진 정책을 검증합니다."""
from io import BytesIO

from PIL import Image
import pytest

from app import images


def photo(fmt='PNG', **options):
    buffer = BytesIO()
    Image.new('RGB', (16, 16), 'red').save(buffer, format=fmt, **options)
    return buffer.getvalue()


@pytest.mark.parametrize('fmt', images.ALLOWED_IMAGE_FORMATS)
def test_allowed_formats_are_reencoded_as_jpeg(fmt):
    with Image.open(BytesIO(images.sanitize_image(photo(fmt)))) as output:
        assert output.format == 'JPEG'
        assert output.size == (16, 16)


@pytest.mark.parametrize('fmt', ['GIF', 'BMP', 'TIFF'])
def test_readable_but_unsupported_formats_return_415(fmt):
    with pytest.raises(images.InputError) as caught:
        images.sanitize_image(photo(fmt))
    assert (caught.value.status, caught.value.code) == (415, 'UNSUPPORTED_IMAGE')


def test_exact_upload_limit_is_accepted_and_one_byte_over_is_rejected():
    raw = photo('JPEG')
    boundary = raw + b'\0' * (images.MAX_BYTES - len(raw))
    assert images.sanitize_image(boundary)
    with pytest.raises(images.InputError) as caught:
        images.sanitize_image(boundary + b'\0')
    assert (caught.value.status, caught.value.code) == (413, 'IMAGE_TOO_LARGE')


def test_pixel_limit_is_checked_before_conversion(monkeypatch):
    monkeypatch.setattr(images, 'MAX_PIXELS', 256)
    assert images.sanitize_image(photo())
    monkeypatch.setattr(images, 'MAX_PIXELS', 255)
    with pytest.raises(images.InputError) as caught:
        images.sanitize_image(photo())
    assert caught.value.status == 413


def test_animated_png_is_rejected():
    buffer = BytesIO()
    Image.new('RGB', (16, 16), 'red').save(
        buffer, format='PNG', save_all=True,
        append_images=[Image.new('RGB', (16, 16), 'blue')], duration=100,
    )
    with pytest.raises(images.InputError) as caught:
        images.sanitize_image(buffer.getvalue())
    assert (caught.value.status, caught.value.code) == (415, 'ANIMATED_IMAGE')


@pytest.mark.parametrize('raw', [b'', b'not an image', b'\x89PNG\r\n\x1a\n'])
def test_empty_or_corrupt_file_returns_422(raw):
    with pytest.raises(images.InputError) as caught:
        images.sanitize_image(raw)
    assert (caught.value.status, caught.value.code) == (422, 'INVALID_IMAGE')
