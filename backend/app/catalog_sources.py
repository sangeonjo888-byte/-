"""팀 DB에서 화면에 표시할 원본 사진 주소를 조회합니다."""
import re
from urllib.parse import quote, unquote, urlsplit, urlunsplit

from sqlalchemy import bindparam, text


SOURCE_HOSTS = frozenset({
    'www.foodsafetykorea.go.kr', 'www.hansik.or.kr', 'www.nics.go.kr',
    'recipe1.ezmember.co.kr', 'recipe.ezmember.co.kr', 'img.ezmember.co.kr',
    'english.visitkorea.or.kr', 'semie.cooking', 'ecoop.or.kr', 'fs.arumnet.com',
    'blog.kakaocdn.net', 'img1.daumcdn.net', 'i.imgur.com', 'i.ytimg.com',
    'upload.wikimedia.org', 'live.staticflickr.com', 'c1.staticflickr.com',
    's-media-cache-ak0.pinimg.com',
    *(f'farm{number}.staticflickr.com' for number in range(1, 10)),
})
IMAGE_EXTENSION = re.compile(r'\.(?:jpe?g|png|webp|gif|avif)$', re.I)
ORIGINAL_ROWS = text("""
    SELECT p.id, p.metadata ->> 'image_url' AS image_url, a.source_url
    FROM public.food_images p
    LEFT JOIN public.image_assets a ON a.id = p.asset_id
    WHERE p.id IN :ids AND p.split NOT IN ('validation', 'test')
""").bindparams(bindparam('ids', expanding=True))


def source_address(value):
    if not isinstance(value, str) or not value or '\\' in value or any(ord(char) < 32 for char in value):
        return None
    try:
        url = urlsplit(value)
        if url.scheme != 'https' or url.port not in (None, 443) or url.username is not None:
            return None
    except ValueError:
        return None
    if url.hostname == 'commons.wikimedia.org' and url.path.startswith('/wiki/File:'):
        filename = unquote(url.path.removeprefix('/wiki/File:'))
        if IMAGE_EXTENSION.search(filename) and '/' not in filename and '\\' not in filename:
            return 'https://commons.wikimedia.org/wiki/Special:FilePath/' + quote(filename, safe='') + '?width=960'
    if url.hostname in SOURCE_HOSTS and IMAGE_EXTENSION.search(unquote(url.path)):
        return urlunsplit(url._replace(fragment=''))
    return None


def catalog_source_addresses(db, photos):
    photos = list(photos)
    ids = {photo.source_image_id for photo in photos if photo.source_image_id is not None}
    sources = {}
    if ids and db.get_bind().dialect.name == 'postgresql':
        sources = {row.id: (row.image_url, row.source_url)
                   for row in db.execute(ORIGINAL_ROWS, {'ids': sorted(ids)})}
    addresses = {}
    for photo in photos:
        metadata = photo.source_review or {}
        for candidate in (*sources.get(photo.source_image_id, ()), metadata.get('image_download_url'),
                          metadata.get('image_url'), photo.source_url):
            if address := source_address(candidate):
                addresses[photo.image_id] = address
                break
    return addresses
