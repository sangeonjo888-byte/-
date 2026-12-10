from pathlib import Path
from uuid import uuid4
from .config import settings
from .images import MAX_BYTES, sanitize_image

def save_photo(upload, *, white_background=False):
    try: raw = sanitize_image(upload.file.read(MAX_BYTES+1), white_background=white_background)
    finally: upload.file.close()
    folder = Path(settings.storage_dir) / 'private'
    folder.mkdir(parents=True, exist_ok=True)
    key = f'{uuid4()}.jpg'
    (folder/key).write_bytes(raw)
    return key, raw

def private_path(key):
    # 서버에서 만든 UUID 파일명만 허용하여 임의의 경로에 접근하지 못하게 합니다.
    from uuid import UUID
    if not key.endswith('.jpg'): raise ValueError('invalid key')
    UUID(key[:-4])
    return Path(settings.storage_dir)/'private'/key

def remove_photo(key):
    if key: private_path(key).unlink(missing_ok=True)
