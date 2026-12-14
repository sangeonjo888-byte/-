"""검수되지 않은 데이터 공개를 차단하고 변경 전 값을 남기는지 확인합니다."""
import hashlib
import json
import pytest
from sqlalchemy.orm import Session
from app.models import Food
from app.entities import FoodRecipe,FoodPhoto
from app.publish_catalog import publish
from test_workflows import environment

def test_publish_requires_reviews_and_backup(environment):
    _,engine,tmp=environment
    backup=tmp/'backup.json'
    with Session(engine) as db:
        food=db.get(Food,1);food.is_demo=True;food.verified=False
        food.eating_guide_ko='섞어서 먹습니다.';food.eating_guide_en='Mix before eating.'
        db.add(FoodRecipe(food_id=1,steps_ko=['섞습니다.'],steps_en=['Mix.'],name_notes='',verified=True))
        folder=tmp/'storage/public';folder.mkdir(parents=True)
        raw=b'reviewed-test-file';(folder/'test.jpg').write_bytes(raw)
        photo=FoodPhoto(food_id=1,storage_key='test.jpg',source_url='https://example.com/photo',author='Author',license='CC0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',sha256=hashlib.sha256(raw).hexdigest(),display_approved=True,split_type='reference')
        db.add(photo);db.commit()
        assert 'reviewed_photo_missing_or_changed' in publish(db,[1],backup)[0]['errors']
        with pytest.raises(ValueError):publish(db,[1],backup,True)
        assert not backup.exists()
        photo.source_review={'publication_rights':'confirmed'};db.commit()
        assert publish(db,[1],backup)[0]['errors']==[]
        assert food.is_demo and not food.verified
        publish(db,[1],backup,True)
        assert food.verified and not food.is_demo
        assert json.loads(backup.read_text(encoding='utf-8'))[0]['before']=={'verified':False,'is_demo':True}
        with pytest.raises(FileExistsError):publish(db,[1],backup,True)
        (folder/'test.jpg').write_bytes(b'changed')
        assert 'reviewed_photo_missing_or_changed' in publish(db,[1],backup)[0]['errors']
