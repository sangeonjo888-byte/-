"""공개 라이선스 사진을 내려받고 출처를 보존합니다. 검색 결과의 사진을 무조건 사용하지 않습니다."""
import hashlib
import html
import re
import time
from pathlib import Path
from urllib.parse import urlencode, urlparse
import httpx
from sqlalchemy import select, func
from .config import settings
from .db import SessionLocal
from .entities import FoodPhoto
from .models import Food
from .images import sanitize_image

def plain(value): return html.unescape(re.sub('<[^>]*>','',value)).strip()

def commons_import(limit=2):
    folder=Path(settings.storage_dir)/'public'; folder.mkdir(parents=True,exist_ok=True)
    headers={'User-Agent':'KFoodLensStudentProject/0.2 (local educational prototype; full attribution retained)'}
    with httpx.Client(headers=headers,timeout=35,follow_redirects=True) as client, SessionLocal() as db:
        for food in db.scalars(select(Food).order_by(Food.food_id)):
            count=db.scalar(select(func.count()).select_from(FoodPhoto).where(FoodPhoto.food_id==food.food_id))
            if count>=limit: continue
            try:
                params={'action':'query','format':'json','generator':'search','gsrsearch':f'intitle:"{food.name_en}" filetype:bitmap','gsrnamespace':6,'gsrlimit':8,'prop':'imageinfo','iiprop':'url|extmetadata','iiurlwidth':800}
                response=client.get('https://commons.wikimedia.org/w/api.php',params=params); response.raise_for_status()
                for page in response.json().get('query',{}).get('pages',{}).values():
                    info=page.get('imageinfo',[{}])[0]; meta=info.get('extmetadata',{})
                    license_name=plain(meta.get('LicenseShortName',{}).get('value',''))
                    license_url=meta.get('LicenseUrl',{}).get('value','')
                    if not (license_name.startswith('CC BY') or license_name=='CC0' or license_name=='Public domain'): continue
                    if not license_url and license_name=='Public domain': license_url='https://creativecommons.org/publicdomain/mark/1.0/'
                    source=info.get('descriptionurl',''); url=info.get('thumburl')
                    if not url or not source or not license_url: continue
                    if db.scalar(select(FoodPhoto).where(FoodPhoto.source_url==source)): continue
                    if not urlparse(url).hostname.endswith('.wikimedia.org'): continue
                    data=client.get(url); data.raise_for_status()
                    if len(data.content)>10*1024*1024: continue
                    clean=sanitize_image(data.content); sha=hashlib.sha256(clean).hexdigest()
                    if db.scalar(select(FoodPhoto).where(FoodPhoto.sha256==sha)): continue
                    key=f'{sha}.jpg'; (folder/key).write_bytes(clean)
                    db.add(FoodPhoto(food_id=food.food_id,storage_key=key,source_url=source,author=plain(meta.get('Artist',{}).get('value','Unknown; see source')),license=license_name,license_url=license_url,sha256=sha,split_type='reference'))
                    db.commit(); count+=1
                    print(f'{food.name_en}: {count}/{limit} {license_name}',flush=True)
                    if count>=limit: break
                    time.sleep(.2)
            except httpx.HTTPStatusError as error:
                db.rollback()
                if error.response.status_code in (403, 429):
                    print('Provider refused or rate-limited requests; stopping.',flush=True); break
                print(f'{food.name_en}: skipped HTTP {error.response.status_code}',flush=True)
            except Exception as error:
                db.rollback(); print(f'{food.name_en}: skipped ({type(error).__name__})',flush=True)
            time.sleep(.3)

def main(limit=2):
    """Openverse 공개 API로 수집하며 서비스가 요청을 제한하면 즉시 중단합니다."""
    folder=Path(settings.storage_dir)/'public'; folder.mkdir(parents=True,exist_ok=True)
    with httpx.Client(timeout=30,follow_redirects=True) as client, SessionLocal() as db:
        for food in db.scalars(select(Food).order_by(Food.food_id)):
            count=db.scalar(select(func.count()).select_from(FoodPhoto).where(FoodPhoto.food_id==food.food_id))
            if count>=limit: continue
            try:
                aliases={'Sundae':'Korean sundae sausage','Kimchi jjigae':'kimchi stew','Korean fried chicken':'Korean fried chicken','Miyeok guk':'miyeokguk','Jeyuk bokkeum':'Korean spicy pork','Jeonbok juk':'abalone porridge','Hobak juk':'pumpkin porridge Korean'}
                query=aliases.get(food.name_en,food.name_en)
                response=client.get('https://api.openverse.org/v1/images/',params={'q':query,'page_size':8,'license_type':'commercial'})
                response.raise_for_status()
                for item in response.json().get('results',[]):
                    if item['license'] not in {'by','by-sa','cc0','pdm'}: continue
                    source=item['foreign_landing_url']; url=item['url']
                    if db.scalar(select(FoodPhoto).where(FoodPhoto.source_url==source)): continue
                    host=urlparse(url).hostname or ''
                    if not (host.endswith('.staticflickr.com') or host.endswith('.wikimedia.org')): continue
                    # 추후 콘텐츠 검수를 위해 원본 출처 정보를 그대로 보존합니다.
                    data=client.get(url)
                    if data.status_code in (403,429): continue
                    if data.status_code!=200 or len(data.content)>10*1024*1024: continue
                    clean=sanitize_image(data.content); sha=hashlib.sha256(clean).hexdigest()
                    if db.scalar(select(FoodPhoto).where(FoodPhoto.sha256==sha)): continue
                    key=f'{sha}.jpg'; (folder/key).write_bytes(clean)
                    db.add(FoodPhoto(food_id=food.food_id,storage_key=key,source_url=source,author=item.get('creator') or 'See source',license=f"CC {item['license'].upper()} {item['license_version']}",license_url=item['license_url'],sha256=sha,split_type='reference'))
                    db.commit(); count+=1; print(f'{food.name_en}: {count}/{limit}',flush=True)
                    if count>=limit: break
            except httpx.HTTPStatusError as error:
                db.rollback()
                if error.response.status_code in (403,429):
                    print('Openverse limit reached; stopped without retry.',flush=True); break
                print(f'{food.name_en}: HTTP {error.response.status_code}',flush=True)
            except Exception as error:
                db.rollback(); print(f'{food.name_en}: {type(error).__name__}',flush=True)
            time.sleep(2)

if __name__=='__main__': main()
