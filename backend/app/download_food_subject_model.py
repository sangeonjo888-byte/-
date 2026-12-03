"""검증된 U²-NetP 모델을 자동 영역 선택에 사용할 로컬 경로에 설치합니다."""
import argparse
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile

import httpx

from .food_subject import subject_model_path


MODEL_URL = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx'
MODEL_SIZE = 4_574_861
MODEL_DIGEST = '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8'


def chunks(source):
    if source is not None:
        with source.open('rb') as model:
            while contents := model.read(65536):
                yield contents
    else:
        with httpx.stream('GET', MODEL_URL, timeout=30, follow_redirects=True) as response:
            response.raise_for_status()
            yield from response.iter_bytes()


def install(source=None):
    destination = subject_model_path()
    if destination.is_file() and destination.stat().st_size == MODEL_SIZE:
        if sha256(destination.read_bytes()).hexdigest() == MODEL_DIGEST:
            return destination
    destination.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=destination.parent, delete=False) as model:
        temporary = Path(model.name)
        try:
            size = 0
            digest = sha256()
            for value in chunks(source):
                size += len(value)
                if size > MODEL_SIZE:
                    raise ValueError('공식 U²-NetP 모델의 파일 크기와 일치하지 않습니다.')
                digest.update(value)
                model.write(value)
            if size != MODEL_SIZE or digest.hexdigest() != MODEL_DIGEST:
                raise ValueError('공식 U²-NetP 모델의 SHA-256과 일치하지 않습니다.')
            model.close()
            temporary.replace(destination)
        finally:
            model.close()
            temporary.unlink(missing_ok=True)
    return destination


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='이미 받은 공식 U²-NetP ONNX 파일 경로')
    args = parser.parse_args()
    print(f'자동 영역 선택 모델 준비 완료: {install(args.source)}')
