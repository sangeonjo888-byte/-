"""수집 사진 목록을 읽기 전용으로 검사합니다. DB 등록이나 파일 변경은 하지 않습니다."""
import argparse
from collections import Counter
import hashlib
from io import BytesIO
import json
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse

from PIL import Image
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from .images import MAX_BYTES, InputError, sanitize_image


class PhotoEntry(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
    file: str=Field(min_length=1)
    food_id: int=Field(gt=0)
    split: Literal['reference','validation','test']
    source_group: str=Field(min_length=1)
    author: str=Field(min_length=1)
    license: Literal['OWN','CC0','CC BY','CC BY-SA','PUBLIC DOMAIN']
    source_url: str=''
    license_url: str=''
    challenge_level: Literal['beginner','intermediate','advanced']='beginner'


def validate_dataset(entries,root:Path,food_ids:set[int],existing_hashes:set[str]|None=None):
    """경로·형식·출처·중복·촬영 그룹 분리를 검사하고 사람이 확인할 항목을 구분합니다."""
    root=root.resolve()
    errors=[];warnings=[];counts=Counter();seen={};groups={}
    if not isinstance(entries,list) or not entries:
        return {'valid':False,'errors':['사진 목록은 비어 있지 않은 JSON 배열이어야 합니다.'],'warnings':[],'counts':{}}
    for number,value in enumerate(entries,1):
        prefix=f'{number}번 사진'
        try:entry=PhotoEntry.model_validate(value)
        except ValidationError as exc:
            errors.append(f'{prefix}: 필드 확인 필요 ({", ".join(str(e["loc"][0]) for e in exc.errors())})');continue
        if entry.food_id not in food_ids:errors.append(f'{prefix}: 등록되지 않은 food_id입니다.')
        previous=groups.setdefault(entry.source_group,entry.split)
        if previous!=entry.split:errors.append(f'{prefix}: 같은 촬영 그룹이 기준·검증·시험에 나뉘었습니다.')
        if entry.license!='OWN':
            for key in ('source_url','license_url'):
                url=urlparse(getattr(entry,key))
                if url.scheme not in {'http','https'} or not url.hostname or url.username or url.password:
                    errors.append(f'{prefix}: {key}에 공개 출처 링크가 필요합니다.')
        try:
            source=(root/entry.file).resolve()
            if Path(entry.file).is_absolute() or not source.is_relative_to(root):
                errors.append(f'{prefix}: 데이터 폴더 밖의 경로는 허용하지 않습니다.');continue
            if not source.is_file():errors.append(f'{prefix}: 파일이 없습니다.');continue
            if source.stat().st_size>MAX_BYTES:errors.append(f'{prefix}: 10MB를 초과합니다.');continue
            raw=source.read_bytes();clean=sanitize_image(raw)
            with Image.open(BytesIO(clean)) as im:
                if min(im.size)<320:warnings.append(f'{prefix}: 짧은 변이 320픽셀 미만입니다. 더 선명한 원본을 권장합니다.')
                fingerprint=hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()
            if fingerprint in seen:errors.append(f'{prefix}: {seen[fingerprint]}번과 동일한 이미지입니다.')
            else:seen[fingerprint]=number
            if existing_hashes and hashlib.sha256(clean).hexdigest() in existing_hashes:
                errors.append(f'{prefix}: 기존 DB에 등록된 사진과 중복됩니다.')
            counts[f'{entry.food_id}:{entry.split}']+=1
        except InputError as exc:errors.append(f'{prefix}: {exc.message}')
        except OSError:errors.append(f'{prefix}: 파일을 읽을 수 없습니다.')
    warnings.append('자동 검사는 음식명·단독 구도·사용 권한을 확정하지 않습니다. 사람이 원본을 검수해야 합니다.')
    warnings.append('크롭·재압축한 유사 사진은 중복 검사를 통과할 수 있습니다. 같은 촬영 묶음은 같은 source_group으로 지정하세요.')
    return {'valid':not errors,'errors':errors,'warnings':warnings,'counts':dict(counts)}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest',type=Path)
    parser.add_argument('--root',required=True,type=Path)
    args=parser.parse_args()
    from sqlalchemy import select
    from .db import SessionLocal
    from .models import Food
    from .entities import FoodPhoto
    try:
        entries=json.loads(args.manifest.read_text(encoding='utf-8-sig'))
        with SessionLocal() as db:
            result=validate_dataset(entries,args.root,set(db.scalars(select(Food.food_id))),set(db.scalars(select(FoodPhoto.sha256))))
    except (OSError,ValueError):
        print('사진 목록 JSON이나 파일 경로를 확인해 주세요.');return 1
    print(json.dumps(result,ensure_ascii=False,indent=2))
    return 0 if result['valid'] else 1

if __name__=='__main__':raise SystemExit(main())
